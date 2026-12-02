import { test } from "node:test";
import assert from "node:assert/strict";

import { simularDescontosDoPresente, tarifaDoCartaoSobre } from "../pagamento/descontos-do-presente.ts";

const R100 = 10_000;

test("teste grátis, Pix: 3,99% do Aceito; na conta do Mercado Pago soma a tarifa do Pix (0,99%)", () => {
  const chave = simularDescontosDoPresente({ presenteCents: R100, plano: "basic", forma: "PIX", jeito: "CHAVE_PIX" });
  assert.equal(chave.taxaDoAceitoCents, 399);
  assert.equal(chave.tarifaDoMercadoPagoCents, 0);
  assert.equal(chave.casalRecebeCents, 9601);
  const conta = simularDescontosDoPresente({ presenteCents: R100, plano: "basic", forma: "PIX", jeito: "CONTA_MERCADO_PAGO" });
  assert.equal(conta.tarifaDoMercadoPagoCents, 99);
  assert.equal(conta.casalRecebeCents, 9502);
});

test("Classic e VIP, Pix dentro do limite: o Aceito não cobra; na conta do Mercado Pago só a tarifa dele", () => {
  for (const plano of ["classic", "vip"] as const) {
    assert.equal(simularDescontosDoPresente({ presenteCents: R100, plano, forma: "PIX", jeito: "CHAVE_PIX" }).casalRecebeCents, R100);
    const conta = simularDescontosDoPresente({ presenteCents: R100, plano, forma: "PIX", jeito: "CONTA_MERCADO_PAGO" });
    assert.equal(conta.taxaDoAceitoCents, 0);
    assert.equal(conta.casalRecebeCents, 9901);
  }
});

test("acima do limite de R$ 10 mil no Pix, a taxa de 0,99% passa a valer só sobre o que excede", () => {
  const r = simularDescontosDoPresente({ presenteCents: R100, plano: "classic", forma: "PIX", jeito: "CHAVE_PIX", pixJaRecebidoCents: 1_000_000 });
  assert.equal(r.taxaDoAceitoCents, 99);
});

test("cartão: quem presenteia paga a tarifa e o casal recebe o valor do presente nos dois jeitos", () => {
  for (const jeito of ["CHAVE_PIX", "CONTA_MERCADO_PAGO"] as const) {
    const r = simularDescontosDoPresente({ presenteCents: R100, plano: "classic", forma: "CREDIT_CARD", jeito });
    assert.equal(r.casalRecebeCents, R100);
    assert.equal(r.taxaDoAceitoCents, 0);
    assert.equal(r.convidadoPagaCents, R100 + r.tarifaDoCartaoCents);
    assert.ok(r.tarifaDoCartaoCents > 0);
  }
  assert.equal(tarifaDoCartaoSobre(R100, 4.99), Math.round(R100 / 0.9501) - R100);
});

test("valor inválido não quebra a conta", () => {
  const r = simularDescontosDoPresente({ presenteCents: -5, plano: "basic", forma: "PIX", jeito: "CHAVE_PIX" });
  assert.equal(r.casalRecebeCents, 0);
  assert.equal(simularDescontosDoPresente({ presenteCents: Number.NaN, plano: "basic", forma: "PIX", jeito: "CHAVE_PIX" }).presenteCents, 0);
});
