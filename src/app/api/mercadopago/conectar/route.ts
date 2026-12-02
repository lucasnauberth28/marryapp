import { NextResponse } from "next/server";
import { exigirCasamento } from "@/lib/security/wedding-context";
import { ErroDeAutorizacao } from "@/lib/security/authorization-error";
import { assinarEstadoDaConexao, montarUrlDeAutorizacao } from "@/lib/pagamento/mp-conexao";
import { conexaoComMercadoPagoEstaDisponivel, idDoAppDoMercadoPago, urlDeAutorizacaoBase, urlDeRetornoDoMercadoPago } from "@/lib/pagamento/mp-conexao-server";

export const dynamic = "force-dynamic";

const VOLTA = "/configuracoes/recebimento";

/** Começa a conexão: só quem é do casal, e só com o app do Aceito configurado. Leva à tela de autorização do Mercado Pago. */
export async function GET(req: Request) {
  const origem = new URL(req.url).origin;
  try {
    const ctx = await exigirCasamento("/configuracoes");
    if (ctx.viaAdmin || ctx.impersonation) return NextResponse.redirect(`${origem}${VOLTA}?mp=negado`);
    const segredo = process.env.JWT_SECRET;
    if (!conexaoComMercadoPagoEstaDisponivel() || !segredo) return NextResponse.redirect(`${origem}${VOLTA}?mp=indisponivel`);
    const state = assinarEstadoDaConexao({ weddingId: ctx.weddingId, userId: ctx.session.userId }, segredo, new Date());
    const destino = montarUrlDeAutorizacao({ clientId: idDoAppDoMercadoPago(), redirectUri: urlDeRetornoDoMercadoPago(), state, base: urlDeAutorizacaoBase() });
    return NextResponse.redirect(destino);
  } catch (erro) {
    if (!(erro instanceof ErroDeAutorizacao)) console.error("[MP conectar]", erro);
    return NextResponse.redirect(`${origem}/login`);
  }
}
