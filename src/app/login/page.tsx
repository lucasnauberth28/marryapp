import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NOME_DO_COOKIE_DE_SESSAO } from "@/lib/auth";
import { caminhoSeguroDeRetorno } from "@/lib/painel/login-redirect";
import { obterSessao } from "@/lib/security/auth-guard";
import { obterCatalogoComFundadores } from "@/lib/pagamento/catalog-server";
import { mensagemDoErroDoGoogle } from "@/lib/google/mensagens";
import { configuracaoAtualDoGoogle } from "@/lib/google/servidor";
import { ExperienciaDeAcesso } from "./auth-experience";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Entre para continuar organizando o casamento no Aceito.",
};

type ParametrosDeBusca = Promise<Record<string, string | string[] | undefined>>;

const primeiroValor = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * `?proxima=/caminho` leva de volta a onde a pessoa estava (só caminho interno, validado) e
 * `?expirou=1` mostra o aviso de sessão expirada. O aviso também aparece quando o navegador
 * ainda traz um cookie de sessão que já não vale.
 */
export default async function LoginPage({ searchParams }: { searchParams: ParametrosDeBusca }) {
  const params = await searchParams;
  const nextPath = caminhoSeguroDeRetorno(primeiroValor(params.proxima));

  let expired = primeiroValor(params.expirou) === "1";
  if (!expired && (await cookies()).has(NOME_DO_COOKIE_DE_SESSAO)) {
    expired = (await obterSessao()) === null;
  }

  return (
    <ExperienciaDeAcesso
      initialMode="entrar"
      nextPath={nextPath}
      sessionExpired={expired}
      catalog={await obterCatalogoComFundadores()}
      googleAtivo={configuracaoAtualDoGoogle() !== null}
      erroDoGoogle={mensagemDoErroDoGoogle(primeiroValor(params.erro))}
    />
  );
}
