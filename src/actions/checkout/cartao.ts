"use server";

// Checkout de presentes: pagamento com cartão de crédito via Mercado Pago (Checkout Transparente).
import prisma from "@/lib/prisma";
import { calcularTarifaDoCartao, mercadoPagoEstaConfigurado, pagamentoDoMercadoPago, valorPagoConfere } from "@/lib/pagamento/mercadopago";
import { acharOuCriarConvidado } from "@/lib/convidados/guest-matching";
import { MENSAGEM_DE_MUITAS_TENTATIVAS } from "@/lib/rate-limit-message";
import { PaymentStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { limitarUsoPorIp } from "@/lib/security/rate-limiter";
import { normalizarTexto } from "@/lib/security/sanitize";
import { avisarDepois } from "@/lib/notifications/service";
import { avisarPresentePago } from "@/lib/notifications/events";
import { chavePublicaDoCasalSeConectado, criarCartaoNaContaDoCasal } from "@/lib/pagamento/presente-na-conta-do-casal";
import { EsquemaDoPagamentoComCartao, MENSAGEM_DA_RECUSA_DO_CARTAO, presenteParaPagar, separarNome } from "@/actions/checkout/comum";

/** O que a tela recebe: aprovado/pendente (success + status) ou o motivo da recusa (error). */
interface ResultadoDoCartao {
  success: boolean;
  error?: string;
  status?: string;
  transactionId?: string;
}

/** O que importa da resposta do Mercado Pago, venha da conta do Aceito (SDK) ou da conta do casal. */
interface RespostaDoPagamento {
  id?: string | number;
  status?: string;
  status_detail?: string;
  transaction_amount?: number;
}

/** Aprovado com o valor exato: transação e presente ficam pagos juntos e o casal é avisado. */
async function concluirPagamentoAprovado(transactionId: string, gift: { id: string; weddingId: string }, mpResponse: RespostaDoPagamento) {
  await prisma.$transaction([
    prisma.transaction.update({ where: { id: transactionId }, data: { status: PaymentStatus.APPROVED, gatewayId: String(mpResponse.id) } }),
    prisma.gift.updateMany({ where: { id: gift.id, weddingId: gift.weddingId }, data: { isPurchased: true } }),
  ]);

  revalidatePath("/casamento", "layout");
  revalidatePath("/presentes-admin");
  avisarDepois(() => avisarPresentePago(transactionId));
}

/** O que fazer com a resposta do Mercado Pago: aprovar, deixar pendente ou registrar a recusa. */
async function tratarRespostaDoCartao(mpResponse: RespostaDoPagamento, transactionId: string, gift: { id: string; weddingId: string }, finalAmount: number): Promise<ResultadoDoCartao> {
  if (mpResponse.status === "approved" && valorPagoConfere(mpResponse.transaction_amount, finalAmount)) {
    await concluirPagamentoAprovado(transactionId, gift, mpResponse);
    return { success: true, status: "APPROVED", transactionId };
  }

  if (mpResponse.status === "in_process" || mpResponse.status === "pending") {
    await prisma.transaction.update({ where: { id: transactionId }, data: { gatewayId: String(mpResponse.id) } });
    return { success: true, status: "PENDING", transactionId };
  }

  await prisma.transaction.update({ where: { id: transactionId }, data: { status: PaymentStatus.FAILED, gatewayId: String(mpResponse.id) } });
  return { success: false, error: MENSAGEM_DA_RECUSA_DO_CARTAO[mpResponse.status_detail || ""] || "Pagamento recusado pelo banco. Verifique os dados do cartão." };
}

/** O casamento vem sempre do presente (nunca do navegador): convidado e transação ficam nele. */
async function criarTransacaoPendenteDoCartao(
  gift: { id: string; weddingId: string; amount: number },
  guestName: string,
  guestPhone: string,
  payerEmail: string,
  valores: { finalAmount: number; fee: number },
) {
  const guest = await acharOuCriarConvidado({ weddingId: gift.weddingId, name: guestName, phone: guestPhone, email: payerEmail });
  return prisma.transaction.create({
    data: {
      weddingId: gift.weddingId,
      guestName,
      amount: valores.finalAmount,
      netAmount: gift.amount,
      fee: valores.fee,
      paymentMethod: "CREDIT_CARD",
      status: PaymentStatus.PENDING,
      giftId: gift.id,
      guestId: guest.id,
    },
  });
}

interface EntradaDaCobranca {
  transactionId: string;
  gift: { weddingId: string; amount: number; title: string };
  finalAmount: number;
  cardToken: string;
  paymentMethodId: string;
  installments: number;
  payer: { email: string; first_name: string; last_name: string };
}

/** Cobra na conta do casal (se conectada) ou na do Aceito. Null se o Mercado Pago não respondeu. */
async function cobrarNoCartao(e: EntradaDaCobranca): Promise<RespostaDoPagamento | null> {
  const { gift, finalAmount, cardToken, paymentMethodId, installments, payer } = e;
  const doCasal = await criarCartaoNaContaDoCasal({ transactionId: e.transactionId, weddingId: gift.weddingId, giftCents: gift.amount, finalCents: finalAmount, title: gift.title, cardToken, paymentMethodId, installments, payer });
  if (doCasal !== "sem_conexao") return doCasal;
  return pagamentoDoMercadoPago.create({
    body: { transaction_amount: finalAmount / 100, token: cardToken, description: `Presente de Casamento: ${gift.title}`, installments, payment_method_id: paymentMethodId, payer, external_reference: e.transactionId },
    requestOptions: { idempotencyKey: e.transactionId },
  });
}

/**
 * Processa o checkout com cartão de crédito via Mercado Pago (Checkout Transparente).
 * Recebe apenas o token gerado no navegador pelo MercadoPago.js: os dados do cartão nunca passam por aqui.
 */
export async function processarPagamentoComCartao(input: {
  giftId: string;
  guestName: string;
  guestPhone: string;
  cardToken: string;
  paymentMethodId: string;
  installments: number;
  payerEmail: string;
}): Promise<ResultadoDoCartao> {
  const parsed = EsquemaDoPagamentoComCartao.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const { giftId, guestPhone, cardToken, paymentMethodId, installments } = parsed.data;
  const guestName = normalizarTexto(parsed.data.guestName);
  const payerEmail = parsed.data.payerEmail.toLowerCase();

  try {
    // Proteção anti card-testing
    const rateLimit = await limitarUsoPorIp("CHECKOUT");
    if (!rateLimit.success) return { success: false, error: MENSAGEM_DE_MUITAS_TENTATIVAS };

    const found = await presenteParaPagar(giftId);
    if ("error" in found) return { success: false, error: found.error };
    const { gift } = found;
    // Com a conta do casal conectada o cartão não depende da configuração do Aceito
    if (!(await chavePublicaDoCasalSeConectado(gift.weddingId)) && !mercadoPagoEstaConfigurado()) return { success: false, error: "Pagamento com cartão indisponível no momento." };

    const { finalAmount, fee } = calcularTarifaDoCartao(gift.amount);
    const transaction = await criarTransacaoPendenteDoCartao(gift, guestName, guestPhone, payerEmail, { finalAmount, fee });
    const mpResponse = await cobrarNoCartao({ transactionId: transaction.id, gift, finalAmount, cardToken, paymentMethodId, installments, payer: { email: payerEmail, ...separarNome(guestName) } });
    if (!mpResponse) {
      await prisma.transaction.update({ where: { id: transaction.id }, data: { status: PaymentStatus.FAILED } });
      return { success: false, error: "Erro ao processar pagamento com cartão." };
    }

    return await tratarRespostaDoCartao(mpResponse, transaction.id, gift, finalAmount);
  } catch (error) {
    console.error("[processCardPaymentAction Error]:", error);
    return { success: false, error: "Erro ao processar pagamento com cartão." };
  }
}
