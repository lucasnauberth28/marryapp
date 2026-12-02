import { criarCasalPronto, expect, noBanco, test } from "./helpers";

// Todo plano é pago, mas o casal testa 14 dias sem cartão. Acabou o teste e não há plano: o painel só abre Plano e Conta.
// Quem escolhe um plano enquanto há vaga paga o preço de fundador, aplicado sozinho no checkout.

const expirarTeste = (email: string) =>
  noBanco((db) => db.query(`UPDATE weddings SET "trialEndsAt" = now() - interval '1 day' WHERE id = (SELECT "weddingId" FROM users WHERE username = $1)`, [email]));

test("casal novo está em teste de 14 dias, com tudo liberado", async ({ page }) => {
  await criarCasalPronto(page, "teste-14");
  await page.goto("/plano");
  await expect(page.getByText(/Teste grátis: 14 dias/)).toBeVisible();
  await page.goto("/convidados");
  await expect(page.getByRole("heading", { name: "Lista de convidados" })).toBeVisible();
});

test("teste encerrado e sem plano: o painel leva ao Plano, mas a conta e o site seguem abertos", async ({ page, browser }) => {
  const { email, sitePath } = await criarCasalPronto(page, "teste-fim");
  await expirarTeste(email);

  await page.goto("/convidados");
  await expect(page).toHaveURL(/\/plano/);
  await expect(page.getByText("O teste grátis acabou.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/plano/);
  await page.goto("/conta");
  await expect(page).toHaveURL(/\/conta/);

  // O site do casal continua no ar para os convidados
  const convidado = await browser.newContext();
  const publica = await convidado.newPage();
  const resposta = await publica.goto(sitePath);
  expect(resposta?.status()).toBe(200);
  await convidado.close();
});

test("o checkout aplica o preço de fundador sozinho, sem código", async ({ page }) => {
  await criarCasalPronto(page, "fundador");
  await page.goto("/plano");
  await expect(page.getByRole("note").filter({ hasText: "Preço de fundador até 15/03/2027" })).toBeVisible();
  await page.getByRole("radio", { name: /Classic/ }).first().check({ force: true });
  const resumo = page.getByRole("status").filter({ hasText: "Preço de fundador aplicado" });
  await expect(resumo).toContainText("R$ 179,00");
  await expect(resumo).toContainText("R$ 149,00");
});
