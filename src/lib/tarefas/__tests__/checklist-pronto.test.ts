import { test } from "node:test";
import assert from "node:assert/strict";

import { CHECKLIST_PRONTO, prazoDaTarefa, tarefasParaCriar } from "../checklist-pronto.ts";

const HOJE = new Date("2026-12-01T12:00:00Z");

test("o prazo é a data do casamento menos os meses", () => {
  assert.equal(prazoDaTarefa(new Date("2027-12-04T00:00:00Z"), 6, HOJE)?.toISOString().slice(0, 10), "2027-06-04");
  assert.equal(prazoDaTarefa(new Date("2027-12-04T00:00:00Z"), 0, HOJE)?.toISOString().slice(0, 10), "2027-12-04");
});

test("prazo que já passou vira hoje, e sem data do casamento não há prazo", () => {
  assert.equal(prazoDaTarefa(new Date("2027-03-10T00:00:00Z"), 12, HOJE)?.toISOString().slice(0, 10), "2026-12-01");
  assert.equal(prazoDaTarefa(null, 6, HOJE), null);
});

test("não repete o que o casal já tem, sem diferenciar maiúsculas", () => {
  const todas = tarefasParaCriar([], null, HOJE);
  assert.equal(todas.length, CHECKLIST_PRONTO.length);
  const resto = tarefasParaCriar(["  definir o orçamento total "], null, HOJE);
  assert.equal(resto.length, CHECKLIST_PRONTO.length - 1);
});

test("textos sem travessão, títulos únicos e prazos em ordem do mais distante ao mais próximo", () => {
  const titulos = CHECKLIST_PRONTO.map((t) => t.title);
  assert.equal(new Set(titulos).size, titulos.length);
  for (const t of CHECKLIST_PRONTO) assert.ok(!/[—–]/.test(t.title + t.description), t.title);
  const meses = CHECKLIST_PRONTO.map((t) => t.mesesAntes);
  assert.deepEqual(meses, [...meses].sort((a, b) => b - a));
});
