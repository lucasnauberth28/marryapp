"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { exigirCasamento } from "@/lib/security/wedding-context";
import { tarefasParaCriar } from "@/lib/tarefas/checklist-pronto";

/** Cria o checklist pronto com prazos pela data do casamento. Não repete o que o casal já tem. */
export async function criarChecklistPronto(): Promise<{ success: true; criadas: number } | { success: false; error: string }> {
  const { weddingId } = await exigirCasamento("/pendencias");
  try {
    const [existentes, casamento, ultima] = await Promise.all([
      prisma.task.findMany({ where: { weddingId }, select: { title: true } }),
      prisma.wedding.findUnique({ where: { id: weddingId }, select: { weddingDate: true } }),
      prisma.task.findFirst({ where: { weddingId, status: "TODO" }, orderBy: { position: "desc" }, select: { position: true } }),
    ]);
    const novas = tarefasParaCriar(existentes.map((t) => t.title), casamento?.weddingDate ?? null, new Date());
    if (novas.length === 0) return { success: true, criadas: 0 };
    const base = ultima?.position ?? 0;
    await prisma.task.createMany({ data: novas.map((t, i) => ({ weddingId, title: t.title, description: t.description, dueDate: t.dueDate, status: "TODO" as const, position: base + (i + 1) * 1024 })) });
    revalidatePath("/pendencias");
    revalidatePath("/dashboard");
    return { success: true, criadas: novas.length };
  } catch (error) {
    console.error("Failed to create ready checklist:", error);
    return { success: false, error: "Não deu para criar o checklist. Tente de novo." };
  }
}
