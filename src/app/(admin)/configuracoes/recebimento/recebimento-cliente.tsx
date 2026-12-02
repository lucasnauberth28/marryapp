"use client";
// Onde o casal recebe os presentes: ver, cadastrar, trocar, confirmar e remover o destino do repasse.
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import type { RespostaDoRepasse } from "@/actions/payout-actions";
import type { PlanoDaTaxaDoPresente } from "@/lib/pagamento/gift-fee";
import { BotaoVerDescontos } from "./componentes/botao-ver-descontos";
import { ComoFunciona } from "./componentes/como-funciona";
import { ContaMercadoPago } from "./componentes/conta-mercado-pago";
import { DestinoCadastrado } from "./componentes/destino-cadastrado";
import { FormularioDeRepasse } from "./componentes/formulario-de-repasse";
import { SemDestinoParaCadastrar, SemDestinoSomenteLeitura } from "./componentes/sem-destino";
import type { MascaraDaConta, ModoDoRecebimento } from "./componentes/tipos";

interface Propriedades {
  account: MascaraDaConta | null;
  /** Motivo de a pessoa só poder olhar (administração vendo o casal, casamento suspenso), ou null. */
  blockedReason: string | null;
  registrationAvailable: boolean;
  feeLabel: string;
  /** Para o comparativo dos descontos: o plano que decide a taxa e a tarifa do cartão. */
  plano: PlanoDaTaxaDoPresente;
  tarifaDoCartaoPercentual: number;
  /** Conexão com o Mercado Pago: null = não disponível neste servidor; senão, desde quando está conectada (ou null). */
  mercadoPago: { disponivel: boolean; conectadoDesde: string | null; resultado: string | null };
}

export function RecebimentoCliente({ account: initial, blockedReason, registrationAvailable, feeLabel, mercadoPago, plano, tarifaDoCartaoPercentual }: Propriedades) {
  const [account, setAccount] = useState<MascaraDaConta | null>(initial);
  const [mode, setMode] = useState<ModoDoRecebimento>("view");
  const readOnly = blockedReason !== null;

  function applyResult(res: RespostaDoRepasse, success: string): boolean {
    if (!res.success) return false;
    const conta = res.account;
    setAccount(conta ? { ...conta, verifiedAt: conta.verifiedAt ? new Date(conta.verifiedAt).toISOString() : null, updatedAt: new Date(conta.updatedAt).toISOString() } : null);
    setMode("view");
    toast.success(success);
    return true;
  }

  return (
    <>
      <ComoFunciona feeLabel={feeLabel} />
      <div>
        <BotaoVerDescontos plano={plano} tarifaDoCartaoPercentual={tarifaDoCartaoPercentual} />
      </div>
      {mercadoPago.disponivel || mercadoPago.conectadoDesde ? <ContaMercadoPago conectadoDesde={mercadoPago.conectadoDesde} readOnly={readOnly} resultado={mercadoPago.resultado} plano={plano} tarifaDoCartaoPercentual={tarifaDoCartaoPercentual} /> : null}
      {readOnly && (
        <p role="status" className="rounded-2xl border border-aviso/40 bg-aviso-suave px-4 py-3.5 text-sm leading-5 text-tinta">
          {blockedReason}
        </p>
      )}
      {account && mode !== "form" && (
        <DestinoCadastrado account={account} mode={mode} readOnly={readOnly} registrationAvailable={registrationAvailable} aoMudarModo={setMode} aoConcluir={applyResult} />
      )}
      {!account && !readOnly && mode === "view" && <SemDestinoParaCadastrar registrationAvailable={registrationAvailable} aoCadastrar={() => setMode("form")} />}
      {!account && readOnly && <SemDestinoSomenteLeitura />}
      {mode === "form" && !readOnly && (
        <FormularioDeRepasse
          replacing={Boolean(account)}
          onCancel={() => setMode("view")}
          onSaved={(res) => applyResult(res, account ? "Dados trocados. Falta confirmar que estão certos." : "Dados cadastrados. Falta confirmar que estão certos.")}
        />
      )}
      <p className="text-sm leading-5 text-tinta-suave">
        Quer entender a taxa e os planos? Veja em{" "}
        <Link href="/plano" className="font-semibold text-ameixa underline underline-offset-4">
          Plano e pagamentos
        </Link>
        .
      </p>
    </>
  );
}
