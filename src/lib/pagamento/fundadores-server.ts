import "server-only";
import { PaymentStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { CODIGO_DE_FUNDADOR, estadoDosFundadores, type EstadoDosFundadores } from "./fundadores";

/** Quantos fundadores já ocuparam vaga: contas distintas com compra aprovada, ou com Pix ainda dentro da validade. */
export async function contarVagasDeFundadoresUsadas(agora = new Date()): Promise<number> {
  const compras = await prisma.subscription.findMany({
    where: {
      couponCode: CODIGO_DE_FUNDADOR,
      userId: { not: null },
      OR: [{ status: PaymentStatus.APPROVED }, { status: PaymentStatus.PENDING, expiresAt: { gt: agora } }],
    },
    distinct: ["userId"],
    select: { userId: true },
  });
  return compras.length;
}

export async function obterEstadoDosFundadores(agora = new Date()): Promise<EstadoDosFundadores> {
  return estadoDosFundadores(await contarVagasDeFundadoresUsadas(agora), agora);
}

/** Data do primeiro pagamento aprovado de fundador desta conta, ou null se nunca foi fundador. */
export async function primeiroPagamentoDeFundador(userId: string): Promise<Date | null> {
  const primeiro = await prisma.subscription.findFirst({
    where: { userId, couponCode: CODIGO_DE_FUNDADOR, status: PaymentStatus.APPROVED, paidAt: { not: null } },
    orderBy: { paidAt: "asc" },
    select: { paidAt: true },
  });
  return primeiro?.paidAt ?? null;
}
