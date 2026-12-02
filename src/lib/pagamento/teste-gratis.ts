// Teste grátis: todo plano é pago, mas o casal testa 14 dias e o fornecedor 30. Puro (sem banco nem Next), roda nos testes.

export const DIAS_DE_TESTE_DO_CASAL = 14;
export const DIAS_DE_TESTE_DO_FORNECEDOR = 30;

const DIA_EM_MS = 24 * 60 * 60 * 1000;

export type SituacaoDoTeste =
  | { estado: "pago" }
  | { estado: "em-teste"; diasRestantes: number; fim: Date }
  | { estado: "encerrado"; fim: Date | null };

/**
 * Plano pago vale sempre. Sem plano: em teste até a data de fim (o último dia conta inteiro) e encerrado depois.
 * Sem data de fim (conta antiga) ou isento (casamento principal, administração), nunca bloqueia.
 */
export function situacaoDoTeste(params: { trialEndsAt: Date | null; temPlanoPago: boolean; agora: Date; isento?: boolean }): SituacaoDoTeste {
  if (params.temPlanoPago || params.isento || !params.trialEndsAt) return { estado: "pago" };
  const restante = params.trialEndsAt.getTime() - params.agora.getTime();
  if (restante <= 0) return { estado: "encerrado", fim: params.trialEndsAt };
  return { estado: "em-teste", diasRestantes: Math.ceil(restante / DIA_EM_MS), fim: params.trialEndsAt };
}

/** Telas que continuam abertas com o teste encerrado: escolher o plano e cuidar da conta. */
export const CAMINHOS_ABERTOS_COM_TESTE_ENCERRADO = ["/plano", "/conta"] as const;

export function caminhoFicaAbertoComTesteEncerrado(path: string): boolean {
  return CAMINHOS_ABERTOS_COM_TESTE_ENCERRADO.some((p) => path === p || path.startsWith(`${p}/`));
}

export const MENSAGEM_DE_TESTE_ENCERRADO = "O teste grátis acabou. Escolha um plano em Plano e pagamentos para continuar.";

/** "12 dias", "1 dia" e "hoje" (último dia). */
export function textoDosDiasDoTeste(dias: number): string {
  return dias <= 1 ? "último dia" : `${dias} dias`;
}

export function fimDoTesteDoFornecedor(aprovadoEm: Date): Date {
  return new Date(aprovadoEm.getTime() + DIAS_DE_TESTE_DO_FORNECEDOR * DIA_EM_MS);
}
