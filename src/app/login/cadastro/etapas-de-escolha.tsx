import { ArrowRight, Heart, Store } from "lucide-react";
import { estiloDoBotao, estiloDoBotaoComSeta } from "@/components/landing/styles";
import { cn } from "@/lib/utils";
import type { OpcaoDePlano, TipoDeConta } from "../auth-config";
import { BotaoVoltar, CartaoDePlano, CartaoDeTipo, Titulo, type TituloRef } from "./pecas";

export function EtapaDoTipo({ titulo, type, aoEscolher }: { titulo: TituloRef; type: TipoDeConta | null; aoEscolher: (tipo: TipoDeConta) => void }) {
  return (
    <section aria-labelledby="cadastro-titulo" className="step-in flex flex-col gap-6">
      <Titulo ref={titulo} title="Que conta vocês querem criar?" text="Escolham o tipo de conta. Convidados não precisam de conta: usam o link enviado pelo casal." />
      <div role="group" aria-label="Tipo de conta" className="flex flex-col gap-3">
        <CartaoDeTipo icon={Heart} title="Vamos casar" text="Site do casamento, lista de convidados e presentes em dinheiro." selected={type === "casal"} onClick={() => aoEscolher("casal")} />
        <CartaoDeTipo icon={Store} title="Sou fornecedor" text="Sua vitrine para casais da sua região, com pedidos de orçamento no painel." selected={type === "fornecedor"} onClick={() => aoEscolher("fornecedor")} />
      </div>
    </section>
  );
}

interface PropriedadesDaEtapaDoPlano {
  titulo: TituloRef;
  isVendor: boolean;
  plans: OpcaoDePlano[];
  plan: OpcaoDePlano | undefined;
  aoEscolher: (id: string) => void;
  aoVoltar: () => void;
  aoContinuar: () => void;
}

export function EtapaDoPlano({ titulo, isVendor, plans, plan, aoEscolher, aoVoltar, aoContinuar }: PropriedadesDaEtapaDoPlano) {
  return (
    <section aria-labelledby="cadastro-titulo" className="step-in flex flex-col gap-6">
      <Titulo
        ref={titulo}
        title={isVendor ? "Como você quer começar?" : "Como vocês querem começar?"}
        text={isVendor ? "Teste 30 dias grátis, sem cartão, a partir da aprovação do perfil. Ou assine já o plano que quiser." : "Testem 14 dias grátis, sem cartão. Ou escolham já o plano que quiserem. O plano de fundador vale até acabarem as vagas."}
      />
      <div role="radiogroup" aria-label="Planos" className="flex flex-col gap-3">
        {plans.map((p) => (
          <CartaoDePlano key={p.id} plan={p} selected={plan?.id === p.id} onSelect={() => aoEscolher(p.id)} />
        ))}
      </div>
      <div className="flex items-center gap-3">
        <BotaoVoltar onClick={aoVoltar} />
        <button type="button" onClick={aoContinuar} className={cn(estiloDoBotao.primary, "min-h-12 flex-1")}>
          Continuar com o {plan?.name}
          <ArrowRight aria-hidden="true" className={estiloDoBotaoComSeta} />
        </button>
      </div>
    </section>
  );
}
