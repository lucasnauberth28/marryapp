// Quanto fica para o casal de um presente, em cada jeito de receber. Puro: a tela, o aviso antes de conectar e os testes usam a mesma conta.
//
// Chave Pix: o dinheiro passa pelo Aceito, que paga a tarifa do Mercado Pago (dentro do que o plano cobre) e retém a própria taxa.
// Conta do Mercado Pago: o dinheiro cai direto na conta do casal; o Mercado Pago desconta a tarifa dele e o Aceito, a taxa do plano.
import { calcularValoresDoPresente, TAXA_DO_PIX_ACIMA_DO_TETO_EM_PONTOS_BASE, type FormaDaTaxaDoPresente, type PlanoDaTaxaDoPresente } from "./gift-fee.ts";

export type JeitoDeReceber = "CHAVE_PIX" | "CONTA_MERCADO_PAGO";

/** Tarifa do Pix no Mercado Pago: o mesmo 0,99% que o Aceito repassa acima do limite dos planos pagos. */
export const TARIFA_DO_PIX_DO_MERCADO_PAGO_EM_PONTOS_BASE = TAXA_DO_PIX_ACIMA_DO_TETO_EM_PONTOS_BASE;

export interface DescontosDoPresente {
  jeito: JeitoDeReceber;
  forma: FormaDaTaxaDoPresente;
  /** O valor do presente. */
  presenteCents: number;
  /** Tarifa do cartão que quem presenteia soma ao valor (0 no Pix). */
  tarifaDoCartaoCents: number;
  /** O que quem presenteia paga no total. */
  convidadoPagaCents: number;
  /** Taxa do Aceito, tirada do presente. */
  taxaDoAceitoCents: number;
  /** Tarifa do Mercado Pago descontada da conta DO CASAL (só no Pix, só na conta conectada). */
  tarifaDoMercadoPagoCents: number;
  /** O que o casal recebe. */
  casalRecebeCents: number;
  /** Quando o dinheiro chega ao casal. */
  prazo: string;
}

const emCentavos = (cents: number, pontosBase: number) => Math.round((cents * pontosBase) / 10_000);

/** Tarifa do cartão somada ao valor: (presente + fixo) / (1 - taxa), como o checkout cobra. */
export function tarifaDoCartaoSobre(presenteCents: number, percentual: number, fixoCents = 0): number {
  return Math.round((presenteCents + fixoCents) / (1 - percentual / 100)) - presenteCents;
}

/**
 * Taxa do Aceito num Pix. No teste grátis (3,99%) com a conta do Mercado Pago conectada, o Aceito abate a tarifa que o Mercado Pago
 * já cobra do casal (0,99%), e o total fica o mesmo da chave Pix. Nos planos pagos a taxa é zero até o teto, então não há o que abater.
 */
export function taxaDoAceitoNoPix(presenteCents: number, plano: PlanoDaTaxaDoPresente, jeito: JeitoDeReceber, pixJaRecebidoCents = 0): number {
  const taxa = calcularValoresDoPresente(presenteCents, plano, "PIX", pixJaRecebidoCents).feeCents;
  if (plano !== "basic" || jeito !== "CONTA_MERCADO_PAGO") return taxa;
  return Math.max(0, taxa - emCentavos(presenteCents, TARIFA_DO_PIX_DO_MERCADO_PAGO_EM_PONTOS_BASE));
}

export function simularDescontosDoPresente(params: {
  presenteCents: number;
  plano: PlanoDaTaxaDoPresente;
  forma: FormaDaTaxaDoPresente;
  jeito: JeitoDeReceber;
  /** Pix já recebidos antes deste (decide quanto do limite dos planos pagos já foi usado). */
  pixJaRecebidoCents?: number;
  /** Percentual da tarifa do cartão (MP_FEE_PERCENT), com padrão do servidor. */
  tarifaDoCartaoPercentual?: number;
}): DescontosDoPresente {
  const presente = Number.isFinite(params.presenteCents) ? Math.max(0, Math.round(params.presenteCents)) : 0;
  const { jeito, forma } = params;
  const pix = forma === "PIX";
  const tarifaDoCartao = pix ? 0 : tarifaDoCartaoSobre(presente, params.tarifaDoCartaoPercentual ?? 4.99);
  // Na conta do casal o Mercado Pago desconta a tarifa do Pix dela; na chave, o Aceito paga essa tarifa (já está dentro da taxa dele ou do limite do plano).
  const tarifaDoMp = pix && jeito === "CONTA_MERCADO_PAGO" ? emCentavos(presente, TARIFA_DO_PIX_DO_MERCADO_PAGO_EM_PONTOS_BASE) : 0;
  const taxaDoAceito = pix ? taxaDoAceitoNoPix(presente, params.plano, jeito, params.pixJaRecebidoCents ?? 0) : 0;
  return {
    jeito,
    forma,
    presenteCents: presente,
    tarifaDoCartaoCents: tarifaDoCartao,
    convidadoPagaCents: presente + tarifaDoCartao,
    taxaDoAceitoCents: taxaDoAceito,
    tarifaDoMercadoPagoCents: tarifaDoMp,
    casalRecebeCents: presente - taxaDoAceito - tarifaDoMp,
    prazo: jeito === "CONTA_MERCADO_PAGO" ? (pix ? "Na hora, na conta de vocês" : "Na data de liberação do Mercado Pago") : pix ? "1 dia útil depois do pagamento" : "1 dia útil depois de o Mercado Pago liberar",
  };
}
