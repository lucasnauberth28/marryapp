import { Lock, ShieldCheck } from "lucide-react";
import { Cartao, CabecalhoDoCartao, ConteudoDoCartao, TituloDoCartao } from "@/components/ui/card";

export function ComoFunciona({ feeLabel }: { feeLabel: string }) {
  return (
    <Cartao className="gap-3">
      <CabecalhoDoCartao>
        <TituloDoCartao className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-ameixa" aria-hidden="true" />
          Como funciona
        </TituloDoCartao>
      </CabecalhoDoCartao>
      <ConteudoDoCartao className="flex flex-col gap-3 text-base leading-6 text-tinta">
        <p>
          Vocês escolhem como receber: <strong className="font-semibold">conectando a conta do Mercado Pago</strong>, e o dinheiro cai direto nela, ou{" "}
          <strong className="font-semibold">cadastrando uma chave Pix</strong>, e o dinheiro passa pelo Aceito antes.
        </p>
        <p>
          Na chave Pix, o Aceito envia o valor 1 dia útil depois de o Mercado Pago liberar o pagamento: o Pix é liberado na hora, e o cartão, na data que o Mercado Pago informa.
          A taxa do Aceito ({feeLabel} quando for o caso) e qualquer tarifa de transferência são descontadas do que vocês recebem e aparecem no extrato.
        </p>
        <p className="flex items-start gap-2 text-sm leading-5 text-tinta-suave">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Os dados ficam criptografados. Depois de salvos, mostramos só uma parte (por exemplo, o final da conta), e para cadastrar, trocar ou remover pedimos sua
          senha.
        </p>
      </ConteudoDoCartao>
    </Cartao>
  );
}
