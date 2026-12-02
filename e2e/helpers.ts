import { test as base, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import { Client } from "pg";

export { expect };

export const SENHA = "senha-de-teste-123";

/**
 * O servidor limita cadastro, login e checkout por IP (x-forwarded-for). Como todos os testes saem do
 * mesmo IP, cada contexto ganha um IP fictício próprio, para um teste não esgotar o limite do outro.
 */
function ipFicticio() {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

export async function novoContexto(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}): Promise<BrowserContext> {
  const context = await browser.newContext(options);
  await context.setExtraHTTPHeaders({ "x-forwarded-for": ipFicticio() });
  return context;
}

export const test = base.extend({
  // (`usar` e não `use`: o nome `use` dispara a regra de hooks do React no ESLint)
  context: async ({ context }, usar) => {
    await context.setExtraHTTPHeaders({ "x-forwarded-for": ipFicticio() });
    await usar(context);
  },
});

/** Roda uma consulta direto no banco do teste (semear o que a tela ainda não tem como criar). */
export async function noBanco<T>(consulta: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await consulta(db);
  } finally {
    await db.end();
  }
}

/** Marca o e-mail da conta como confirmado, como se a pessoa tivesse aberto o link. */
export const confirmarEmailNoBanco = (email: string) => noBanco((db) => db.query('UPDATE users SET "emailVerifiedAt" = now() WHERE username = $1', [email]));

/** E-mail único por execução, para os testes não dependerem uns dos outros. */
export function emailUnico(prefixo: string) {
  return `${prefixo}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@e2e.aceito.test`;
}

export async function entrar(page: Page, email: string, senha: string) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: /^Entrar/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/**
 * Cria uma conta de administração própria do teste (perfil com acesso total, e-mail único). Cada teste que entra na
 * administração ganha a sua: a conta de emergência "admin" é uma só, e "entrar como o casal" guarda uma sessão por
 * administrador, então testes em paralelo se atropelariam; além disso o login por conta é limitado (20 a cada 15 minutos).
 */
async function criarAdminDeTeste(): Promise<{ email: string; senha: string }> {
  const email = emailUnico("admin-e2e");
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const papel = await db.query<{ id: string }>(
      `INSERT INTO roles (id, name, "allowedPaths", "updatedAt") VALUES (gen_random_uuid(), 'Admin E2E', '["*"]'::jsonb, now())
       ON CONFLICT (name) DO UPDATE SET "updatedAt" = now() RETURNING id`,
    );
    await db.query(`INSERT INTO users (id, name, username, password, "roleId", "updatedAt") VALUES (gen_random_uuid(), 'Admin E2E', $1, $2, $3, now())`, [email, await bcrypt.hash(SENHA, 4), papel.rows[0].id]);
  } finally {
    await db.end();
  }
  return { email, senha: SENHA };
}

/** Entra na administração com uma conta de administração criada só para este teste (ou, sem DATABASE_URL, com a conta de emergência). */
export async function entrarComoAdmin(page: Page, senhaDeEmergencia: string) {
  if (!process.env.DATABASE_URL) return entrar(page, "admin", senhaDeEmergencia);
  const { email, senha } = await criarAdminDeTeste();
  await entrar(page, email, senha);
}

/** Cria a conta de um casal no plano Básico (gratuito) e termina no onboarding. */
export async function cadastrarCasal(page: Page, email: string) {
  await page.goto("/cadastro?tipo=casal");
  await page.getByRole("radio", { name: /Teste grátis/ }).click();
  await page.getByRole("button", { name: /Continuar com o Teste grátis/ }).click();
  await page.getByLabel("Seu nome", { exact: true }).fill("Ana Teste Silva");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("WhatsApp").fill("(11) 98765-4321");
  await page.getByLabel("Crie uma senha").fill(SENHA);
  await page.getByRole("button", { name: /^Criar conta/ }).click();
  // Plano gratuito: do cadastro direto para as boas-vindas, sem tela de "conta criada" no meio.
  await page.waitForURL(/\/boas-vindas/);
  await expect(page.getByRole("heading", { name: /Quem vai casar, e quando/ })).toBeVisible();
  // A data não é pedida no cadastro: ela vem uma vez só, aqui.
  await expect(page.getByLabel("Data do casamento")).toBeVisible();
}

/** Faz o onboarding ("Ana" e "Bia", sem data: ela é opcional) e devolve o caminho público do site, ex.: /casamento/ana-e-bia-x1. */
export async function concluirOnboarding(page: Page): Promise<string> {
  await page.getByLabel("Seu nome", { exact: true }).fill("Ana");
  await page.getByLabel("Nome de quem vai casar com você").fill("Bia");
  await page.getByRole("button", { name: "Criar o site de vocês" }).click();

  await expect(page.getByRole("heading", { name: "Tudo pronto" })).toBeVisible();
  const sitePath = await page.getByRole("link", { name: /\/casamento\// }).getAttribute("href");
  expect(sitePath).toMatch(/^\/casamento\/[a-z0-9-]+$/);
  return sitePath!;
}

/** Conta nova de casal, plano Básico, onboarding pronto. Devolve e-mail e caminho do site. */
export async function criarCasalPronto(page: Page, prefixo = "casal") {
  const email = emailUnico(prefixo);
  await cadastrarCasal(page, email);
  const sitePath = await concluirOnboarding(page);
  return { email, sitePath };
}

/** CNPJ com dígitos verificadores válidos, aleatório. */
export function cnpjValido() {
  const base = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10));
  const dv = (nums: number[]) => {
    const pesos = nums.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = nums.reduce((acc, n, i) => acc + n * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  return [...base, d1, d2].join("");
}

/** Conta nova de fornecedor no plano Start (gratuito). Termina logado, no painel do fornecedor. */
export async function cadastrarFornecedor(page: Page, email: string, nome: string, empresa: string) {
  await page.goto("/cadastro?tipo=fornecedor");
  await page.getByRole("radio", { name: /Teste grátis/ }).click();
  await page.getByRole("button", { name: /Continuar com o Teste grátis/ }).click();
  await page.getByLabel("Seu nome", { exact: true }).fill(nome);
  await page.getByLabel("Nome do negócio").fill(empresa);
  await page.getByLabel("Cidade onde atende").fill("Campinas");
  await page.getByLabel("CNPJ").fill(cnpjValido());
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("WhatsApp").fill("(11) 98765-4321");
  await page.getByLabel("Crie uma senha").fill(SENHA);
  await page.getByRole("button", { name: /^Criar conta/ }).click();
  await page.getByRole("link", { name: "Ir para o meu painel" }).click();
  await page.waitForURL(/\/fornecedor/);
}
