"use client";
import { useState } from "react";
import { Calculator } from "lucide-react";
import { estiloDoBotao } from "@/components/landing/styles";
import type { PlanoDaTaxaDoPresente } from "@/lib/pagamento/gift-fee";
import { ModalDosDescontos } from "./modal-dos-descontos";

/** "Ver quanto vocês recebem": abre o comparativo do que cada jeito de receber desconta de um presente. */
export function BotaoVerDescontos({ plano, tarifaDoCartaoPercentual, className }: { plano: PlanoDaTaxaDoPresente; tarifaDoCartaoPercentual: number; className?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={className ?? estiloDoBotao.secondary}>
        <Calculator className="size-4" aria-hidden="true" />
        Ver quanto vocês recebem
      </button>
      <ModalDosDescontos aberto={aberto} aoFechar={() => setAberto(false)} plano={plano} tarifaDoCartaoPercentual={tarifaDoCartaoPercentual} />
    </>
  );
}
