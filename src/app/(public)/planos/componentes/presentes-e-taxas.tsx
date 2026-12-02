import Link from "next/link";
import type { obterCatalogo } from "@/lib/pagamento/catalog-server";
import { estiloDoContainerDaLanding, estiloDoSobretituloDaLanding } from "@/components/landing/styles";
import { ROTULO_DA_TAXA_ACIMA_DO_TETO, ROTULO_DA_TAXA_DO_PRESENTE, ROTULO_DO_TETO_DO_PIX_SEM_TAXA, ROTULO_DO_TETO_DO_PIX_SEM_TAXA_DO_VIP } from "@/lib/pagamento/gift-fee";
import { CONDICOES_DO_PRESENTE, rotuloDoPlano } from "@/lib/pagamento/plan-copy";
import { cn } from "@/lib/utils";

export const estiloDoLinkDeTexto = "font-semibold text-ameixa underline decoration-ameixa/30 underline-offset-4 transition-colors hover:decoration-ameixa";

function LinhaDeCondicao({ rotulo, children }: { rotulo: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
      <dt className="font-semibold">{rotulo}</dt>
      <dd className="text-tinta-suave">{children}</dd>
    </div>
  );
}

export function SecaoDeTaxasDosPresentes({ catalog }: { catalog: Awaited<ReturnType<typeof obterCatalogo>> }) {
  return (
    <section id="presentes" aria-labelledby="presentes-titulo" className="scroll-mt-24 border-y border-linha bg-papel">
      <div className={cn(estiloDoContainerDaLanding, "grid gap-8 py-14 lg:grid-cols-[5fr_7fr] lg:gap-16")}>
        <div className="flex flex-col gap-3">
          <p className={estiloDoSobretituloDaLanding}>Presentes em dinheiro</p>
          <h2 id="presentes-titulo" className="font-display text-[32px] font-medium leading-10 tracking-[-0.015em] sm:text-[40px] sm:leading-[46px]">
            Taxas e condições dos presentes
          </h2>
          <p className="text-base leading-6 text-tinta-suave">Os convidados presenteiam por Pix ou cartão. A forma de pagamento e o plano definem o que cada lado paga.</p>
        </div>
        <dl className="divide-y divide-linha border-y border-linha text-base leading-6">
          <LinhaDeCondicao rotulo="Teste grátis e sem plano ativo">{ROTULO_DA_TAXA_DO_PRESENTE} por presente recebido por Pix. No cartão, quem presenteia paga a tarifa do cartão.</LinhaDeCondicao>
          <LinhaDeCondicao rotulo={rotuloDoPlano(catalog.plans.classic.name)}>Sem taxa do Aceito no Pix até {ROTULO_DO_TETO_DO_PIX_SEM_TAXA} somados; acima disso, {ROTULO_DA_TAXA_ACIMA_DO_TETO}, só o custo do Pix. No cartão, o Aceito não cobra a mais: quem presenteia paga a tarifa do cartão.</LinhaDeCondicao>
          <LinhaDeCondicao rotulo={rotuloDoPlano(catalog.plans.vip.name)}>Sem taxa do Aceito no Pix até {ROTULO_DO_TETO_DO_PIX_SEM_TAXA_DO_VIP} somados; acima disso, {ROTULO_DA_TAXA_ACIMA_DO_TETO}. No cartão, igual ao Classic.</LinhaDeCondicao>
          <LinhaDeCondicao rotulo="Pix">{CONDICOES_DO_PRESENTE.pix}</LinhaDeCondicao>
          <LinhaDeCondicao rotulo="Cartão">{CONDICOES_DO_PRESENTE.card}</LinhaDeCondicao>
          <LinhaDeCondicao rotulo="Recebimento">
            A forma e o prazo para os valores chegarem ao casal seguem as regras da carteira descritas nos{" "}
            <Link href="/termos#pagamentos" className={estiloDoLinkDeTexto}>
              termos de uso
            </Link>
            .
          </LinhaDeCondicao>
        </dl>
      </div>
    </section>
  );
}
