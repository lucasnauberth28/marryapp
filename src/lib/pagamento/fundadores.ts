// Preço de fundador: os primeiros assinantes pagam o preço de lançamento, e a tabela passa a valer para os demais.
// Puro (sem banco nem Next): roda no servidor, no navegador e nos testes. A contagem das vagas fica em fundadores-server.ts.
//
// Regras:
//  - Vale até 15/03/2027 (23h59 em Brasília) ou até acabarem as 30 vagas, o que vier primeiro.
//  - Aparece no checkout como um cupom automático (Subscription.couponCode = "FUNDADORES"), sem código para digitar.
//  - Plano mensal de fornecedor mantém o preço por 12 meses a partir do primeiro pagamento de fundador; depois volta à tabela.
//  - Plano de casal é um pagamento único: o preço de fundador vale na compra.

/** Código gravado na assinatura quando o preço de fundador foi aplicado. */
export const CODIGO_DE_FUNDADOR = "FUNDADORES";
export const VAGAS_DE_FUNDADORES = 30;
/** 15/03/2027 às 23:59:59 no horário de Brasília (UTC-3). */
export const FIM_DO_PRECO_DE_FUNDADOR = new Date("2027-03-16T02:59:59.999Z");
export const FIM_DO_PRECO_DE_FUNDADOR_EM_TEXTO = "15/03/2027";
export const MESES_DO_PRECO_DE_FUNDADOR = 12;

/** Preço de fundador de cada plano pago, em centavos. A tabela (preço cheio) fica em plans.ts. */
export const PRECOS_DE_FUNDADOR_EM_CENTAVOS: Readonly<Record<string, number>> = {
  classic: 14900,
  vip: 29900,
  pro: 9900,
  master: 24900,
};

/** O que as telas precisam saber, em dados simples (vai do servidor para o navegador). */
export interface EstadoDosFundadores {
  aberto: boolean;
  vagasRestantes: number;
  vagasTotais: number;
  /** Texto do fim, "15/03/2027". */
  fimEmTexto: string;
}

export function estadoDosFundadores(vagasUsadas: number, agora: Date): EstadoDosFundadores {
  const vagasRestantes = Math.max(0, VAGAS_DE_FUNDADORES - Math.max(0, Math.floor(vagasUsadas)));
  return { aberto: vagasRestantes > 0 && agora.getTime() <= FIM_DO_PRECO_DE_FUNDADOR.getTime(), vagasRestantes, vagasTotais: VAGAS_DE_FUNDADORES, fimEmTexto: FIM_DO_PRECO_DE_FUNDADOR_EM_TEXTO };
}

/** Centavos a menos na tabela para quem é fundador; 0 se o plano não tem preço de fundador ou a tabela já é igual ou menor. */
export function descontoDeFundador(planId: string, precoDeTabela: number): number {
  const fundador = PRECOS_DE_FUNDADOR_EM_CENTAVOS[planId];
  return fundador === undefined ? 0 : Math.max(0, precoDeTabela - fundador);
}

/** O primeiro pagamento de fundador foi há menos de 12 meses? Vale para as renovações do fornecedor. */
export function renovacaoAindaComPrecoDeFundador(primeiroPagamento: Date | null, agora: Date): boolean {
  if (!primeiroPagamento) return false;
  const limite = new Date(Date.UTC(primeiroPagamento.getUTCFullYear(), primeiroPagamento.getUTCMonth() + MESES_DO_PRECO_DE_FUNDADOR, primeiroPagamento.getUTCDate(), 23, 59, 59, 999));
  return agora.getTime() <= limite.getTime();
}

/**
 * Esta compra recebe o preço de fundador? Sim para quem renova dentro dos 12 meses (não ocupa vaga nova)
 * e para quem compra enquanto há vaga e o prazo não acabou.
 */
export function recebePrecoDeFundador(params: { planId: string; precoDeTabela: number; estado: EstadoDosFundadores; primeiroPagamentoDeFundador: Date | null; agora: Date }): boolean {
  if (descontoDeFundador(params.planId, params.precoDeTabela) === 0) return false;
  if (renovacaoAindaComPrecoDeFundador(params.primeiroPagamentoDeFundador, params.agora)) return true;
  return params.estado.aberto;
}

/** Preço com o desconto de fundador aplicado, para mostrar "de R$ 179 por R$ 149". */
export function precoDeFundadorParaExibir(planId: string, precoDeTabela: number): number {
  return precoDeTabela - descontoDeFundador(planId, precoDeTabela);
}

/** Para mostrar: o preço de fundador do plano enquanto as vagas e o prazo valem, ou null (mostra só a tabela). */
export function precoDeFundadorSeAberto(planId: string, precoDeTabela: number, estado: EstadoDosFundadores | undefined): number | null {
  if (!estado?.aberto || descontoDeFundador(planId, precoDeTabela) === 0) return null;
  return precoDeFundadorParaExibir(planId, precoDeTabela);
}
