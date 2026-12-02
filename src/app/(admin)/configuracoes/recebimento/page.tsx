import { Metadata } from "next";
import { CabecalhoDaPagina } from "@/components/admin/page-header";
import { exigirCasamentoNaPagina } from "@/lib/security/wedding-context";
import { recusaDeEscritaNoCasamento } from "@/lib/security/impersonation-rules";
import { ID_DO_SUPER_ADMIN } from "@/lib/security/auth-guard";
import { cifraDoRepasseEstaConfigurada } from "@/lib/security/payout-crypto";
import { obterVisaoDaContaDeRepasse } from "@/lib/repasse/payout-account-view";
import { ROTULO_DA_TAXA_DO_PRESENTE } from "@/lib/pagamento/gift-fee";
import { obterLivroDeRepasses } from "@/lib/repasse/payout-ledger-server";
import { conexaoComMercadoPagoEstaDisponivel, obterVisaoDaConexao } from "@/lib/pagamento/mp-conexao-server";
import { obterPlanoDoCasamento } from "@/lib/casamento/wedding-plan";
import { planoDaTaxaDoPresentePara } from "@/lib/repasse/payout-balance";
import { RecebimentoCliente } from "./recebimento-cliente";
import { RepassesRecebidos } from "./componentes/repasses-recebidos";

export const metadata: Metadata = {
  title: "Onde receber os presentes",
  description: "Conecte a conta do Mercado Pago ou cadastre a chave Pix onde o casal quer receber os presentes",
};

export default async function RecebimentoPage({ searchParams }: { searchParams: Promise<{ mp?: string }> }) {
  const ctx = await exigirCasamentoNaPagina("/configuracoes");
  const { mp } = await searchParams;
  const [account, livro, conexao] = await Promise.all([obterVisaoDaContaDeRepasse(ctx.weddingId), obterLivroDeRepasses(ctx.weddingId), obterVisaoDaConexao(ctx.weddingId)]);

  // Quem pode mexer: só a própria pessoa do casal (a administração vendo o casal, mesmo editando, só lê).
  let blockedReason: string | null = null;
  if (ctx.impersonation || ctx.viaAdmin || ctx.session.userId === ID_DO_SUPER_ADMIN) {
    blockedReason = "Você está vendo este casamento como administração. Só quem é do casal cadastra ou altera os dados de recebimento.";
  } else {
    blockedReason = recusaDeEscritaNoCasamento({ impersonation: ctx.impersonation, suspendedAt: ctx.wedding.suspendedAt });
  }
  const registrationAvailable = cifraDoRepasseEstaConfigurada();
  const planoDoCasal = await obterPlanoDoCasamento(ctx.weddingId);

  return (
    <div className="flex-1 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex max-w-[880px] flex-col gap-6">
        <CabecalhoDaPagina
          eyebrow="Configurações"
          title="Onde receber os presentes"
          description="Escolham como receber o dinheiro dos presentes: direto na conta do Mercado Pago de vocês ou numa chave Pix."
        />
        <RecebimentoCliente
          account={
            account
              ? {
                  type: account.type,
                  holderName: account.holderName,
                  holderDocumentHint: account.holderDocumentHint,
                  keyHint: account.keyHint,
                  verifiedAt: account.verifiedAt ? account.verifiedAt.toISOString() : null,
                  updatedAt: account.updatedAt.toISOString(),
                }
              : null
          }
          blockedReason={blockedReason}
          registrationAvailable={registrationAvailable}
          feeLabel={ROTULO_DA_TAXA_DO_PRESENTE}
          plano={planoDaTaxaDoPresentePara(planoDoCasal.planId, planoDoCasal.modules)}
          tarifaDoCartaoPercentual={Number.parseFloat(process.env.MP_FEE_PERCENT || "4.99") || 4.99}
          mercadoPago={{ disponivel: conexaoComMercadoPagoEstaDisponivel(), conectadoDesde: conexao.conectado ? conexao.desde.toISOString() : null, resultado: mp ?? null }}
        />
        <RepassesRecebidos posicao={livro.posicao} payouts={livro.payouts} />
      </div>
    </div>
  );
}
