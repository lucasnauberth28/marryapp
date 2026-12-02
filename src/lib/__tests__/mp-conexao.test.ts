import { test } from "node:test";
import assert from "node:assert/strict";

import { assinarEstadoDaConexao, interpretarRespostaDoToken, lerEstadoDaConexao, montarUrlDeAutorizacao, precisaRenovarOToken, prazoDoRepasseNaChave, somarDiasUteis } from "../pagamento/mp-conexao.ts";

const AGORA = new Date("2027-01-12T12:00:00Z"); // terça-feira
const W = "11111111-1111-4111-8111-111111111111";
const U = "22222222-2222-4222-8222-222222222222";
const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres!";

test("a URL de autorização leva o app, o retorno e o state", () => {
  const url = new URL(montarUrlDeAutorizacao({ clientId: "123", redirectUri: "https://x.com/api/mercadopago/retorno", state: "abc" }));
  assert.equal(url.origin + url.pathname, "https://auth.mercadopago.com/authorization");
  assert.equal(url.searchParams.get("client_id"), "123");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("platform_id"), "mp");
  assert.equal(url.searchParams.get("redirect_uri"), "https://x.com/api/mercadopago/retorno");
});

test("o state vale 10 minutos, só com a assinatura certa e nunca adulterado", () => {
  const state = assinarEstadoDaConexao({ weddingId: W, userId: U }, SEGREDO, AGORA);
  assert.deepEqual(lerEstadoDaConexao(state, SEGREDO, new Date(AGORA.getTime() + 5 * 60_000)), { weddingId: W, userId: U });
  assert.equal(lerEstadoDaConexao(state, SEGREDO, new Date(AGORA.getTime() + 11 * 60_000)), null);
  assert.equal(lerEstadoDaConexao(state, "outro-segredo-com-mais-de-32-caracteres!!", AGORA), null);
  assert.equal(lerEstadoDaConexao(state.replace(W, "33333333-3333-4333-8333-333333333333"), SEGREDO, AGORA), null);
  for (const ruim of [null, "", "a.b.c", 42, `${W}.${U}.99999999999999.x`]) assert.equal(lerEstadoDaConexao(ruim, SEGREDO, AGORA), null);
});

test("lê a resposta do token e recusa a que vem incompleta", () => {
  const ok = interpretarRespostaDoToken({ access_token: "APP_USR-1", refresh_token: "TG-1", public_key: "APP_USR-pub", user_id: 8040, expires_in: 15552000 }, AGORA);
  assert.equal(ok?.mpUserId, "8040");
  assert.equal(ok?.accessToken, "APP_USR-1");
  assert.equal(ok?.refreshToken, "TG-1");
  assert.equal(ok?.expiresAt.getTime(), AGORA.getTime() + 15552000 * 1000);
  assert.equal(interpretarRespostaDoToken({ access_token: "x", public_key: "p", user_id: 1 }, AGORA)?.refreshToken, null);
  assert.equal(interpretarRespostaDoToken({ access_token: "x", public_key: "p", user_id: 1 }, AGORA)?.expiresAt.getTime(), AGORA.getTime() + 180 * 86_400_000);
  for (const ruim of [null, {}, { access_token: "x" }, { access_token: "x", public_key: "p" }, { public_key: "p", user_id: 1 }]) assert.equal(interpretarRespostaDoToken(ruim, AGORA), null);
});

test("renova quando faltam menos de 7 dias", () => {
  assert.equal(precisaRenovarOToken(new Date(AGORA.getTime() + 6 * 86_400_000), AGORA), true);
  assert.equal(precisaRenovarOToken(new Date(AGORA.getTime() + 8 * 86_400_000), AGORA), false);
  assert.equal(precisaRenovarOToken(new Date(AGORA.getTime() - 1000), AGORA), true);
});

test("dias úteis pulam o fim de semana", () => {
  assert.equal(somarDiasUteis(new Date("2027-01-12T12:00:00Z"), 1).toISOString().slice(0, 10), "2027-01-13"); // terça -> quarta
  assert.equal(somarDiasUteis(new Date("2027-01-15T12:00:00Z"), 1).toISOString().slice(0, 10), "2027-01-18"); // sexta -> segunda
  assert.equal(somarDiasUteis(new Date("2027-01-16T12:00:00Z"), 1).toISOString().slice(0, 10), "2027-01-18"); // sábado -> segunda
  assert.equal(somarDiasUteis(new Date("2027-01-12T12:00:00Z"), 0).toISOString().slice(0, 10), "2027-01-12");
});

test("o prazo do repasse na chave parte do que vier por último: aprovação ou liberação do Mercado Pago", () => {
  assert.equal(prazoDoRepasseNaChave({ aprovadoEm: AGORA, liberadoEm: null }).toISOString().slice(0, 10), "2027-01-13");
  assert.equal(prazoDoRepasseNaChave({ aprovadoEm: AGORA, liberadoEm: new Date("2027-01-11T12:00:00Z") }).toISOString().slice(0, 10), "2027-01-13");
  assert.equal(prazoDoRepasseNaChave({ aprovadoEm: AGORA, liberadoEm: new Date("2027-01-26T12:00:00Z") }).toISOString().slice(0, 10), "2027-01-27");
});
