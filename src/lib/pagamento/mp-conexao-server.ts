import "server-only";
import prisma from "@/lib/prisma";
import { cifraDoRepasseEstaConfigurada, cifrarSegredoDoRepasse, decifrarSegredoDoRepasse } from "@/lib/security/payout-crypto";
import { enderecosDoMercadoPago, interpretarRespostaDoToken, precisaRenovarOToken, type TokensDoCasal } from "./mp-conexao";

const enderecos = () => enderecosDoMercadoPago(process.env.MERCADOPAGO_SIMULADO_URL);

/** O app do Aceito no Mercado Pago (marketplace) está configurado? Sem isso, o casal só informa a chave Pix. */
export function conexaoComMercadoPagoEstaDisponivel(): boolean {
  return Boolean(process.env.MERCADOPAGO_CLIENT_ID && process.env.MERCADOPAGO_CLIENT_SECRET && cifraDoRepasseEstaConfigurada());
}

export const urlDeRetornoDoMercadoPago = () => `${(process.env.NEXT_PUBLIC_BASE_URL ?? "").replace(/\/+$/, "")}/api/mercadopago/retorno`;
export const urlDeAutorizacaoBase = () => enderecos().autorizacao;
export const idDoAppDoMercadoPago = () => process.env.MERCADOPAGO_CLIENT_ID ?? "";

async function pedirToken(corpo: Record<string, string>): Promise<TokensDoCasal | null> {
  try {
    const r = await fetch(`${enderecos().api}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ client_id: process.env.MERCADOPAGO_CLIENT_ID, client_secret: process.env.MERCADOPAGO_CLIENT_SECRET, ...corpo }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      console.error("[MP OAuth]", r.status);
      return null;
    }
    return interpretarRespostaDoToken(await r.json(), new Date());
  } catch (erro) {
    console.error("[MP OAuth]", erro instanceof Error ? erro.name : "erro");
    return null;
  }
}

export const trocarCodigoPorTokens = (code: string) => pedirToken({ grant_type: "authorization_code", code, redirect_uri: urlDeRetornoDoMercadoPago() });
const renovarTokens = (refreshToken: string) => pedirToken({ grant_type: "refresh_token", refresh_token: refreshToken });

const contexto = (weddingId: string, parte: "access" | "refresh") => `wedding:${weddingId}:mp-${parte}`;

/** Guarda (ou troca) a conexão do casamento, com os dois tokens cifrados. */
export async function guardarConexao(weddingId: string, userId: string, t: TokensDoCasal): Promise<void> {
  const dados = {
    mpUserId: t.mpUserId,
    accessTokenEnc: cifrarSegredoDoRepasse(t.accessToken, contexto(weddingId, "access")),
    refreshTokenEnc: t.refreshToken ? cifrarSegredoDoRepasse(t.refreshToken, contexto(weddingId, "refresh")) : null,
    publicKey: t.publicKey,
    accessExpiresAt: t.expiresAt,
    connectedByUserId: userId,
  };
  await prisma.weddingMercadoPagoConnection.upsert({ where: { weddingId }, create: { weddingId, ...dados }, update: { ...dados, connectedAt: new Date() } });
}

export async function removerConexao(weddingId: string): Promise<void> {
  await prisma.weddingMercadoPagoConnection.deleteMany({ where: { weddingId } });
}

/** O que a tela mostra: se está conectado e desde quando. Nunca o token. */
export async function obterVisaoDaConexao(weddingId: string): Promise<{ conectado: false } | { conectado: true; desde: Date; mpUserId: string }> {
  const c = await prisma.weddingMercadoPagoConnection.findUnique({ where: { weddingId }, select: { connectedAt: true, mpUserId: true } });
  return c ? { conectado: true, desde: c.connectedAt, mpUserId: c.mpUserId } : { conectado: false };
}

/**
 * Token e chave pública do casal, renovando o token quando falta pouco para vencer. Null se não há conexão ou se não deu para
 * usá-la (token vencido sem renovação, cifra indisponível): quem chama segue pelo caminho normal, com o dinheiro na conta do Aceito.
 */
export async function obterCredenciaisDoCasal(weddingId: string): Promise<{ accessToken: string; publicKey: string } | null> {
  const c = await prisma.weddingMercadoPagoConnection.findUnique({ where: { weddingId } });
  if (!c) return null;
  try {
    const agora = new Date();
    let accessToken = decifrarSegredoDoRepasse(c.accessTokenEnc, contexto(weddingId, "access"));
    if (precisaRenovarOToken(c.accessExpiresAt, agora)) {
      const refresh = c.refreshTokenEnc ? decifrarSegredoDoRepasse(c.refreshTokenEnc, contexto(weddingId, "refresh")) : null;
      const novos = refresh ? await renovarTokens(refresh) : null;
      if (novos) {
        await guardarConexao(weddingId, c.connectedByUserId ?? "", { ...novos, publicKey: novos.publicKey || c.publicKey });
        accessToken = novos.accessToken;
      } else if (c.accessExpiresAt.getTime() <= agora.getTime()) {
        return null; // venceu e não renovou: o casal precisa conectar de novo
      }
    }
    return { accessToken, publicKey: c.publicKey };
  } catch (erro) {
    console.error("[MP conexão]", erro instanceof Error ? erro.name : "erro");
    return null;
  }
}

// ---------- pagamentos na conta do casal ----------

export interface PagamentoDoCasal {
  id: string | number;
  status?: string;
  status_detail?: string;
  transaction_amount?: number;
  money_release_date?: string | null;
  external_reference?: string;
  point_of_interaction?: { transaction_data?: { qr_code?: string } };
}

async function chamar(token: string, caminho: string, init: { method: "GET" | "POST"; corpo?: unknown; idempotencia?: string }): Promise<PagamentoDoCasal | null> {
  try {
    const r = await fetch(`${enderecos().api}${caminho}`, {
      method: init.method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.idempotencia ? { "X-Idempotency-Key": init.idempotencia } : {}) },
      body: init.corpo ? JSON.stringify(init.corpo) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) {
      console.error("[MP casal]", r.status);
      return null;
    }
    return (await r.json()) as PagamentoDoCasal;
  } catch (erro) {
    console.error("[MP casal]", erro instanceof Error ? erro.name : "erro");
    return null;
  }
}

/** Cria o pagamento NA CONTA DO CASAL, com a taxa do Aceito em `application_fee` (em reais). Null se o Mercado Pago recusar. */
export const criarPagamentoNaContaDoCasal = (token: string, corpo: Record<string, unknown>, idempotencia: string) => chamar(token, "/v1/payments", { method: "POST", corpo, idempotencia });
export const buscarPagamentoDaContaDoCasal = (token: string, id: string) => chamar(token, `/v1/payments/${encodeURIComponent(id)}`, { method: "GET" });

/** Data de liberação do dinheiro informada pelo Mercado Pago (money_release_date), ou null. */
export function liberacaoDoPagamento(p: Pick<PagamentoDoCasal, "money_release_date">): Date | null {
  if (!p.money_release_date) return null;
  const d = new Date(p.money_release_date);
  return Number.isNaN(d.getTime()) ? null : d;
}
