import { NextResponse } from "next/server";
import { pagamentoDoMercadoPago } from "@/lib/pagamento/mercadopago";
import { interpretarReferenciaDaAssinatura } from "@/lib/pagamento/subscription-period";
import prisma from "@/lib/prisma";
import { buscarPagamentoDaContaDoCasal, liberacaoDoPagamento, obterCredenciaisDoCasal, type PagamentoDoCasal } from "@/lib/pagamento/mp-conexao-server";
import { conferirAssinaturaDoAviso } from "./_webhook/autenticidade";
import { tratarPagamentoDeAssinatura } from "./_webhook/assinatura-de-plano";
import { tratarPagamentoDePresente } from "./_webhook/presente";
import { registrarResultadoDoAviso } from "./_webhook/registro";

/** O pagamento no Mercado Pago. Presente pago na conta do casal só se lê com o token dele; o resto, com o do Aceito. */
async function buscarPagamento(paymentId: string): Promise<PagamentoDoCasal | null> {
  const doCasal = await prisma.transaction.findFirst({ where: { gatewayId: paymentId, settlement: "CONNECTED" }, select: { weddingId: true } });
  if (!doCasal) return (await pagamentoDoMercadoPago.get({ id: paymentId })) as unknown as PagamentoDoCasal;
  const credenciais = await obterCredenciaisDoCasal(doCasal.weddingId);
  return credenciais ? buscarPagamentoDaContaDoCasal(credenciais.accessToken, paymentId) : null;
}

async function tratarAviso(req: Request) {
  try {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const paymentId = String(url.searchParams.get("data.id") ?? body.data?.id ?? body.id ?? "");

    const recusada = conferirAssinaturaDoAviso(req, url, paymentId);
    if (recusada) return recusada;

    // Só processa notificações do tipo 'payment'
    const type = body.type ?? body.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
    if (type !== "payment") return NextResponse.json({ received: true });
    if (!paymentId || !/^\d+$/.test(paymentId)) return NextResponse.json({ error: "No payment ID found" }, { status: 400 });

    // Busca os dados atualizados diretamente no Mercado Pago (fonte da verdade)
    const mpResponse = await buscarPagamento(paymentId);
    // Sem como consultar (token do casal indisponível): 500 para o Mercado Pago tentar de novo mais tarde
    if (!mpResponse) return NextResponse.json({ error: "Payment unavailable" }, { status: 500 });
    const status = mpResponse.status;
    const liberadoEm = liberacaoDoPagamento(mpResponse);
    if (status === "approved" && liberadoEm) await prisma.transaction.updateMany({ where: { gatewayId: paymentId }, data: { releaseAt: liberadoEm } });
    const internalTxId = mpResponse.external_reference;

    // Assinaturas de plano têm referência própria ("assinatura:<id>"); o resto é presente.
    const subscriptionId = interpretarReferenciaDaAssinatura(internalTxId);
    if (subscriptionId) return tratarPagamentoDeAssinatura(subscriptionId, paymentId, status, mpResponse.transaction_amount);
    if (!internalTxId) return NextResponse.json({ received: true, ignored: "no external reference" });
    return tratarPagamentoDePresente(internalTxId, paymentId, status, mpResponse.transaction_amount);
  } catch (error) {
    console.error("[Webhook Mercado Pago Error]:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

/** Entrada do webhook: o processamento está em `_webhook`; aqui só se responde e se registra o resultado. */
export async function POST(req: Request) {
  const response = await tratarAviso(req);
  await registrarResultadoDoAviso(req, response);
  return response;
}
