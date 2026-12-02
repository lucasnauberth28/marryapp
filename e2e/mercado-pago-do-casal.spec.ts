import { criarCasalPronto, expect, noBanco, novoContexto, test } from "./helpers";

// O casal liga a conta dele no Mercado Pago (OAuth, simulado em scripts/google-simulado.mjs): o presente do convidado
// é cobrado NA CONTA DO CASAL, com a taxa do Aceito em application_fee, e não entra no saldo a repassar.

const MP = "http://localhost:4010";
// Nome único por execução: o banco local guarda as transações dos testes anteriores
const CONVIDADO = `Convidado Conta Casal ${Date.now()}`;

test("o casal conecta o Mercado Pago e o Pix do presente sai na conta dele, com a taxa do Aceito separada", async ({ page, browser, request }) => {
  const { sitePath } = await criarCasalPronto(page, "mp-casal");

  // Conectar: vai ao Mercado Pago simulado, volta autorizado e a tela mostra a conta conectada
  await page.goto("/configuracoes/recebimento");
  await page.getByRole("button", { name: "Agora não" }).click({ timeout: 5000 }).catch(() => {});
  await expect(page.getByText("Conectar a conta do Mercado Pago")).toBeVisible();
  // Antes de conectar: o aviso mostra o que muda (teste grátis: o Aceito abate a tarifa do Mercado Pago e o casal recebe o mesmo)
  await page.getByRole("button", { name: "Conectar minha conta" }).click();
  const aviso = page.getByRole("dialog", { name: "Antes de conectar a conta" });
  await expect(aviso.getByRole("region", { name: "Chave Pix" })).toContainText("R$ 96,01");
  await expect(aviso.getByRole("region", { name: "Conta do Mercado Pago" })).toContainText("R$ 96,01");
  await expect(aviso.getByRole("status")).toContainText("mesmo valor");
  await aviso.getByRole("link", { name: "Continuar para o Mercado Pago" }).click();
  await page.waitForURL(/mp=ok/);
  await expect(page.getByText("Conta conectada", { exact: false }).first()).toBeVisible();

  // Um presente de R$ 100,00 e um convidado gerando o Pix
  await page.goto("/presentes-admin");
  await page.getByRole("button", { name: /Novo presente/ }).click();
  await page.getByLabel("Nome do presente").fill("Presente Conta do Casal");
  await page.getByLabel("Valor em reais").fill("100");
  await page.getByRole("button", { name: "Adicionar presente" }).click();
  await expect(page.getByText("Presente Conta do Casal")).toBeVisible();

  const convidado = await novoContexto(browser);
  const pagina = await convidado.newPage();
  await pagina.goto(`${sitePath}/presentes`);
  await pagina.getByRole("link", { name: "Presentear: Presente Conta do Casal" }).click();
  await pagina.waitForURL(/\/checkout\//);
  await pagina.getByLabel("Seu nome completo").fill(CONVIDADO);
  await pagina.getByLabel("Seu WhatsApp com DDD").fill("11999997777");
  await pagina.getByRole("button", { name: /Continuar para o pagamento/ }).click();
  await pagina.getByRole("radio", { name: /^Pix/ }).click();
  await pagina.getByRole("button", { name: "Gerar Pix" }).click();
  await expect(pagina.getByRole("heading", { name: "Faça o Pix" })).toBeVisible();

  // O pagamento foi criado com o token do casal e a taxa do Aceito (teste grátis na conta conectada: 3,00% de R$ 100,00)
  // (a tela mostra o passo do Pix antes de o servidor terminar de gerar: espera o pagamento aparecer)
  await expect.poll(async () => (await (await request.get(`${MP}/mp/_ultimo`)).json()).corpo?.external_reference ?? null, { timeout: 15_000 }).not.toBeNull();
  const ultimo = await (await request.get(`${MP}/mp/_ultimo`)).json();
  expect(ultimo.corpo.application_fee).toBeCloseTo(3.0, 2); // 3,99% menos os 0,99% que o Mercado Pago já cobra do casal
  expect(ultimo.corpo.transaction_amount).toBe(100);
  expect(ultimo.corpo.payment_method_id).toBe("pix");

  const [linha] = await noBanco((db) => db.query(`SELECT settlement, fee, "netAmount", amount, status FROM transactions WHERE "guestName" = $1`, [CONVIDADO]).then((r) => r.rows));
  expect(linha).toMatchObject({ settlement: "CONNECTED", fee: 300, netAmount: 9700, amount: 10000, status: "PENDING" });

  // O Mercado Pago aprova: a tela do convidado confere e o presente fica pago, com a data de liberação do dinheiro
  await request.post(`${MP}/mp/_aprovar/${ultimo.id}`);
  await expect.poll(async () => (await noBanco((db) => db.query(`SELECT status, "releaseAt" FROM transactions WHERE "guestName" = $1`, [CONVIDADO]).then((r) => r.rows[0]))).status, { timeout: 45_000 }).toBe("APPROVED");
  const aprovada = await noBanco((db) => db.query(`SELECT "releaseAt" FROM transactions WHERE "guestName" = $1`, [CONVIDADO]).then((r) => r.rows[0]));
  expect(aprovada.releaseAt).not.toBeNull();
  await convidado.close();

  // Nada a repassar: o dinheiro já caiu na conta do casal
  await page.goto("/presentes-admin");
  await expect(page.getByText("Presente Conta do Casal").first()).toBeVisible();
  await page.goto("/configuracoes/recebimento");
  await page.getByRole("button", { name: "Desconectar" }).click();
  await expect(page.getByRole("button", { name: "Conectar minha conta" })).toBeVisible();

  // O comparativo explica o que cada jeito desconta, e o cartão deixa o mesmo valor nos dois
  await page.getByRole("button", { name: "Ver quanto vocês recebem" }).click();
  const modal = page.getByRole("dialog", { name: "O que fica para vocês em cada presente" });
  await expect(modal.getByRole("region", { name: "Conta do Mercado Pago" })).toContainText("Descontada da conta de vocês");
  await modal.getByRole("button", { name: "Cartão" }).click();
  await expect(modal.getByRole("region", { name: "Chave Pix" })).toContainText("R$ 100,00");
  await expect(modal.getByRole("region", { name: "Conta do Mercado Pago" })).toContainText("Paga por quem presenteia");
});

test("a volta do Mercado Pago com state de outro casal é recusada", async ({ page }) => {
  await criarCasalPronto(page, "mp-state");
  await page.goto("/api/mercadopago/retorno?code=codigo-simulado-1234&state=00000000-0000-4000-8000-000000000000.00000000-0000-4000-8000-000000000000.9999999999999.assinatura");
  await expect(page).toHaveURL(/mp=negado/);
});
