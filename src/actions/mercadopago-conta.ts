"use server";

import { revalidatePath } from "next/cache";
import { exigirCasamento } from "@/lib/security/wedding-context";
import { registrarAuditoria } from "@/lib/audit";
import { removerConexao } from "@/lib/pagamento/mp-conexao-server";

/** Desliga a conta do Mercado Pago do casal. Os próximos presentes voltam a cair na conta do Aceito e vão para a chave Pix. */
export async function desconectarMercadoPagoDoCasal(): Promise<{ success: true } | { success: false; error: string }> {
  const ctx = await exigirCasamento("/configuracoes");
  if (ctx.viaAdmin || ctx.impersonation) return { success: false, error: "Só quem é do casal desliga a conta." };
  await removerConexao(ctx.weddingId);
  await registrarAuditoria({ action: "wedding.mercadopago_disconnect", targetType: "wedding", targetId: ctx.weddingId });
  revalidatePath("/configuracoes/recebimento");
  return { success: true };
}
