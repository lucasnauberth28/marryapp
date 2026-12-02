import "server-only";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { registrarAuditoria } from "@/lib/audit";
import { fimDoTesteDoFornecedor } from "@/lib/pagamento/teste-gratis";

/**
 * Regra única da curadoria de fornecedores: aprovar e recusar. Usada pela tela antiga (/curadoria, por permissão
 * de caminho) e pela administração (/admin/fornecedores, por requirePlatformAdmin). Quem chama confere a permissão
 * ANTES; aqui só há a regra, a gravação e o registro (AuditLog).
 */

function revalidarFornecedor(vendorId: string) {
  revalidatePath("/fornecedores");
  revalidatePath(`/fornecedores/${vendorId}`);
  revalidatePath("/curadoria");
  revalidatePath("/admin/fornecedores");
}

export async function aprovarFornecedor(vendorId: string): Promise<void> {
  const atual = await prisma.partnerVendor.findUnique({ where: { id: vendorId }, select: { planTier: true, trialEndsAt: true } });
  // O teste grátis de 30 dias começa na aprovação, com o Pro, e só uma vez por perfil
  const teste = atual && atual.planTier === "FREE" && !atual.trialEndsAt ? fimDoTesteDoFornecedor(new Date()) : null;
  await prisma.partnerVendor.update({
    where: { id: vendorId },
    data: { curationStatus: "APPROVED", isVerified: true, curationNotes: "Aprovado pela curadoria Aceito.", ...(teste ? { planTier: "PRO", planExpiresAt: teste, trialEndsAt: teste } : {}) },
  });
  await registrarAuditoria({ action: "vendor.approve", targetType: "partner_vendor", targetId: vendorId });
  revalidarFornecedor(vendorId);
}

export async function recusarFornecedor(vendorId: string, reason?: string): Promise<void> {
  await prisma.partnerVendor.update({
    where: { id: vendorId },
    data: { curationStatus: "REJECTED", isVerified: false, curationNotes: reason || "Documentação pendente ou inconsistente." },
  });
  await registrarAuditoria({ action: "vendor.reject", targetType: "partner_vendor", targetId: vendorId, details: { reason: (reason || "").slice(0, 500) } });
  revalidarFornecedor(vendorId);
}
