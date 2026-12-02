import { test } from "node:test";
import assert from "node:assert/strict";

import { CONFIGURACAO_DOS_PLANOS } from "../pagamento/plans.ts";
import { descontoDeFundador, estadoDosFundadores, FIM_DO_PRECO_DE_FUNDADOR, precoDeFundadorParaExibir, recebePrecoDeFundador, renovacaoAindaComPrecoDeFundador, VAGAS_DE_FUNDADORES } from "../pagamento/fundadores.ts";

const ANTES = new Date("2027-01-10T12:00:00Z");
const DEPOIS = new Date("2027-03-17T12:00:00Z");

test("o prazo termina em 15/03/2027 às 23h59 de Brasília", () => {
  assert.equal(estadoDosFundadores(0, new Date("2027-03-15T22:00:00-03:00")).aberto, true);
  assert.equal(estadoDosFundadores(0, new Date("2027-03-16T00:00:01-03:00")).aberto, false);
  assert.equal(FIM_DO_PRECO_DE_FUNDADOR.toISOString(), "2027-03-16T02:59:59.999Z");
});

test("as 30 vagas: a última ainda vale, a 31ª não", () => {
  assert.equal(estadoDosFundadores(29, ANTES).aberto, true);
  assert.equal(estadoDosFundadores(29, ANTES).vagasRestantes, 1);
  assert.equal(estadoDosFundadores(VAGAS_DE_FUNDADORES, ANTES).aberto, false);
  assert.equal(estadoDosFundadores(99, ANTES).vagasRestantes, 0);
  assert.equal(estadoDosFundadores(-3, ANTES).vagasRestantes, VAGAS_DE_FUNDADORES);
});

test("a tabela é de verdade acima do preço de fundador, e o desconto fica entre 15% e 20%", () => {
  for (const id of ["classic", "vip", "pro", "master"] as const) {
    const tabela = CONFIGURACAO_DOS_PLANOS[id].price;
    const fundador = precoDeFundadorParaExibir(id, tabela);
    assert.ok(fundador < tabela, id);
    const percentual = ((tabela - fundador) / tabela) * 100;
    assert.ok(percentual >= 15 && percentual <= 20, `${id}: ${percentual.toFixed(1)}%`);
    assert.equal(descontoDeFundador(id, tabela), tabela - fundador);
  }
});

test("plano sem preço de fundador, ou com tabela editada para baixo, não ganha desconto", () => {
  assert.equal(descontoDeFundador("basic", 0), 0);
  assert.equal(descontoDeFundador("classic", 14000), 0);
  assert.equal(descontoDeFundador("nao-existe", 99999), 0);
});

test("o fornecedor renova com preço de fundador por 12 meses; depois volta à tabela", () => {
  const primeiro = new Date("2027-02-01T12:00:00Z");
  assert.equal(renovacaoAindaComPrecoDeFundador(primeiro, new Date("2028-01-31T12:00:00Z")), true);
  assert.equal(renovacaoAindaComPrecoDeFundador(primeiro, new Date("2028-02-02T12:00:00Z")), false);
  assert.equal(renovacaoAindaComPrecoDeFundador(null, ANTES), false);
});

test("quem já é fundador renova mesmo sem vaga nem prazo; quem não é depende de vaga e prazo", () => {
  const tabela = CONFIGURACAO_DOS_PLANOS.pro.price;
  const fechado = estadoDosFundadores(VAGAS_DE_FUNDADORES, DEPOIS);
  const aberto = estadoDosFundadores(3, ANTES);
  const base = { planId: "pro", precoDeTabela: tabela };
  assert.equal(recebePrecoDeFundador({ ...base, estado: fechado, primeiroPagamentoDeFundador: new Date("2027-03-01T12:00:00Z"), agora: new Date("2027-06-01T12:00:00Z") }), true);
  assert.equal(recebePrecoDeFundador({ ...base, estado: fechado, primeiroPagamentoDeFundador: null, agora: DEPOIS }), false);
  assert.equal(recebePrecoDeFundador({ ...base, estado: aberto, primeiroPagamentoDeFundador: null, agora: ANTES }), true);
  assert.equal(recebePrecoDeFundador({ planId: "basic", precoDeTabela: 0, estado: aberto, primeiroPagamentoDeFundador: null, agora: ANTES }), false);
});
