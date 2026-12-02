// Google, Gemini e Mercado Pago simulados, só para os testes e2e: autorização, troca do código (confere o PKCE) e chaves públicas.
// Quem "está logado no Google" vem do cookie `google_simulado` (JSON em base64url: { sub, email, name, verificado });
// o cookie `google_simulado_cancelar` simula quem desiste na tela do Google. O app só fala com este servidor
// quando o client id começa com "simulado-" e GOOGLE_SIMULADO_URL é localhost (ver src/lib/google/cliente.ts).
import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

const PORTA = Number(process.env.GOOGLE_SIMULADO_PORTA ?? 4010);
const { publicKey, privateKey } = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(publicKey)), kid: "simulado-1", alg: "RS256", use: "sig" };
const codigos = new Map();

const cookies = (req) => Object.fromEntries((req.headers.cookie ?? "").split(/;\s*/).filter(Boolean).map((c) => [c.slice(0, c.indexOf("=")), c.slice(c.indexOf("=") + 1)]));
const responder = (res, status, corpo, tipo = "application/json") => (res.writeHead(status, { "content-type": tipo }), res.end(typeof corpo === "string" ? corpo : JSON.stringify(corpo)));

function autorizar(req, res, url) {
  const q = url.searchParams, c = cookies(req);
  const volta = new URL(q.get("redirect_uri") ?? "");
  volta.searchParams.set("state", q.get("state") ?? "");
  if (c.google_simulado_cancelar) volta.searchParams.set("error", "access_denied");
  else if (!c.google_simulado) return responder(res, 400, "Sem perfil simulado", "text/plain");
  else {
    const codigo = randomBytes(16).toString("hex");
    codigos.set(codigo, { perfil: JSON.parse(Buffer.from(c.google_simulado, "base64url").toString()), desafio: q.get("code_challenge"), nonce: q.get("nonce"), clientId: q.get("client_id"), redirectUri: q.get("redirect_uri") });
    volta.searchParams.set("code", codigo);
  }
  res.writeHead(302, { location: volta.toString() }).end();
}

async function trocar(req, res) {
  let corpo = "";
  for await (const parte of req) corpo += parte;
  const p = new URLSearchParams(corpo);
  const guardado = codigos.get(p.get("code") ?? "");
  codigos.delete(p.get("code") ?? ""); // o código vale uma vez só
  const verificador = createHash("sha256").update(p.get("code_verifier") ?? "").digest("base64url");
  if (!guardado || guardado.desafio !== verificador || guardado.clientId !== p.get("client_id") || guardado.redirectUri !== p.get("redirect_uri")) return responder(res, 400, { error: "invalid_grant" });
  const { sub, email, name, verificado = true } = guardado.perfil;
  const idToken = await new SignJWT({ email, email_verified: verificado, name, nonce: guardado.nonce })
    .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
    .setIssuer("https://accounts.google.com").setAudience(guardado.clientId).setSubject(sub)
    .setIssuedAt().setExpirationTime("10m").sign(privateKey);
  responder(res, 200, { id_token: idToken, access_token: "simulado", token_type: "Bearer" });
}

// Gemini simulado: responde a uma pergunta como o modelo faria. "bolo" foge do assunto; o resto volta com um texto fixo.
async function gemini(req, res) {
  let corpo = "";
  for await (const parte of req) corpo += parte;
  const pedido = JSON.parse(corpo);
  const pergunta = pedido.contents?.[0]?.parts?.[0]?.text ?? "";
  const texto = /bolo/i.test(pergunta) ? "[FORA_DO_ASSUNTO]" : "Resposta simulada da Liz: toquem em Presentes e criem o primeiro.";
  responder(res, 200, { candidates: [{ content: { parts: [{ text: texto }] } }], usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 40 } });
}

// Mercado Pago simulado (marketplace): autorização do casal, troca do código, pagamento na conta dele e consulta.
// Guarda o último pagamento criado (GET /mp/_ultimo) e deixa o teste aprová-lo (POST /mp/_aprovar/<id>).
const pagamentosMp = new Map();
let ultimoPagamentoMp = null;

function autorizarMp(res, url) {
  const volta = new URL(url.searchParams.get("redirect_uri") ?? "");
  volta.searchParams.set("code", "codigo-simulado-1234");
  volta.searchParams.set("state", url.searchParams.get("state") ?? "");
  res.writeHead(302, { location: volta.toString() }).end();
}

async function lerJson(req) {
  let corpo = "";
  for await (const parte of req) corpo += parte;
  return corpo ? JSON.parse(corpo) : {};
}

async function tokenMp(req, res) {
  const corpo = await lerJson(req);
  if (corpo.grant_type !== "authorization_code" && corpo.grant_type !== "refresh_token") return responder(res, 400, { error: "invalid_grant" });
  responder(res, 200, { access_token: `APP_USR-casal-${corpo.grant_type}`, refresh_token: "TG-simulado", public_key: "APP_USR-chave-publica-do-casal", user_id: 4242, expires_in: 15552000, scope: "offline_access read write" });
}

async function criarPagamentoMp(req, res) {
  if (!(req.headers.authorization ?? "").startsWith("Bearer APP_USR-casal-")) return responder(res, 401, { message: "invalid token" });
  const corpo = await lerJson(req);
  const id = 9_000_000 + pagamentosMp.size + 1;
  const pagamento = { id, status: "pending", transaction_amount: corpo.transaction_amount, external_reference: corpo.external_reference, money_release_date: new Date(Date.now() + 14 * 86400_000).toISOString(), point_of_interaction: { transaction_data: { qr_code: "00020126SIMULADO" } }, corpo };
  pagamentosMp.set(String(id), pagamento);
  ultimoPagamentoMp = pagamento;
  responder(res, 201, pagamento);
}

function rotasDoMp(req, res, url) {
  if (url.pathname === "/mp/authorization") return autorizarMp(res, url);
  if (url.pathname === "/oauth/token" && req.method === "POST") return tokenMp(req, res).catch(() => responder(res, 500, { error: "erro" }));
  if (url.pathname === "/v1/payments" && req.method === "POST") return criarPagamentoMp(req, res).catch(() => responder(res, 500, { error: "erro" }));
  if (url.pathname === "/mp/_ultimo") return responder(res, 200, ultimoPagamentoMp ?? {});
  const aprovar = url.pathname.match(/^\/mp\/_aprovar\/(\d+)$/);
  if (aprovar && req.method === "POST") return responder(res, 200, Object.assign(pagamentosMp.get(aprovar[1]) ?? {}, { status: "approved" }));
  const buscar = url.pathname.match(/^\/v1\/payments\/(\d+)$/);
  if (buscar) return pagamentosMp.has(buscar[1]) ? responder(res, 200, pagamentosMp.get(buscar[1])) : responder(res, 404, { message: "not found" });
  return false;
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORTA}`);
  if (rotasDoMp(req, res, url) !== false) return;
  if (url.pathname === "/auth") return autorizar(req, res, url);
  if (url.pathname === "/token" && req.method === "POST") return trocar(req, res).catch(() => responder(res, 500, { error: "erro" }));
  if (url.pathname.startsWith("/v1beta/models/") && req.method === "POST") return gemini(req, res).catch(() => responder(res, 500, { error: "erro" }));
  if (url.pathname === "/certs") return responder(res, 200, { keys: [jwk] });
  responder(res, 200, "ok", "text/plain"); // verificação de saúde do Playwright
}).listen(PORTA, () => console.log(`Google simulado em http://localhost:${PORTA}`));
