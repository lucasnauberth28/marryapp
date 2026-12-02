import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { exigirCasamento } from "@/lib/security/wedding-context";
import { ErroDeAutorizacao } from "@/lib/security/authorization-error";
import { registrarAuditoria } from "@/lib/audit";
import { lerEstadoDaConexao } from "@/lib/pagamento/mp-conexao";
import { conexaoComMercadoPagoEstaDisponivel, guardarConexao, trocarCodigoPorTokens } from "@/lib/pagamento/mp-conexao-server";

export const dynamic = "force-dynamic";

const VOLTA = "/configuracoes/recebimento";

/**
 * Volta do Mercado Pago com o código de autorização. Só vale se o `state` foi assinado por nós para ESTE casal e esta pessoa,
 * e se quem volta é a mesma pessoa, ainda logada. Os tokens são trocados no servidor e guardados cifrados.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ir = (resultado: string) => NextResponse.redirect(`${url.origin}${VOLTA}?mp=${resultado}`);
  try {
    const ctx = await exigirCasamento("/configuracoes");
    const segredo = process.env.JWT_SECRET;
    if (!segredo || !conexaoComMercadoPagoEstaDisponivel()) return ir("indisponivel");
    if (url.searchParams.get("error")) return ir("cancelado");

    const estado = lerEstadoDaConexao(url.searchParams.get("state"), segredo, new Date());
    if (!estado || estado.weddingId !== ctx.weddingId || estado.userId !== ctx.session.userId) return ir("negado");
    const code = url.searchParams.get("code");
    if (!code || !/^[A-Za-z0-9_-]{8,200}$/.test(code)) return ir("erro");

    const tokens = await trocarCodigoPorTokens(code);
    if (!tokens) return ir("erro");
    await guardarConexao(ctx.weddingId, ctx.session.userId, tokens);
    await registrarAuditoria({ action: "wedding.mercadopago_connect", targetType: "wedding", targetId: ctx.weddingId, details: { mpUserId: tokens.mpUserId } });
    revalidatePath(VOLTA);
    return ir("ok");
  } catch (erro) {
    if (!(erro instanceof ErroDeAutorizacao)) console.error("[MP retorno]", erro);
    return NextResponse.redirect(`${url.origin}/login`);
  }
}
