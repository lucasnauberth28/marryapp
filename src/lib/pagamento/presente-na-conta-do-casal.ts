import "server-only";
import { PaymentStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { obterPlanoDoCasamento } from "@/lib/casamento/wedding-plan";
import { taxaDoAceitoNoPix } from "@/lib/pagamento/descontos-do-presente";
import { calcularValoresDoPresente, type FormaDaTaxaDoPresente } from "@/lib/pagamento/gift-fee";
import { planoDaTaxaDoPresentePara } from "@/lib/repasse/payout-balance";
import { criarPagamentoNaContaDoCasal, liberacaoDoPagamento, obterCredenciaisDoCasal, type PagamentoDoCasal } from "./mp-conexao-server";

// Presente pago direto na conta do casal no Mercado Pago, com a taxa do Aceito separada na hora (application_fee).
// Qualquer falha devolve null e o checkout segue pelo caminho de sempre (o dinheiro passa pelo Aceito e vai para a chave Pix).

/** Quanto o Aceito retém deste presente, pelas mesmas regras do plano (Pix sem taxa até o teto, 3,99% no cartão e no teste). */
export async function taxaDoAceitoNoPresente(weddingId: string, amountCents: number, forma: FormaDaTaxaDoPresente): Promise<number> {
  const doCasal = await obterPlanoDoCasamento(weddingId);
  const plano = planoDaTaxaDoPresentePara(doCasal.planId, doCasal.modules);
  const pixUsado = forma === "PIX" ? await somaDoPixAprovado(weddingId) : 0;
  // Aqui o casal está com a conta do Mercado Pago conectada: no teste grátis o Aceito abate a tarifa que o Mercado Pago já cobra dele
  return forma === "PIX" ? taxaDoAceitoNoPix(amountCents, plano, "CONTA_MERCADO_PAGO", pixUsado) : calcularValoresDoPresente(amountCents, plano, forma, pixUsado).feeCents;
}

async function somaDoPixAprovado(weddingId: string): Promise<number> {
  const soma = await prisma.transaction.aggregate({ where: { weddingId, status: PaymentStatus.APPROVED, paymentMethod: "PIX" }, _sum: { amount: true } });
  return soma._sum.amount ?? 0;
}

/** O casal tem conta conectada e utilizável? Então o cartão do convidado é validado com a chave pública DELE. */
export async function chavePublicaDoCasalSeConectado(weddingId: string): Promise<string | null> {
  const conexao = await prisma.weddingMercadoPagoConnection.findUnique({ where: { weddingId }, select: { publicKey: true, accessExpiresAt: true } });
  return conexao && conexao.accessExpiresAt.getTime() > Date.now() ? conexao.publicKey : null;
}

/** Guarda na transação que o dinheiro vai para a conta do casal, e quanto fica para ele depois da taxa do Aceito. */
export async function marcarComoPagoNaContaDoCasal(transactionId: string, p: PagamentoDoCasal, valores: { amountCents: number; feeCents: number }) {
  await prisma.transaction.update({
    where: { id: transactionId },
    data: { gatewayId: String(p.id), settlement: "CONNECTED", fee: valores.feeCents, netAmount: valores.amountCents - valores.feeCents, releaseAt: liberacaoDoPagamento(p) },
  });
}

interface EntradaDoPix {
  transactionId: string;
  weddingId: string;
  amountCents: number;
  title: string;
  payer: { email: string; first_name: string; last_name: string };
}

/** Pix na conta do casal. Null se não há conexão ou o Mercado Pago recusou: segue o Pix de sempre. */
export async function criarPixNaContaDoCasal(e: EntradaDoPix): Promise<{ pixPayload: string } | null> {
  const credenciais = await obterCredenciaisDoCasal(e.weddingId);
  if (!credenciais) return null;
  const feeCents = await taxaDoAceitoNoPresente(e.weddingId, e.amountCents, "PIX");
  const pagamento = await criarPagamentoNaContaDoCasal(
    credenciais.accessToken,
    {
      transaction_amount: e.amountCents / 100,
      payment_method_id: "pix",
      description: `Presente de Casamento: ${e.title}`,
      payer: e.payer,
      external_reference: e.transactionId,
      application_fee: feeCents / 100,
      notification_url: `${(process.env.NEXT_PUBLIC_BASE_URL ?? "").replace(/\/+$/, "")}/api/webhooks/mercadopago`,
    },
    e.transactionId,
  );
  const pixPayload = pagamento?.point_of_interaction?.transaction_data?.qr_code;
  if (!pagamento || !pixPayload) return null;
  await marcarComoPagoNaContaDoCasal(e.transactionId, pagamento, { amountCents: e.amountCents, feeCents });
  return { pixPayload };
}

interface EntradaDoCartao {
  transactionId: string;
  weddingId: string;
  /** O valor do presente (sem a tarifa do cartão que o convidado cobre). */
  giftCents: number;
  /** O que o convidado paga: presente mais a tarifa do cartão. */
  finalCents: number;
  title: string;
  cardToken: string;
  paymentMethodId: string;
  installments: number;
  payer: { email: string; first_name: string; last_name: string };
}

/**
 * Cartão na conta do casal (o token do cartão foi feito com a chave pública DELE). Sem conexão utilizável, devolve "sem_conexao"
 * e o checkout segue pela conta do Aceito; com conexão e recusa de rede/API, devolve null (erro para o convidado).
 */
export async function criarCartaoNaContaDoCasal(e: EntradaDoCartao): Promise<PagamentoDoCasal | null | "sem_conexao"> {
  const credenciais = await obterCredenciaisDoCasal(e.weddingId);
  if (!credenciais) return "sem_conexao";
  const pagamento = await criarPagamentoNaContaDoCasal(
    credenciais.accessToken,
    {
      transaction_amount: e.finalCents / 100,
      token: e.cardToken,
      description: `Presente de Casamento: ${e.title}`,
      installments: e.installments,
      payment_method_id: e.paymentMethodId,
      payer: e.payer,
      external_reference: e.transactionId,
      notification_url: `${(process.env.NEXT_PUBLIC_BASE_URL ?? "").replace(/\/+$/, "")}/api/webhooks/mercadopago`,
    },
    e.transactionId,
  );
  if (!pagamento) return null;
  // No cartão o convidado paga a tarifa (é o que o Mercado Pago desconta) e o Aceito não cobra taxa a mais: o casal fica com o presente inteiro, como na chave Pix
  await marcarComoPagoNaContaDoCasal(e.transactionId, pagamento, { amountCents: e.finalCents, feeCents: e.finalCents - e.giftCents });
  return pagamento;
}
