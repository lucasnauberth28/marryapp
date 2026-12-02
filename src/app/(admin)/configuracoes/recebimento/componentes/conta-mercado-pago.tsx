"use client";
// Primeiro jeito de receber: ligar a conta do casal no Mercado Pago. Os presentes caem direto nela.
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plug } from "lucide-react";
import { desconectarMercadoPagoDoCasal } from "@/actions/mercadopago-conta";
import { Botao } from "@/components/ui/button";
import { Cartao, CabecalhoDoCartao, ConteudoDoCartao, DescricaoDoCartao, TituloDoCartao } from "@/components/ui/card";
import { formatarDataBrasiliaCurtaComAno } from "@/lib/formatacao/data";
import { estiloDoBotao } from "@/components/landing/styles";
import type { PlanoDaTaxaDoPresente } from "@/lib/pagamento/gift-fee";
import { ModalDosDescontos } from "./modal-dos-descontos";

interface Propriedades {
  conectadoDesde: string | null;
  readOnly: boolean;
  resultado: string | null;
  plano: PlanoDaTaxaDoPresente;
  tarifaDoCartaoPercentual: number;
}

const AVISO_DO_RESULTADO: Record<string, string> = {
  ok: "Conta do Mercado Pago conectada. Os próximos presentes caem direto nela.",
  cancelado: "A conexão foi cancelada no Mercado Pago. Nada mudou.",
  negado: "Não deu para confirmar que a conexão foi pedida por vocês. Tentem de novo, pelo botão.",
  erro: "O Mercado Pago não confirmou a conexão. Tentem de novo em instantes.",
  indisponivel: "A conexão com o Mercado Pago ainda não está disponível.",
};

function Conectada({ desde, readOnly }: { desde: string; readOnly: boolean }) {
  const [pendente, iniciar] = useTransition();
  const desconectar = () =>
    iniciar(async () => {
      const r = await desconectarMercadoPagoDoCasal().catch(() => null);
      if (!r || !r.success) return void toast.error(r && !r.success ? r.error : "Não deu para desconectar agora. Tentem de novo.");
      toast.success("Conta desconectada. Os próximos presentes voltam a ir para a chave Pix.");
      window.location.reload();
    });
  return (
    <>
      <p>
        <strong className="font-semibold">Conta conectada</strong> desde {formatarDataBrasiliaCurtaComAno(new Date(desde))}. Cada presente é depositado na conta de vocês pelo Mercado Pago, já com a taxa do Aceito descontada. O Pix cai na hora e o cartão, na data de liberação do Mercado Pago.
      </p>
      {!readOnly ? (
        <div>
          <Botao variant="outline" onClick={desconectar} loading={pendente}>
            Desconectar
          </Botao>
        </div>
      ) : null}
    </>
  );
}

function NaoConectada({ readOnly, plano, tarifaDoCartaoPercentual }: { readOnly: boolean; plano: PlanoDaTaxaDoPresente; tarifaDoCartaoPercentual: number }) {
  const [aviso, setAviso] = useState(false);
  return (
    <>
      <p>Vocês entram na conta do Mercado Pago e autorizam o Aceito a cobrar em nome de vocês. O Mercado Pago desconta a taxa dele e o Aceito, a taxa do plano; o resto é de vocês, no prazo do Mercado Pago.</p>
      {!readOnly ? (
        <div>
          <button type="button" onClick={() => setAviso(true)} className={estiloDoBotao.primary}>
            Conectar minha conta
          </button>
        </div>
      ) : null}
      <ModalDosDescontos aberto={aviso} aoFechar={() => setAviso(false)} plano={plano} tarifaDoCartaoPercentual={tarifaDoCartaoPercentual} aoConectar="/api/mercadopago/conectar" />
    </>
  );
}

export function ContaMercadoPago({ conectadoDesde, readOnly, resultado, plano, tarifaDoCartaoPercentual }: Propriedades) {
  return (
    <Cartao className="gap-3">
      <CabecalhoDoCartao>
        <TituloDoCartao className="flex items-center gap-2">
          <Plug className="size-5 text-ameixa" aria-hidden="true" />
          Conectar a conta do Mercado Pago
        </TituloDoCartao>
        <DescricaoDoCartao>O dinheiro cai direto na conta de vocês, sem passar pelo Aceito.</DescricaoDoCartao>
      </CabecalhoDoCartao>
      <ConteudoDoCartao className="flex flex-col gap-3 text-[15px] leading-6 text-tinta">
        {resultado && AVISO_DO_RESULTADO[resultado] ? (
          <p role="status" className="rounded-xl border border-linha bg-areia px-4 py-3 text-sm leading-5">
            {AVISO_DO_RESULTADO[resultado]}
          </p>
        ) : null}
        {conectadoDesde ? <Conectada desde={conectadoDesde} readOnly={readOnly} /> : <NaoConectada readOnly={readOnly} plano={plano} tarifaDoCartaoPercentual={tarifaDoCartaoPercentual} />}
      </ConteudoDoCartao>
    </Cartao>
  );
}
