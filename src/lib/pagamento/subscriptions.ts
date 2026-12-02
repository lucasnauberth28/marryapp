import "server-only";
import { CODIGO_DE_FUNDADOR } from "@/lib/pagamento/fundadores";
import { PaymentStatus, VendorPlanTier } from "@prisma/client";
import prisma from "@/lib/prisma";
import { valorPagoConfere } from "@/lib/security/webhook-signature";
import { proximoFimDoPeriodoDoFornecedor, nivelDoFornecedorParaOPlano } from "@/lib/pagamento/subscription-period";
import { avisarDepois } from "@/lib/notifications/service";
import { avisarPlanoAtivado } from "@/lib/notifications/events";

export type ResultadoDaAtivacao = "activated" | "already" | "amount_mismatch" | "not_found";

type Transacao = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type AssinaturaPaga = { id: string; planId: string; planType: string; userId: string | null; couponCode: string | null };

/** O uso do cupom só conta com o pagamento aprovado, e nunca passa do limite. */
async function contarUsoDoCupom(tx: Transacao, sub: AssinaturaPaga) {
  // O preço de fundador não é uma linha da tabela de cupons: as vagas saem da contagem de assinaturas (fundadores-server.ts)
  if (!sub.couponCode || sub.couponCode === CODIGO_DE_FUNDADOR) return;
  const counted = await tx.$executeRaw`
    UPDATE "coupons" SET "redemptions" = "redemptions" + 1
    WHERE "code" = ${sub.couponCode} AND ("maxRedemptions" IS NULL OR "redemptions" < "maxRedemptions")`;
  if (counted === 0) console.warn(`[Assinatura] ${sub.id} paga com o cupom ${sub.couponCode}, que já estava no limite de usos.`);
}

/** Plano de fornecedor: começa o novo período, volta os avisos de vencimento e libera os pedidos bloqueados. */
async function liberarPlanoDoFornecedor(tx: Transacao, sub: AssinaturaPaga, now: Date) {
  const tier = sub.planType === "VENDOR" ? nivelDoFornecedorParaOPlano(sub.planId) : null;
  if (!tier || !sub.userId) return;
  const user = await tx.user.findUnique({
    where: { id: sub.userId },
    select: { partnerVendor: { select: { id: true, planTier: true, planExpiresAt: true } } },
  });
  const vendor = user?.partnerVendor;
  if (!vendor) {
    console.error(`[Assinatura] ${sub.id} paga, mas a conta não tem fornecedor vinculado.`);
    return;
  }
  const periodEnd = proximoFimDoPeriodoDoFornecedor({ currentTier: vendor.planTier, currentExpiresAt: vendor.planExpiresAt, newTier: tier, now });
  await tx.partnerVendor.update({
    where: { id: vendor.id },
    // Novo período: os avisos de vencimento voltam a valer.
    data: { planTier: VendorPlanTier[tier], planExpiresAt: periodEnd, planReminderDays: null },
  });
  // Pro/Master liberam os pedidos que chegaram bloqueados pelo limite do Start.
  await tx.vendorLead.updateMany({ where: { vendorId: vendor.id, locked: true }, data: { locked: false } });
  await tx.subscription.update({ where: { id: sub.id }, data: { periodEnd } });
}

/**
 * Aplica um pagamento aprovado: marca a assinatura como paga e libera o plano.
 * Idempotente: o webhook e a conferência da tela podem chamar ao mesmo tempo,
 * e só a primeira chamada muda alguma coisa.
 */
export async function aplicarPagamentoAprovado(
  subscriptionId: string,
  payment: { id: string; amountInReais: number | undefined },
): Promise<ResultadoDaAtivacao> {
  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: { id: true, status: true, amount: true, planId: true, planType: true, userId: true, couponCode: true },
  });
  if (!sub) return "not_found";
  if (sub.status === PaymentStatus.APPROVED) return "already";

  // O valor pago precisa ser exatamente o gravado quando o Pix foi gerado (catálogo menos cupom e crédito).
  if (!valorPagoConfere(payment.amountInReais, sub.amount)) {
    console.error(`[Assinatura] Valor divergente em ${sub.id}: pago ${payment.amountInReais}, esperado ${sub.amount / 100}.`);
    await prisma.subscription.updateMany({
      where: { id: sub.id, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.FAILED },
    });
    return "amount_mismatch";
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.subscription.updateMany({
      where: { id: sub.id, status: { not: PaymentStatus.APPROVED } },
      data: { status: PaymentStatus.APPROVED, gatewayId: payment.id, paidAt: now },
    });
    if (updated.count === 0) return "already";

    await contarUsoDoCupom(tx, sub);
    await liberarPlanoDoFornecedor(tx, sub, now);
    // Planos de casal ficam registrados como pagos na assinatura; o painel lê a última aprovada.
    return "activated";
  });
  // Aviso no sino de quem pagou, depois da resposta; só o primeiro processamento chega aqui.
  if (result === "activated") avisarDepois(() => avisarPlanoAtivado(sub.id));
  return result;
}

/** Pagamento recusado ou cancelado no gateway: a cobrança deixa de valer. */
export async function marcarPagamentoComoFalho(subscriptionId: string) {
  await prisma.subscription.updateMany({
    where: { id: subscriptionId, status: PaymentStatus.PENDING },
    data: { status: PaymentStatus.REJECTED },
  });
}

/**
 * Estorno ou chargeback: a assinatura volta e, se era o período em vigor do fornecedor,
 * ele volta para o plano gratuito.
 */
export async function reembolsarAssinatura(subscriptionId: string) {
  await prisma.$transaction(async (tx) => {
    const sub = await tx.subscription.findUnique({
      where: { id: subscriptionId },
      select: { status: true, periodEnd: true, user: { select: { partnerVendorId: true } } },
    });
    if (!sub || sub.status !== PaymentStatus.APPROVED) return;
    await tx.subscription.update({ where: { id: subscriptionId }, data: { status: PaymentStatus.REFUNDED } });
    // Pedido de reembolso registrado na administração: o estorno chegou, então o pedido está concluído.
    await tx.refundRequest.updateMany({ where: { subscriptionId, status: "REQUESTED" }, data: { status: "REFUNDED" } });
    const vendorId = sub.user?.partnerVendorId;
    if (vendorId && sub.periodEnd) {
      await tx.partnerVendor.updateMany({
        where: { id: vendorId, planExpiresAt: sub.periodEnd },
        data: { planTier: VendorPlanTier.FREE, planExpiresAt: null },
      });
    }
  });
}

/**
 * Fornecedores com período vencido voltam ao plano gratuito. Planos sem data (dados manualmente) ficam.
 * Devolve também quem expirou, para o aviso "seu plano venceu".
 */
export async function expirarPlanosDeFornecedor(now = new Date()) {
  const where = { planTier: { not: VendorPlanTier.FREE }, planExpiresAt: { lt: now } };
  const due = await prisma.partnerVendor.findMany({ where, select: { id: true, planTier: true, planExpiresAt: true } });
  const result = await prisma.partnerVendor.updateMany({
    where: { ...where, id: { in: due.map((v) => v.id) } },
    data: { planTier: VendorPlanTier.FREE, planExpiresAt: null, planReminderDays: null },
  });
  const vendors = due.map((v) => ({
    id: v.id,
    planName: v.planTier === VendorPlanTier.MASTER ? "Master" : "Pro",
    expiredAt: v.planExpiresAt ?? now,
  }));
  return { count: result.count, vendors };
}
