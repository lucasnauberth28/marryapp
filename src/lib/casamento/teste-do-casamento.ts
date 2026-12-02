import "server-only";
import { cache } from "react";
import { PaymentStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { situacaoDoTeste, type SituacaoDoTeste } from "@/lib/pagamento/teste-gratis";

/**
 * Situação do teste grátis do casamento: pago, em teste ou encerrado. Uma consulta por requisição.
 * A mesma regra de plano de obterPlanoDoCasamento (assinatura de casal aprovada do casamento); fica aqui, sem importar o
 * contexto do casamento, para o contexto poder usá-la sem ciclo de importação.
 */
export const obterSituacaoDoTesteDoCasamento = cache(async (weddingId: string, fimDoTesteEmMs: number | null): Promise<SituacaoDoTeste> => {
  const trialEndsAt = fimDoTesteEmMs === null ? null : new Date(fimDoTesteEmMs);
  if (!trialEndsAt) return { estado: "pago" };
  const paga = await prisma.subscription.findFirst({
    where: { planType: "COUPLE", status: PaymentStatus.APPROVED, OR: [{ weddingId }, { weddingId: null, user: { weddingId } }] },
    select: { id: true },
  });
  return situacaoDoTeste({ trialEndsAt, temPlanoPago: Boolean(paga), agora: new Date() });
});
