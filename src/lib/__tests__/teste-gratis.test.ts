import { test } from "node:test";
import assert from "node:assert/strict";

import { caminhoFicaAbertoComTesteEncerrado, fimDoTesteDoFornecedor, situacaoDoTeste, textoDosDiasDoTeste } from "../pagamento/teste-gratis.ts";

const AGORA = new Date("2027-01-10T12:00:00Z");
const em = (dias: number) => new Date(AGORA.getTime() + dias * 86_400_000);

test("plano pago ou isento nunca é bloqueado, mesmo com o teste vencido", () => {
  assert.equal(situacaoDoTeste({ trialEndsAt: em(-30), temPlanoPago: true, agora: AGORA }).estado, "pago");
  assert.equal(situacaoDoTeste({ trialEndsAt: em(-30), temPlanoPago: false, agora: AGORA, isento: true }).estado, "pago");
  assert.equal(situacaoDoTeste({ trialEndsAt: null, temPlanoPago: false, agora: AGORA }).estado, "pago");
});

test("em teste conta os dias que faltam, arredondando para cima; no fim ele encerra", () => {
  assert.deepEqual(situacaoDoTeste({ trialEndsAt: em(14), temPlanoPago: false, agora: AGORA }), { estado: "em-teste", diasRestantes: 14, fim: em(14) });
  const meio = situacaoDoTeste({ trialEndsAt: new Date(AGORA.getTime() + 3_600_000), temPlanoPago: false, agora: AGORA });
  assert.equal(meio.estado === "em-teste" && meio.diasRestantes, 1);
  assert.equal(situacaoDoTeste({ trialEndsAt: AGORA, temPlanoPago: false, agora: AGORA }).estado, "encerrado");
  assert.equal(situacaoDoTeste({ trialEndsAt: em(-1), temPlanoPago: false, agora: AGORA }).estado, "encerrado");
});

test("com o teste encerrado só Plano e Conta ficam abertos", () => {
  for (const p of ["/plano", "/plano/upgrade", "/conta", "/conta/seguranca"]) assert.equal(caminhoFicaAbertoComTesteEncerrado(p), true, p);
  for (const p of ["/dashboard", "/convidados", "/planos", "/plano-b", "/presentes-admin"]) assert.equal(caminhoFicaAbertoComTesteEncerrado(p), false, p);
});

test("textos e fim do teste do fornecedor", () => {
  assert.equal(textoDosDiasDoTeste(1), "último dia");
  assert.equal(textoDosDiasDoTeste(9), "9 dias");
  assert.equal(fimDoTesteDoFornecedor(AGORA).getTime() - AGORA.getTime(), 30 * 86_400_000);
});
