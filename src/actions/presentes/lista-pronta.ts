"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { exigirCasamento } from "@/lib/security/wedding-context";
import { presentesParaCriar } from "@/lib/presentes/lista-pronta";

/** Cadastra a lista pronta de presentes em dinheiro. Não repete o que o casal já tem. */
export async function criarListaProntaDePresentes(): Promise<{ success: true; criados: number } | { success: false; error: string }> {
  const { weddingId } = await exigirCasamento("/presentes-admin");
  try {
    const existentes = await prisma.gift.findMany({ where: { weddingId }, select: { title: true } });
    const novos = presentesParaCriar(existentes.map((g) => g.title));
    if (novos.length === 0) return { success: true, criados: 0 };
    await prisma.gift.createMany({ data: novos.map((p) => ({ weddingId, title: p.title, description: p.description, amount: p.amountCents, imageUrl: p.imagem })) });
    revalidatePath("/casamento", "layout");
    revalidatePath("/presentes-admin");
    revalidatePath("/dashboard");
    return { success: true, criados: novos.length };
  } catch (error) {
    console.error("Failed to create ready gift list:", error);
    return { success: false, error: "Não deu para criar a lista. Tente de novo." };
  }
}
