import { PaymentStatus } from "@prisma/client";
import { ehChaveDePlano } from "@/lib/pagamento/plans";
import { obterCatalogoComFundadores } from "@/lib/pagamento/catalog-server";
import { ID_DO_SUPER_ADMIN } from "@/lib/security/auth-guard";
import { opcaoDePlano, nomeCurtoDoPlano, type OpcaoDePlano } from "@/app/login/auth-config";
import { FaixaDeFundadores } from "@/components/planos/preco-de-fundador";
import { obterSituacaoDoTesteDoCasamento } from "@/lib/casamento/teste-do-casamento";
import { obterPlanoDoCasamento } from "@/lib/casamento/wedding-plan";
import { BotaoVerDescontos } from "@/app/(admin)/configuracoes/recebimento/componentes/botao-ver-descontos";
import { planoDaTaxaDoPresentePara } from "@/lib/repasse/payout-balance";
import type { SituacaoDoTeste } from "@/lib/pagamento/teste-gratis";
import { AvisoDePixEmConferencia, CartoesDoPlano, FaixaDoTeste } from "./cartoes-do-plano";
import { carregarDadosDoPlano } from "./dados-do-plano";
import { Recibos } from "./recibos";
import { SecaoDeUpgrade } from "./upgrade/secao-de-upgrade";

/** Ordem dos planos de casal: só mostramos como opção de mudança os que ficam acima do atual. */
const ORDEM_DOS_PLANOS: Record<string, number> = { basic: 0, custom: 1, classic: 2, vip: 3 };
const CHAVES_DE_UPGRADE = ["classic", "vip"] as const;

export async function CorpoDoPlano({ userId, weddingId }: { userId: string; weddingId: string }) {
  const isSuperAdmin = userId === ID_DO_SUPER_ADMIN;
  const catalog = await obterCatalogoComFundadores();
  const [{ subscriptions, pendingStatic, gifts }, plano] = await Promise.all([carregarDadosDoPlano(weddingId, isSuperAdmin, new Date()), obterPlanoDoCasamento(weddingId)]);
  const teste: SituacaoDoTeste = isSuperAdmin ? { estado: "pago" } : await obterSituacaoDoTesteDoCasamento(weddingId, plano.trialEndsAt ? plano.trialEndsAt.getTime() : null);
  const nomeDoPlano = (p: { planId: string; planName: string }) => (ehChaveDePlano(p.planId) ? opcaoDePlano(p.planId, catalog).name : nomeCurtoDoPlano(p.planName));

  const current = subscriptions.find((s) => s.status === PaymentStatus.APPROVED) ?? null;
  const currentRank = current ? (ORDEM_DOS_PLANOS[current.planId] ?? 0) : 0;
  const upgrades: OpcaoDePlano[] = CHAVES_DE_UPGRADE.filter((key) => ORDEM_DOS_PLANOS[key] > currentRank).map((key) => opcaoDePlano(key, catalog));
  const awaitingReview = pendingStatic && (ORDEM_DOS_PLANOS[pendingStatic.planId] ?? 0) > currentRank ? pendingStatic : null;

  return (
    <>
      <FaixaDoTeste situacao={teste} />
      <FaixaDeFundadores fundadores={catalog.fundadores} className="self-start" />
      <CartoesDoPlano nome={current ? nomeDoPlano(current) : "Teste grátis"} pago={current} giftCount={gifts._count._all} feeTotal={gifts._sum.fee ?? 0} descontos={<BotaoVerDescontos plano={planoDaTaxaDoPresentePara(plano.planId, plano.modules)} tarifaDoCartaoPercentual={Number.parseFloat(process.env.MP_FEE_PERCENT || "4.99") || 4.99} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-on-ameixa px-4 text-[15px] font-semibold text-ameixa hover:opacity-90" />} />
      {awaitingReview ? <AvisoDePixEmConferencia amount={awaitingReview.amount} nomeDoPlano={nomeDoPlano(awaitingReview)} createdAt={awaitingReview.createdAt} /> : null}
      <section aria-labelledby="upgrade-titulo" className="flex flex-col gap-4">
        <h2 id="upgrade-titulo" className="text-xl font-semibold text-tinta">
          Mudar de plano
        </h2>
        <SecaoDeUpgrade plans={upgrades} canPay={!isSuperAdmin} />
      </section>
      <Recibos subscriptions={subscriptions} nomeDoPlano={nomeDoPlano} />
    </>
  );
}
