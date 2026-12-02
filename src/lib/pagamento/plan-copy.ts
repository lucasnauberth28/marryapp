// Textos de apresentação dos planos de casal, em um lugar só: a home, /planos e o cadastro leem daqui.
// Preço, nome e lista de recursos continuam vindo do catálogo (lib/plans.ts + edições da administração).
import { ROTULO_DA_TAXA_ACIMA_DO_TETO, ROTULO_DA_TAXA_DO_PRESENTE, ROTULO_DO_TETO_DO_PIX_SEM_TAXA, ROTULO_DO_TETO_DO_PIX_SEM_TAXA_DO_VIP } from "./gift-fee.ts";
import type { ChaveDoPlano } from "./plans.ts";

/** "Plano Classic" -> "Classic"; "Fornecedor Pro" -> "Pro". O nome vem sempre do catálogo, para home, planos e cadastro dizerem o mesmo. */
export function rotuloDoPlano(name: string): string {
  return name.replace(/^(Plano|Fornecedor)\s+/, "");
}
export type ChaveDoPlanoDoCasal = "basic" | "classic" | "vip";

/** Resumo de uma linha e texto do botão de cada plano de casal. */
export const TEXTOS_DO_PLANO_DO_CASAL: Record<ChaveDoPlanoDoCasal, { summary: string; cta: (label: string) => string }> = {
  basic: { summary: "14 dias com o essencial para organizar o casamento, sem cartão.", cta: () => "Começar teste grátis" },
  classic: { summary: "Para enviar convites pelo painel e registrar a entrada dos convidados.", cta: (label) => `Escolher ${label}` },
  vip: { summary: "Para ter um endereço personalizado e atendimento prioritário.", cta: (label) => `Escolher ${label}` },
};

/** Preço na linha do plano: "14 dias grátis" no teste, "pagamento único" nos pagos. */
export function notaDoPrecoDoCasal(key: ChaveDoPlanoDoCasal): string {
  return key === "basic" ? "14 dias grátis" : "pagamento único";
}

/** Resumo curto de cada plano na escolha do cadastro (inclui fornecedor). */
export const RESUMO_DO_CADASTRO: Record<ChaveDoPlano, string> = {
  basic: TEXTOS_DO_PLANO_DO_CASAL.basic.summary,
  classic: TEXTOS_DO_PLANO_DO_CASAL.classic.summary,
  vip: TEXTOS_DO_PLANO_DO_CASAL.vip.summary,
  start: "30 dias com tudo do Pro, a partir da aprovação do perfil.",
  pro: "Pedidos de orçamento ilimitados e botão de WhatsApp com o casal.",
  master: "Destaque nas buscas e painel de resultados.",
};

/** Condições dos presentes, na ordem em que aparecem em /planos e na pergunta sobre presentes. */
export const CONDICOES_DO_PRESENTE = {
  fee: `Durante o teste grátis, e sem plano ativo, o Aceito cobra ${ROTULO_DA_TAXA_DO_PRESENTE} por presente recebido por Pix. No Classic, o Aceito não cobra taxa nos presentes por Pix até ${ROTULO_DO_TETO_DO_PIX_SEM_TAXA} somados; no VIP, até ${ROTULO_DO_TETO_DO_PIX_SEM_TAXA_DO_VIP}. Acima disso, ${ROTULO_DA_TAXA_ACIMA_DO_TETO}. No cartão, quem presenteia paga a tarifa do cartão e o Aceito não cobra a mais. Se o casal conectar a conta do Mercado Pago, a tarifa do Mercado Pago no Pix (cerca de ${ROTULO_DA_TAXA_ACIMA_DO_TETO}) é descontada da conta dele; na chave Pix, o Aceito paga essa tarifa.`,
  pix: "No Pix, quem presenteia paga o valor do presente, sem acréscimo.",
  card: "No cartão, quem presenteia vê o valor com a tarifa do cartão antes de pagar e pode parcelar em até 12 vezes.",
} as const;
