import Link from "next/link";
import { Check } from "lucide-react";
import type { Catalogo } from "@/lib/pagamento/catalog";
import { notaDoPrecoDoCasal, rotuloDoPlano } from "@/lib/pagamento/plan-copy";
import { Aparicao } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";
import { centavosDoPontoDeEquilibrio, separarPreco } from "./home-money";
import { formatarReais } from "@/lib/formatacao/dinheiro";
import { LinkEmFormaDeBotao, CabecalhoDaSecao } from "./home-ui";
import { FaixaDeFundadores } from "@/components/planos/preco-de-fundador";
import { precoDeFundadorSeAberto } from "@/lib/pagamento/fundadores";

type ChaveDoPlanoPago = "classic" | "vip";
const CHAVES_DOS_PLANOS: ChaveDoPlanoPago[] = ["classic", "vip"];

const destaqueDoPlano = (key: ChaveDoPlanoPago, classic: string) =>
  ({
    classic: <>Sem taxa do Aceito no Pix até R$ 10 mil.</>,
    vip: <>Tudo do {classic}, com Pix sem taxa do Aceito até R$ 25 mil.</>,
  })[key];

function CartaoDoPlano({ catalog, chave, indice, classic }: { catalog: Catalogo; chave: ChaveDoPlanoPago; indice: number; classic: string }) {
  const plan = catalog.plans[chave];
  const label = rotuloDoPlano(plan.name);
  const fundador = precoDeFundadorSeAberto(chave, plan.price, catalog.fundadores);
  const { reais, centavos } = separarPreco(fundador ?? plan.price);
  const rec = chave === "classic";
  const features = plan.features;
  return (
    <Aparicao as="article" delay={indice * 100} className={cn("lp-plano", rec && "lp-rec")} aria-labelledby={`lp-p-${chave}`}>
      <div className="lp-plano-cab">
        <h3 id={`lp-p-${chave}`}>{label}</h3>
        {rec ? <span className="lp-chip lp-chip-ameixa">Recomendado</span> : null}
      </div>
      <div>
        {fundador !== null ? (
          <p className="lp-de">
            <span className="sr-only">Preço de tabela: </span>
            <s>{formatarReais(plan.price)}</s>
          </p>
        ) : null}
        <p className="lp-preco">
          <span className="lp-rs">R$</span>
          {reais}
          <span className="lp-cent">,{centavos}</span>
        </p>
        <p className="lp-cond">
          {notaDoPrecoDoCasal(chave).replace(/^./, (c) => c.toUpperCase())}
          {fundador !== null ? " · preço de fundador" : ""}. <b>{destaqueDoPlano(chave, classic)}</b>
        </p>
      </div>
      <ul>
        {features.map((f) => (
          <li key={f}>
            <Check aria-hidden="true" className="lp-ico" />
            {f}
          </li>
        ))}
      </ul>
      <LinkEmFormaDeBotao href="/cadastro?tipo=casal&plano=basic" tone={rec ? "ameixa" : "branco"}>
        Começar 14 dias grátis
      </LinkEmFormaDeBotao>
    </Aparicao>
  );
}

/** Planos de casal. Nome, preço e recursos vêm do catálogo; a taxa vem de GIFT_FEE_LABEL. */
export function SecaoDePlanos({ catalog }: { catalog: Catalogo }) {
  const classic = rotuloDoPlano(catalog.plans.classic.name);
  const aPartirDe = centavosDoPontoDeEquilibrio(catalog.plans.classic.price);

  return (
    <section className="lp-sec lp-dentro" id="planos" aria-labelledby="lp-t-planos">
      <CabecalhoDaSecao id="lp-t-planos" chip="Planos" title="Testem 14 dias grátis." accent="Depois, paguem uma vez." />
      <FaixaDeFundadores fundadores={catalog.fundadores} className="mx-auto" />
      <div className="lp-planos">
        {CHAVES_DOS_PLANOS.map((key, idx) => (
          <CartaoDoPlano key={key} catalog={catalog} chave={key} indice={idx} classic={classic} />
        ))}
      </div>
      <p className="lp-compensa">
        O {classic} compensa a partir de <b>{formatarReais(aPartirDe)}</b> em presentes por Pix.
      </p>
      <p className="lp-compensa">
        Para ver taxas e condições,{" "}
        <Link href="/planos" className="lp-link">
          comparem os planos
        </Link>
        .
      </p>
    </section>
  );
}
