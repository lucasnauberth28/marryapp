import "server-only";
import { after } from "next/server";
import prisma from "@/lib/prisma";

/** A visita ao painel só é gravada (Wedding.lastActiveAt) se a última tem mais que isto: 1 escrita a cada 30 min. */
const INTERVALO_PARA_REGISTRAR_ATIVIDADE_EM_MS = 30 * 60 * 1000;

/** Marca a "última atividade" do casamento depois da resposta, no máximo a cada 30 min. Nunca lança erro. */
export function registrarAtividadeDoCasamento(weddingId: string, last: Date | null) {
  const now = Date.now();
  if (last && now - last.getTime() < INTERVALO_PARA_REGISTRAR_ATIVIDADE_EM_MS) return;
  const run = async () => {
    try {
      await prisma.wedding.updateMany({
        where: { id: weddingId, OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: new Date(now - INTERVALO_PARA_REGISTRAR_ATIVIDADE_EM_MS) } }] },
        data: { lastActiveAt: new Date(now) },
      });
    } catch {
      // só uma estatística: falhar não pode atrapalhar o painel
    }
  };
  try {
    after(run);
  } catch {
    void run(); // fora de uma requisição (script, teste)
  }
}

