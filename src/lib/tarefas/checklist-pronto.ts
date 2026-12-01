// Checklist pronto do casamento: o que fazer e quantos meses antes da data. Puro (sem banco), roda nos testes.

export interface TarefaDoChecklist {
  title: string;
  description: string;
  /** Meses antes do casamento em que a tarefa deve estar pronta. */
  mesesAntes: number;
}

export const CHECKLIST_PRONTO: readonly TarefaDoChecklist[] = [
  { mesesAntes: 12, title: "Definir o orçamento total", description: "Somem o que vocês podem gastar e o que a família vai ajudar. Cadastrem em Orçamento." },
  { mesesAntes: 12, title: "Montar a primeira lista de convidados", description: "O número de convidados decide o espaço, o buffet e quase todo o orçamento." },
  { mesesAntes: 11, title: "Escolher o local da cerimônia e da festa", description: "Visitem pelo menos três opções e confirmem a data antes de pagar o sinal." },
  { mesesAntes: 10, title: "Contratar o buffet", description: "Peçam orçamento a mais de um buffet e confiram o que está incluso por pessoa." },
  { mesesAntes: 10, title: "Contratar fotógrafo e filmagem", description: "Vejam álbuns completos, não só os destaques, e confirmem o prazo de entrega." },
  { mesesAntes: 9, title: "Contratar a assessoria ou o cerimonial", description: "Se não houver assessoria, combinem quem cuida de cada detalhe no dia." },
  { mesesAntes: 8, title: "Escolher o traje da noiva e do noivo", description: "Vestido e terno costumam levar meses entre prova e ajustes." },
  { mesesAntes: 8, title: "Contratar a música da cerimônia e da festa", description: "Banda, DJ ou os dois. Combinem a lista de músicas que não podem faltar." },
  { mesesAntes: 7, title: "Escolher os padrinhos e madrinhas", description: "Avisem cedo e combinem o que cada um vai fazer no dia." },
  { mesesAntes: 6, title: "Criar o site e a lista de presentes", description: "Preencham o site com data, local e horários e cadastrem os presentes em dinheiro." },
  { mesesAntes: 6, title: "Contratar decoração e flores", description: "Levem fotos de referência e confirmem o que o local já oferece." },
  { mesesAntes: 5, title: "Enviar o convite digital", description: "Mandem o convite pelo WhatsApp e peçam a confirmação de presença até uma data." },
  { mesesAntes: 5, title: "Contratar o bolo e os doces", description: "Marquem a degustação e confirmem quantas fatias e docinhos por pessoa." },
  { mesesAntes: 4, title: "Definir o cardápio com o buffet", description: "Anotem as restrições alimentares dos convidados antes de fechar." },
  { mesesAntes: 3, title: "Escolher as alianças", description: "Encomendem com folga: gravação e ajuste de tamanho levam semanas." },
  { mesesAntes: 3, title: "Definir lua de mel, passagens e documentos", description: "Confiram o passaporte e vacinas, se a viagem for para fora." },
  { mesesAntes: 2, title: "Lembrar quem ainda não confirmou presença", description: "Usem a fila de lembretes em Mensagens e fechem o número final." },
  { mesesAntes: 2, title: "Montar as mesas", description: "Sentem os convidados em Mesas e mandem o link para cada um achar o seu lugar." },
  { mesesAntes: 1, title: "Fazer a prova final do traje e do cabelo", description: "Marquem o teste de maquiagem e penteado com a mesma profissional do dia." },
  { mesesAntes: 1, title: "Confirmar todos os fornecedores", description: "Liguem para cada um, confirmem horário e endereço e deixem tudo por escrito." },
  { mesesAntes: 1, title: "Fechar o número final de convidados com o buffet", description: "Entreguem a lista de mesas e as restrições alimentares." },
  { mesesAntes: 0, title: "Combinar o horário de chegada de cada fornecedor", description: "Uma pessoa de confiança recebe cada um no local." },
];

/** Prazo da tarefa: a data do casamento menos os meses, nunca antes de hoje. Sem data do casamento, sem prazo. */
export function prazoDaTarefa(dataDoCasamento: Date | null, mesesAntes: number, hoje: Date): Date | null {
  if (!dataDoCasamento) return null;
  const prazo = new Date(Date.UTC(dataDoCasamento.getUTCFullYear(), dataDoCasamento.getUTCMonth() - mesesAntes, dataDoCasamento.getUTCDate()));
  const inicioDeHoje = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate()));
  return prazo < inicioDeHoje ? inicioDeHoje : prazo;
}

/** As tarefas que ainda não existem (pelo título), já com o prazo. */
export function tarefasParaCriar(existentes: readonly string[], dataDoCasamento: Date | null, hoje: Date) {
  const tem = new Set(existentes.map((t) => t.trim().toLowerCase()));
  return CHECKLIST_PRONTO.filter((t) => !tem.has(t.title.toLowerCase())).map((t) => ({ title: t.title, description: t.description, dueDate: prazoDaTarefa(dataDoCasamento, t.mesesAntes, hoje) }));
}
