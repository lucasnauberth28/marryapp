import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Catalogo } from "@/lib/pagamento/catalog";
import { rotuloDoPlano } from "@/lib/pagamento/plan-copy";
import { formatarReaisEnxuto } from "@/lib/formatacao/dinheiro";
import { Aparicao } from "@/components/motion/reveal";
import { LinkEmFormaDeBotao } from "./home-ui";

type Pergunta = { q: string; a: React.ReactNode };

/** Perguntas da home. Preços, taxa e nomes dos planos vêm do catálogo. */
function perguntasDaHome(catalog: Catalogo): Pergunta[] {
  const classic = rotuloDoPlano(catalog.plans.classic.name);
  const vip = rotuloDoPlano(catalog.plans.vip.name);
  return [
    {
      q: "Preciso pagar para começar?",
      a: `Não para começar: são 14 dias de teste grátis, sem cartão. Depois, é preciso escolher um plano para continuar editando. ${classic} (${formatarReaisEnxuto(catalog.plans.classic.price)}) e ${vip} (${formatarReaisEnxuto(catalog.plans.vip.price)}) têm pagamento único, e quem entra como fundador paga menos, até acabarem as vagas ou o prazo.`,
    },
    { q: "Os convidados precisam criar conta?", a: "Não. Eles abrem o link, digitam o próprio WhatsApp e respondem." },
    {
      q: "O Aceito envia convites pelo WhatsApp?",
      a: `Em todos os planos, vocês copiam o link ou compartilham pelo WhatsApp de vocês. No ${classic} e no ${vip}, o painel também envia convites e lembretes.`,
    },
    {
      q: "Os presentes são em dinheiro?",
      a: (
        <>
          Sim. Cada item é um valor para o casal, pago por Pix ou cartão, sem entrega de produto. Prazos e forma de recebimento estão nos{" "}
          <Link href="/termos#pagamentos" className="lp-link">
            termos de uso
          </Link>
          .
        </>
      ),
    },
    { q: "O que a Liz faz?", a: "Sugere o próximo passo e responde dúvidas por assuntos prontos, com base no painel. Ela não conversa livremente nem age sozinha." },
    {
      q: "Como funciona o mapa das mesas?",
      a: "Vocês criam as mesas, sentam os convidados e veem o salão de cima. Dá para imprimir o mapa para o buffet e compartilhar um link só de leitura: cada convidado digita o nome e acha a própria mesa. Está em todos os planos.",
    },
    {
      q: "Como funciona a entrada com código QR?",
      a: `Quem confirma recebe um código QR. Na festa, a equipe lê o código pela câmera do painel. Faz parte do ${classic} e do ${vip}.`,
    },
  ];
}

/** Perguntas mais comuns, em acordeão nativo (<details>, sem JavaScript). */
export function PerguntasFrequentesDaHome({ catalog }: { catalog: Catalogo }) {
  const faqs = perguntasDaHome(catalog);
  return (
    <>
      <section className="lp-sec lp-dentro" id="duvidas" aria-labelledby="lp-t-faq">
        <div className="lp-faq">
          <Aparicao>
            <h2 className="lp-titulo lp-h2" id="lp-t-faq">
              Dúvidas?
              <br />
              <span className="lp-cor">Aqui estão as respostas.</span>
            </h2>
          </Aparicao>
          <Aparicao variant="right" delay={120} className="lp-faq-lista">
            {faqs.map((f) => (
              <details key={f.q} name="lp-faq">
                <summary>
                  <Plus aria-hidden="true" className="lp-ico" />
                  {f.q}
                </summary>
                <div className="lp-resp">{f.a}</div>
              </details>
            ))}
          </Aparicao>
        </div>
      </section>
    </>
  );
}

/** Convite final, com a Liz em voo. */
export function Encerramento() {
  return (
    <section className="lp-dentro lp-fim" aria-labelledby="lp-t-final">
      <Aparicao variant="scale" className="lp-final">
        <div className="lp-final-txt">
          <h2 className="lp-titulo lp-h2" id="lp-t-final">
            Vocês chegaram
            <br />
            ao fim da página.
          </h2>
          <p>Se chegaram até aqui, o próximo passo é criar a conta. O teste de 14 dias é grátis.</p>
          <LinkEmFormaDeBotao href="/cadastro?plano=basic" tone="claro" arrow>
            Começar teste grátis
          </LinkEmFormaDeBotao>
        </div>
        <figure className="lp-final-liz">
          <Image src="/brand/liz/voando-820.webp" alt="Liz, a fada flor do Aceito, voando com um rastro de brilho" width={820} height={542} sizes="(min-width: 900px) 460px, 300px" />
        </figure>
      </Aparicao>
    </section>
  );
}
