import { test } from "node:test";
import assert from "node:assert/strict";

import { LISTA_PRONTA_DE_PRESENTES, presentesParaCriar } from "../lista-pronta.ts";

test("a lista pronta tem valores inteiros em centavos, títulos únicos e textos sem travessão", () => {
  const titulos = LISTA_PRONTA_DE_PRESENTES.map((p) => p.title);
  assert.equal(new Set(titulos).size, titulos.length);
  for (const p of LISTA_PRONTA_DE_PRESENTES) {
    assert.ok(Number.isInteger(p.amountCents) && p.amountCents >= 1000 && p.amountCents <= 100000, p.title);
    assert.ok(!/[—–]/.test(p.title + p.description), p.title);
    assert.ok(p.title.length <= 100, p.title);
  }
});

test("não repete o que o casal já cadastrou", () => {
  assert.equal(presentesParaCriar([]).length, LISTA_PRONTA_DE_PRESENTES.length);
  assert.equal(presentesParaCriar(["COTA DA LUA DE MEL "]).length, LISTA_PRONTA_DE_PRESENTES.length - 1);
});
