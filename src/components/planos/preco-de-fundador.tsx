// Preço de fundador nas telas: a tabela riscada, o preço de lançamento e a faixa com o prazo e as vagas.
import { formatarReaisEnxuto } from "@/lib/formatacao/dinheiro";
import type { EstadoDosFundadores } from "@/lib/pagamento/fundadores";
import { cn } from "@/lib/utils";

/** "R$ 179" riscado: o preço de tabela, que passa a valer depois do lançamento. */
export function PrecoDeTabelaRiscado({ centavos, className }: { centavos: number; className?: string }) {
  return (
    <span className={cn("text-sm text-tinta-suave", className)}>
      <span className="sr-only">Preço de tabela: </span>
      <s>{formatarReaisEnxuto(centavos)}</s>
    </span>
  );
}

/** "Preço de fundador até 15/03/2027 · restam 27 de 30 vagas". Some quando o prazo ou as vagas acabam. */
export function FaixaDeFundadores({ fundadores, className }: { fundadores: EstadoDosFundadores | undefined; className?: string }) {
  if (!fundadores?.aberto) return null;
  const { vagasRestantes, vagasTotais, fimEmTexto } = fundadores;
  return (
    <p role="note" className={cn("inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full bg-ameixa-suave px-4 py-2 text-sm font-semibold text-ameixa", className)}>
      <span>Preço de fundador até {fimEmTexto}</span>
      <span aria-hidden="true">·</span>
      <span>{vagasRestantes === 1 ? "resta 1 de" : `restam ${vagasRestantes} de`} {vagasTotais} vagas</span>
    </p>
  );
}
