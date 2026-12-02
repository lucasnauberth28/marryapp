"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { dispensarPrimeirosPassos } from "@/actions/tour-actions";
import { Botao } from "@/components/ui/button";
import type { ItemDosPrimeirosPassos } from "@/lib/tour/first-steps";

function ItemDaLista({ item }: { item: ItemDosPrimeirosPassos }) {
  return (
    <li className="flex min-h-14 items-center gap-3 border-b border-linha py-2 last:border-b-0">
      {item.done ? <Check className="size-5 shrink-0 text-sucesso" aria-hidden="true" /> : <Circle className="size-5 shrink-0 text-linha-forte" aria-hidden="true" />}
      <span className={`min-w-0 flex-1 text-base leading-6 ${item.done ? "text-tinta-suave line-through" : "text-tinta"}`}>
        {item.label}
        <span className="sr-only">{item.done ? ", feito" : ", ainda não feito"}</span>
      </span>
      {!item.done && (
        <Link href={item.href} className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold text-ameixa hover:bg-ameixa-suave">
          {item.action}
        </Link>
      )}
    </li>
  );
}

function useDispensar() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dispensada, setDispensada] = useState(false);

  function dismiss() {
    setError(null);
    startTransition(async () => {
      const res = await dispensarPrimeirosPassos().catch(() => null);
      if (!res || !res.success) return setError(res && !res.success ? res.error : "Não deu para dispensar a lista. Tente de novo.");
      // Some na hora, sem esperar o Resumo ser refeito (uma busca adiantada de outra tela podia trazer a versão antiga)
      setDispensada(true);
      router.refresh();
    });
  }
  return { pending, error, dismiss, dispensada };
}

/**
 * "Primeiros passos" do Resumo. Os itens vêm de dados reais do casamento (calculados no servidor);
 * a lista some sozinha quando tudo está feito, ou quando esta pessoa a dispensa.
 */
export function PrimeirosPassos({ items, doneCount, className = "", depois = null }: { items: ItemDosPrimeirosPassos[]; doneCount: number; className?: string; depois?: React.ReactNode }) {
  const { pending, error, dismiss, dispensada } = useDispensar();
  // Dispensada a lista, entra o bloco que vem depois (já renderizado pelo servidor): o Resumo não espera o servidor de novo
  if (dispensada) return <>{depois}</>;

  return (
    <section aria-labelledby="primeiros-passos" data-testid="primeiros-passos" className={`flex flex-col gap-3 rounded-2xl border border-linha bg-papel p-4 shadow-[var(--shadow-aceito-1)] md:p-6 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="primeiros-passos" className="text-lg font-semibold leading-7 text-tinta md:text-xl">
            Primeiros passos
          </h2>
          <p className="text-sm leading-5 text-tinta-suave">
            {doneCount} de {items.length} {items.length === 1 ? "feito" : "feitos"}
          </p>
        </div>
        <Botao variant="quiet" size="sm" onClick={dismiss} loading={pending} className="-mr-2 shrink-0">
          Dispensar
        </Botao>
      </div>
      <ul className="flex flex-col">
        {items.map((item) => (
          <ItemDaLista key={item.id} item={item} />
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm font-semibold text-perigo">
          {error}
        </p>
      )}
    </section>
  );
}
