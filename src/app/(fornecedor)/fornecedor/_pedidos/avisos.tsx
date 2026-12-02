import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Aparicao } from "@/components/motion/reveal";
import { pluralizar } from "@/lib/formatacao/plural";
import { LINK_DO_PLANO } from "../../_lib/planos-do-fornecedor";

const BOTAO_PRINCIPAL = "inline-flex min-h-11 items-center gap-2 rounded-xl bg-ameixa px-4 text-[15px] font-semibold text-on-ameixa transition-colors hover:bg-ameixa-hover";

export function AvisoDoPerfilEmAnalise({ rejeitado }: { rejeitado: boolean }) {
  return (
    <Aparicao variant="up" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-linha bg-papel px-5 py-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <strong className="font-semibold">{rejeitado ? "O Aceito pediu ajustes no seu perfil" : "Seu perfil está em análise pelo Aceito"}</strong>
        <span className="text-sm text-tinta-suave">
          {rejeitado
            ? "Veja o recado, ajuste e salve: o perfil volta para a análise."
            : "Enquanto isso, complete o perfil com fotos, regiões e preço inicial. Perfis completos são aprovados mais rápido e só aparecem para os casais depois disso."}
        </span>
      </div>
      <Link href="/fornecedor/perfil" className={BOTAO_PRINCIPAL}>
        Completar o perfil
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </Aparicao>
  );
}

function textosDoLimite(monthLocked: number) {
  if (monthLocked > 0) {
    return {
      titulo: `${pluralizar(monthLocked, "pedido bloqueado", "pedidos bloqueados")} este mês`,
      texto: "O teste grátis acabou e não há plano ativo. Assine o Pro para ver o contato desses casais e receber pedidos ilimitados.",
    };
  }
  return { titulo: "Seu teste grátis acabou", texto: "Os próximos pedidos chegam bloqueados até você assinar. No Pro os pedidos são ilimitados e o casal fala com você direto no WhatsApp." };
}

/** Sem plano ativo (teste encerrado): quantos pedidos chegaram bloqueados e o convite ao Pro. */
export function AvisoDoPlanoInicial({ monthLocked, aguardandoAprovacao = false }: { monthLocked: number; monthCount?: number; aguardandoAprovacao?: boolean }) {
  const { titulo, texto } = aguardandoAprovacao ? { titulo: "Seu teste grátis de 30 dias começa na aprovação", texto: "Quando a curadoria aprovar o perfil, você usa tudo do Pro por 30 dias, sem cartão." } : textosDoLimite(monthLocked);
  return (
    // No celular a lista de pedidos vem primeiro e o convite ao Pro fecha a página, como no design.
    <Aparicao variant="up" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-salvia-suave px-5 py-4 max-md:order-last">
      <div className="flex min-w-0 flex-col gap-0.5">
        <strong className="font-semibold">{titulo}</strong>
        <span className="text-sm text-tinta-suave">{texto}</span>
      </div>
      <Link href={LINK_DO_PLANO} className={BOTAO_PRINCIPAL}>
        {monthLocked > 0 ? "Desbloquear com o Pro" : "Conhecer o Pro"}
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </Aparicao>
  );
}
