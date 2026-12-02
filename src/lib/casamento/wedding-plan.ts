import "server-only";
import { cache } from "react";
import { PaymentStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { ID_DO_SUPER_ADMIN, type ContextoDeAutenticacaoSegura } from "@/lib/security/auth-guard";
import { obterCasamentoPrincipal } from "@/lib/security/wedding-context";
import { MODULOS_DO_TESTE_GRATIS, modulosDoPlano, planoInclui, mensagemDeUpgrade, type ModuloComBloqueio } from "@/lib/casamento/wedding-plan-modules";

export interface PlanoDoCasamento {
  /** Chave do plano pago mais recente (classic, vip, custom) ou null sem plano pago (em teste ou encerrado). */
  planId: string | null;
  modules: string[];
  /** Assinatura aprovada que dá o plano (ligada ao pedido de domínio), ou null sem plano pago. */
  subscriptionId: string | null;
  /** Fim do teste grátis (null em contas antigas, que nunca são bloqueadas). */
  trialEndsAt: Date | null;
  /** Sem plano pago, mas dentro dos 14 dias de teste. */
  emTeste: boolean;
}

/**
 * Plano do casamento: a última assinatura de casal APROVADA. Cobranças antigas sem weddingId
 * valem pelo casamento das contas que pagaram. Estornadas e pendentes não contam.
 */
export const obterPlanoDoCasamento = cache(async (weddingId: string): Promise<PlanoDoCasamento> => {
  const sub = await prisma.subscription.findFirst({
    where: {
      planType: "COUPLE",
      status: PaymentStatus.APPROVED,
      OR: [{ weddingId }, { weddingId: null, user: { weddingId } }],
    },
    orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    select: { id: true, planId: true, modules: true },
  });
  if (!sub) {
    const casamento = await prisma.wedding.findUnique({ where: { id: weddingId }, select: { trialEndsAt: true } });
    const trialEndsAt = casamento?.trialEndsAt ?? null;
    const emTeste = trialEndsAt !== null && trialEndsAt.getTime() > Date.now();
    return { planId: null, modules: emTeste ? [...MODULOS_DO_TESTE_GRATIS] : [], subscriptionId: null, trialEndsAt, emTeste };
  }
  return { planId: sub.planId, modules: modulosDoPlano(sub.planId, sub.modules), subscriptionId: sub.id, trialEndsAt: null, emTeste: false };
});

/**
 * O casamento pode usar este módulo? Nunca bloqueia o casamento principal (o mais antigo, que
 * já existia antes dos planos) nem a administração da plataforma ("*" / super admin).
 */
export async function casamentoTemModulo(
  ctx: { weddingId: string; session: ContextoDeAutenticacaoSegura },
  moduleId: ModuloComBloqueio,
): Promise<boolean> {
  const { weddingId, session } = ctx;
  if (session.userId === ID_DO_SUPER_ADMIN || session.allowedPaths.includes("*")) return true;
  const principal = await obterCasamentoPrincipal();
  if (principal?.id === weddingId) return true;
  const plan = await obterPlanoDoCasamento(weddingId);
  return planoInclui(plan.modules, moduleId);
}

/** Versão para páginas públicas (sem sessão): o casamento principal e os planos que incluem o módulo. */
export async function casamentoPublicoTemModulo(weddingId: string, moduleId: ModuloComBloqueio): Promise<boolean> {
  const principal = await obterCasamentoPrincipal();
  if (principal?.id === weddingId) return true;
  return planoInclui((await obterPlanoDoCasamento(weddingId)).modules, moduleId);
}

/** Para Server Actions: texto de recusa quando o plano não inclui o módulo, ou null se pode seguir. */
export async function recusaDeModulo(
  ctx: { weddingId: string; session: ContextoDeAutenticacaoSegura },
  moduleId: ModuloComBloqueio,
): Promise<string | null> {
  return (await casamentoTemModulo(ctx, moduleId)) ? null : mensagemDeUpgrade(moduleId);
}
