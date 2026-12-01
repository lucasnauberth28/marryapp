import { criarCasalPronto, expect, test } from "./helpers";

// Começar sem página em branco: checklist de tarefas pronto (com prazo pela data) e lista pronta de presentes.

test("o casal começa pelo checklist pronto e pela lista pronta de presentes", async ({ page }) => {
  await criarCasalPronto(page, "listas-prontas");

  await page.goto("/pendencias");
  await page.getByRole("button", { name: "Agora não" }).click({ timeout: 5000 }).catch(() => {});
  await page.getByRole("button", { name: "Usar o checklist pronto" }).click();
  await expect(page.getByText("Definir o orçamento total")).toBeVisible();
  await expect(page.getByText(/0 de 22 concluídas/)).toBeVisible();

  await page.goto("/presentes-admin");
  await page.getByRole("button", { name: "Usar a lista pronta" }).click();
  await expect(page.getByText("Presentes no site · 12")).toBeVisible();
  await expect(page.getByText("Cota da lua de mel")).toBeVisible();
  // A lista já vem com foto (as que existem); o resto cai no quadrado "Sem foto"
  await expect(page.locator('img[src="/presentes/jogo-de-panelas.webp"]')).toBeVisible();
  // Sem repetir: a vitrine já não oferece a lista
  await expect(page.getByRole("button", { name: "Usar a lista pronta" })).toHaveCount(0);
});

test("o Resumo tem uma voz só: os primeiros passos ocupam o lugar de O que fazer agora", async ({ page }) => {
  await criarCasalPronto(page, "resumo-voz");
  await page.goto("/convidados");
  await page.getByRole("button", { name: "Adicionar convidado" }).click();
  await page.getByLabel("Nome no convite").fill("Marina Voz E2E");
  await page.getByLabel("WhatsApp").fill("(21) 97777-6655");
  await page.getByRole("button", { name: "Salvar convidado" }).click();
  await expect(page.locator("tbody").getByText("Marina Voz E2E")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByTestId("primeiros-passos")).toBeVisible();
  await expect(page.getByRole("heading", { name: "O que fazer agora" })).toHaveCount(0);
  await page.getByTestId("primeiros-passos").getByRole("button", { name: "Dispensar" }).click();
  await expect(page.getByTestId("primeiros-passos")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "O que fazer agora" })).toBeVisible();
});
