"use client";
// Dois usos do mesmo comparativo: "Ver quanto vocês recebem" (explicação) e o aviso antes de conectar a conta do Mercado Pago.
import { ModalPersonalizado } from "@/components/ui/custom-modal";
import { estiloDoBotao } from "@/components/landing/styles";
import type { JeitoDeReceber } from "@/lib/pagamento/descontos-do-presente";
import type { PlanoDaTaxaDoPresente } from "@/lib/pagamento/gift-fee";
import { ComparativoDosDescontos } from "./comparativo-dos-descontos";

interface Propriedades {
  aberto: boolean;
  aoFechar: () => void;
  plano: PlanoDaTaxaDoPresente;
  tarifaDoCartaoPercentual: number;
  /** Com isto, vira o aviso antes de conectar (botão que segue para o Mercado Pago). */
  aoConectar?: string;
}

export function ModalDosDescontos({ aberto, aoFechar, plano, tarifaDoCartaoPercentual, aoConectar }: Propriedades) {
  const destaque: JeitoDeReceber | undefined = aoConectar ? "CONTA_MERCADO_PAGO" : undefined;
  return (
    <ModalPersonalizado
      isOpen={aberto}
      onClose={aoFechar}
      title={aoConectar ? "Antes de conectar a conta" : "O que fica para vocês em cada presente"}
      description={aoConectar ? "Veja o que muda para vocês com a conta do Mercado Pago ligada." : "Compare os dois jeitos de receber, com o valor e a forma de pagamento que quiserem."}
      size="lg"
    >
      <div className="flex flex-col gap-5">
        <ComparativoDosDescontos plano={plano} tarifaDoCartaoPercentual={tarifaDoCartaoPercentual} destaque={destaque} />
        {aoConectar ? (
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={aoFechar} className={estiloDoBotao.secondary}>
              Agora não
            </button>
            <a href={aoConectar} className={estiloDoBotao.primary}>
              Continuar para o Mercado Pago
            </a>
          </div>
        ) : null}
      </div>
    </ModalPersonalizado>
  );
}
