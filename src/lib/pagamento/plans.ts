/**
 * Catálogo de planos. Fonte única de preço: o servidor sempre recalcula o valor a partir daqui,
 * nunca confiando no valor enviado pelo navegador.
 */
import { ROTULO_DA_TAXA_ACIMA_DO_TETO, ROTULO_DA_TAXA_DO_PRESENTE, ROTULO_DO_TETO_DO_PIX_SEM_TAXA, ROTULO_DO_TETO_DO_PIX_SEM_TAXA_DO_VIP } from "./gift-fee.ts";
import { calcularPrecoDoPlanoPersonalizado, pisosDosPlanosProntos } from "./pricing-modules.ts";

export const CONFIGURACAO_DOS_PLANOS = {
  // Casais
  basic: {
    type: "COUPLE" as const,
    // Não é um plano: é o teste grátis de 14 dias, sem cartão. Todo plano de verdade é pago.
    name: "Teste grátis",
    price: 0,
    period: "14 dias grátis",
    badge: "Sem cartão",
    features: [
      "14 dias para usar o Aceito sem pagar e sem cartão",
      "Site, convidados, confirmações, mesas e convite digital",
      "Presentes em dinheiro por Pix e cartão",
      `Taxa de ${ROTULO_DA_TAXA_DO_PRESENTE} por presente recebido por Pix durante o teste`,
      "Depois, escolha o Classic ou o VIP para continuar",
    ],
  },
  classic: {
    type: "COUPLE" as const,
    name: "Plano Classic",
    price: 17900, // R$ 179,00 (tabela; o fundador paga R$ 149,00, ver fundadores.ts)
    period: "Pagamento único",
    badge: "Convite e entrada",
    // Só entra aqui o que o plano diferencia de fato: WhatsApp pelo painel e código QR são travados em wedding-plan-modules.
    features: [
      `Sem taxa do Aceito nos presentes por Pix até ${ROTULO_DO_TETO_DO_PIX_SEM_TAXA} (acima disso, ${ROTULO_DA_TAXA_ACIMA_DO_TETO})`,
      "Convite digital animado, com o nome de cada convidado",
      "Registro de entrada dos convidados com código QR",
    ],
  },
  vip: {
    type: "COUPLE" as const,
    name: "Plano VIP",
    price: 35900, // R$ 359,00 (tabela; o fundador paga R$ 299,00)
    period: "Pagamento único",
    badge: "Endereço próprio",
    features: [
      "Todos os recursos do Classic",
      `Sem taxa do Aceito nos presentes por Pix até ${ROTULO_DO_TETO_DO_PIX_SEM_TAXA_DO_VIP} (acima disso, ${ROTULO_DA_TAXA_ACIMA_DO_TETO})`,
      "Endereço personalizado (.com.br): primeiro ano incluído, renovações por conta de vocês",
      "Atendimento prioritário pelo WhatsApp",
    ],
  },
  // Fornecedores
  start: {
    type: "VENDOR" as const,
    // Não é um plano: é o teste grátis de 30 dias, que começa quando a curadoria aprova o perfil.
    name: "Teste grátis",
    price: 0,
    period: "30 dias grátis",
    badge: "Sem cartão",
    features: [
      "30 dias com tudo do Pro, a partir da aprovação do perfil",
      "Perfil na vitrine de fornecedores, após curadoria",
      "Depois, escolha o Pro ou o Master para continuar recebendo pedidos",
    ],
  },
  pro: {
    type: "VENDOR" as const,
    name: "Fornecedor Pro",
    price: 11900, // R$ 119,00 (tabela; o fundador paga R$ 99,00)
    period: "/ mês",
    badge: "Para crescer",
    features: [
      "Selo de fornecedor verificado pela curadoria",
      "Múltiplas regiões e cidades de atendimento",
      "Pedidos de orçamento ilimitados",
      "Agendamento de reuniões online e presenciais",
      "Botão de WhatsApp direto com o casal",
    ],
  },
  master: {
    type: "VENDOR" as const,
    name: "Fornecedor Master",
    price: 29900, // R$ 299,00 (tabela; o fundador paga R$ 249,00)
    period: "/ mês",
    badge: "Alta performance",
    features: [
      "Topo das buscas na sua categoria e região",
      "Faixa de destaque na vitrine de fornecedores",
      "Painel com visitas ao perfil e propostas",
      "Envio de propostas ao casal pelo painel",
    ],
  },
};

export type ChaveDoPlano = keyof typeof CONFIGURACAO_DOS_PLANOS;

export function ehChaveDePlano(value: string): value is ChaveDoPlano {
  return Object.prototype.hasOwnProperty.call(CONFIGURACAO_DOS_PLANOS, value);
}

/**
 * Resolve tipo e preço (em centavos) de um plano pelos valores DO CÓDIGO. Planos personalizados são sempre de casal.
 * No servidor, quem cobra usa o catálogo mesclado com os preços da administração (lib/catalog.ts: resolvePlanIn).
 */
export function resolverPlano(planId: string, modules?: string[]): { type: "COUPLE" | "VENDOR"; name: string; price: number } | null {
  if (planId === "custom") {
    const pisos = pisosDosPlanosProntos({ classic: CONFIGURACAO_DOS_PLANOS.classic.price, vip: CONFIGURACAO_DOS_PLANOS.vip.price });
    const calc = calcularPrecoDoPlanoPersonalizado(modules ?? [], undefined, pisos);
    if (calc.selectedModules.length === 0) return null;
    return { type: "COUPLE", name: "Plano Adaptado", price: calc.total };
  }
  if (!ehChaveDePlano(planId)) return null;
  const plan = CONFIGURACAO_DOS_PLANOS[planId];
  return { type: plan.type, name: plan.name, price: plan.price };
}
