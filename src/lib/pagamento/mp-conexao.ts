// Conta do casal no Mercado Pago (OAuth) e o prazo do repasse. Puro (só node:crypto), roda nos testes.
// O servidor (mp-conexao-server.ts) faz as chamadas de rede e guarda os tokens cifrados.
import { createHmac, timingSafeEqual } from "node:crypto";

const API_DO_MERCADO_PAGO = "https://api.mercadopago.com";

/** Os endereços do Mercado Pago. O simulado dos testes só vale em localhost: o token do casal nunca vai para outro servidor. */
export function enderecosDoMercadoPago(simulado?: string): { autorizacao: string; api: string } {
  const base = simulado && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(simulado.trim()) ? simulado.trim().replace(/\/$/, "") : null;
  return base ? { autorizacao: `${base}/mp/authorization`, api: base } : { autorizacao: "https://auth.mercadopago.com/authorization", api: API_DO_MERCADO_PAGO };
}

/** Tela de autorização do Mercado Pago: o casal entra na conta dele e autoriza o Aceito a cobrar em nome dele. */
export const URL_DE_AUTORIZACAO_DO_MERCADO_PAGO = "https://auth.mercadopago.com/authorization";

export function montarUrlDeAutorizacao(params: { clientId: string; redirectUri: string; state: string; base?: string }): string {
  const url = new URL(params.base ?? URL_DE_AUTORIZACAO_DO_MERCADO_PAGO);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("platform_id", "mp");
  url.searchParams.set("state", params.state);
  url.searchParams.set("redirect_uri", params.redirectUri);
  return url.toString();
}

// ---------- state: prova de que a volta do Mercado Pago é de uma conexão que ESTE casal começou ----------

const VALIDADE_DO_STATE_EM_MS = 10 * 60 * 1000;

const assinatura = (corpo: string, segredo: string) => createHmac("sha256", segredo).update(corpo).digest("base64url");

/** `weddingId.userId.expiraEmMs.assinatura`: o navegador devolve isto no retorno e o servidor confere. */
export function assinarEstadoDaConexao(dados: { weddingId: string; userId: string }, segredo: string, agora: Date): string {
  const corpo = `${dados.weddingId}.${dados.userId}.${agora.getTime() + VALIDADE_DO_STATE_EM_MS}`;
  return `${corpo}.${assinatura(corpo, segredo)}`;
}

export function lerEstadoDaConexao(state: unknown, segredo: string, agora: Date): { weddingId: string; userId: string } | null {
  if (typeof state !== "string") return null;
  const partes = state.split(".");
  if (partes.length !== 4) return null;
  const [weddingId, userId, expira, recebida] = partes;
  if (!/^[0-9a-f-]{36}$/i.test(weddingId) || !/^[0-9a-f-]{36}$/i.test(userId) || !/^\d{10,16}$/.test(expira)) return null;
  const esperada = assinatura(`${weddingId}.${userId}.${expira}`, segredo);
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return Number(expira) > agora.getTime() ? { weddingId, userId } : null;
}

// ---------- resposta do token ----------

export interface TokensDoCasal {
  mpUserId: string;
  accessToken: string;
  refreshToken: string | null;
  publicKey: string;
  expiresAt: Date;
}

/** Lê a resposta de /oauth/token. Sem token, chave pública ou usuário, não serve (null). */
export function interpretarRespostaDoToken(json: unknown, agora: Date): TokensDoCasal | null {
  const r = json as { access_token?: unknown; refresh_token?: unknown; public_key?: unknown; user_id?: unknown; expires_in?: unknown } | null;
  if (!r || typeof r.access_token !== "string" || !r.access_token || typeof r.public_key !== "string" || !r.public_key) return null;
  const usuario = typeof r.user_id === "number" || typeof r.user_id === "string" ? String(r.user_id) : "";
  if (!usuario) return null;
  const segundos = typeof r.expires_in === "number" && r.expires_in > 0 ? r.expires_in : 180 * 24 * 3600; // o token vale 180 dias
  return {
    mpUserId: usuario,
    accessToken: r.access_token,
    refreshToken: typeof r.refresh_token === "string" && r.refresh_token ? r.refresh_token : null,
    publicKey: r.public_key,
    expiresAt: new Date(agora.getTime() + segundos * 1000),
  };
}

/** Renova com 7 dias de folga: o token vale 180 dias e o refresh é pedido quando falta menos que isso. */
export function precisaRenovarOToken(expiresAt: Date, agora: Date): boolean {
  return expiresAt.getTime() - agora.getTime() < 7 * 24 * 3600 * 1000;
}

// ---------- prazo do repasse ----------

/** Soma dias úteis (segunda a sexta; feriados não entram na conta). Parte do dia seguinte se cair no fim de semana. */
export function somarDiasUteis(data: Date, dias: number): Date {
  const d = new Date(data.getTime());
  let faltam = dias;
  while (faltam > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const semana = d.getUTCDay();
    if (semana !== 0 && semana !== 6) faltam -= 1;
  }
  return d;
}

/**
 * Prazo do repasse na chave Pix: 1 dia útil depois do que vier por último, a aprovação do pagamento ou a liberação do dinheiro
 * pelo Mercado Pago (money_release_date). O Pix é liberado na hora; o cartão, na data que o Mercado Pago informa.
 */
export function prazoDoRepasseNaChave(params: { aprovadoEm: Date; liberadoEm: Date | null }): Date {
  const base = params.liberadoEm && params.liberadoEm.getTime() > params.aprovadoEm.getTime() ? params.liberadoEm : params.aprovadoEm;
  return somarDiasUteis(base, 1);
}
