"use client";
// O que fica para o casal de um presente, nos dois jeitos de receber: o mesmo valor, as mesmas regras do plano e do Mercado Pago.
import { useState } from "react";
import { formatarReais } from "@/lib/formatacao/dinheiro";
import { interpretarCentavos } from "@/components/landing/home/home-money";
import { simularDescontosDoPresente, type DescontosDoPresente, type JeitoDeReceber } from "@/lib/pagamento/descontos-do-presente";
import type { FormaDaTaxaDoPresente, PlanoDaTaxaDoPresente } from "@/lib/pagamento/gift-fee";
import { cn } from "@/lib/utils";

const TITULO_DO_JEITO: Record<JeitoDeReceber, string> = { CHAVE_PIX: "Chave Pix", CONTA_MERCADO_PAGO: "Conta do Mercado Pago" };

function Linha({ rotulo, valor, tom, nota }: { rotulo: string; valor: string; tom?: "desconto" | "final"; nota?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 py-2 text-[15px]", tom === "final" && "border-t border-dashed border-linha-forte pt-3 font-semibold")}>
      <dt className="min-w-0 text-tinta">
        {rotulo}
        {nota ? <small className="block text-[12.5px] font-normal text-tinta-suave">{nota}</small> : null}
      </dt>
      <dd className={cn("shrink-0 tabular-nums", tom === "desconto" && "text-tinta-suave")}>{valor}</dd>
    </div>
  );
}

function ColunaDoJeito({ r, destaque }: { r: DescontosDoPresente; destaque: boolean }) {
  const pix = r.forma === "PIX";
  return (
    <section aria-label={TITULO_DO_JEITO[r.jeito]} className={cn("flex flex-col gap-1 rounded-2xl border p-4", destaque ? "border-ameixa bg-ameixa-suave" : "border-linha bg-papel")}>
      <h3 className="text-base font-semibold text-tinta">{TITULO_DO_JEITO[r.jeito]}</h3>
      <dl className="divide-y divide-linha">
        <Linha rotulo="Quem presenteia paga" valor={formatarReais(r.convidadoPagaCents)} nota={pix ? undefined : `valor do presente mais ${formatarReais(r.tarifaDoCartaoCents)} da tarifa do cartão`} />
        <Linha rotulo="Taxa do Aceito" valor={r.taxaDoAceitoCents ? `− ${formatarReais(r.taxaDoAceitoCents)}` : "R$ 0,00"} tom="desconto" nota={r.taxaDoAceitoCents === 0 ? (pix ? "Dentro do limite do plano" : "Sem taxa a mais no cartão") : undefined} />
        <Linha
          rotulo="Tarifa do Mercado Pago"
          valor={r.tarifaDoMercadoPagoCents ? `− ${formatarReais(r.tarifaDoMercadoPagoCents)}` : "R$ 0,00"}
          tom="desconto"
          nota={r.tarifaDoMercadoPagoCents ? "Descontada da conta de vocês" : pix ? "Paga pelo Aceito" : "Paga por quem presenteia"}
        />
        <Linha rotulo="Vocês recebem" valor={formatarReais(r.casalRecebeCents)} tom="final" nota={r.prazo} />
      </dl>
    </section>
  );
}

interface Propriedades {
  plano: PlanoDaTaxaDoPresente;
  /** Percentual da tarifa do cartão (MP_FEE_PERCENT). */
  tarifaDoCartaoPercentual: number;
  /** Jeito em destaque (o que o casal está prestes a escolher). */
  destaque?: JeitoDeReceber;
}

export function ComparativoDosDescontos({ plano, tarifaDoCartaoPercentual, destaque }: Propriedades) {
  const [texto, setTexto] = useState("100,00");
  const [forma, setForma] = useState<FormaDaTaxaDoPresente>("PIX");
  const valor = interpretarCentavos(texto);
  const calcular = (jeito: JeitoDeReceber) => simularDescontosDoPresente({ presenteCents: valor ?? 0, plano, forma, jeito, tarifaDoCartaoPercentual });
  const chave = calcular("CHAVE_PIX");
  const conta = calcular("CONTA_MERCADO_PAGO");
  const diferenca = chave.casalRecebeCents - conta.casalRecebeCents;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold text-tinta">
          Valor do presente
          <input value={texto} onChange={(e) => setTexto(e.target.value)} inputMode="decimal" aria-invalid={valor === null} className="min-h-11 rounded-xl border border-linha-forte bg-papel px-4 text-base font-normal" />
        </label>
        <div role="group" aria-label="Forma de pagamento" className="inline-flex rounded-xl border border-linha p-0.5">
          {([["PIX", "Pix"], ["CREDIT_CARD", "Cartão"]] as const).map(([id, rotulo]) => (
            <button key={id} type="button" aria-pressed={forma === id} onClick={() => setForma(id)} className={cn("min-h-10 cursor-pointer rounded-[10px] px-4 text-sm font-semibold", forma === id ? "bg-ameixa-suave text-ameixa" : "text-tinta-suave")}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>
      {valor === null ? (
        <p role="alert" className="text-sm text-perigo">Digitem um valor, como 100,00.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <ColunaDoJeito r={chave} destaque={destaque === "CHAVE_PIX"} />
            <ColunaDoJeito r={conta} destaque={destaque === "CONTA_MERCADO_PAGO"} />
          </div>
          <p role="status" className="text-[15px] leading-6 text-tinta">
            {diferenca > 0
              ? `Conectar a conta do Mercado Pago deixa ${formatarReais(diferenca)} a menos para vocês neste presente. Em troca, o dinheiro cai na conta de vocês sem esperar pelo Aceito.`
              : "Neste presente, os dois jeitos deixam o mesmo valor para vocês."}
          </p>
        </>
      )}
      <p className="text-sm leading-5 text-tinta-suave">Estimativa com as regras do plano de hoje. O Pix sem taxa do Aceito vale até R$ 10 mil em presentes no Classic e R$ 25 mil no VIP; acima disso, 0,99%.</p>
    </div>
  );
}
