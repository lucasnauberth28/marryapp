// Lista pronta de presentes em dinheiro: ideias comuns de casamento, com valor em centavos. O casal edita ou exclui depois.

export interface PresentePronto {
  title: string;
  description: string;
  amountCents: number;
  /** Foto em public/presentes, ou null enquanto não existe. */
  imagem: string | null;
}

export const LISTA_PRONTA_DE_PRESENTES: readonly PresentePronto[] = [
  { title: "Cota da lua de mel", description: "Ajude vocês a começarem a viagem dos sonhos.", amountCents: 20000, imagem: "/presentes/cota-lua-de-mel.webp" },
  { title: "Jantar romântico na lua de mel", description: "Um jantar a dois, só para os dois.", amountCents: 35000, imagem: "/presentes/jantar-romantico.webp" },
  { title: "Passeio de barco na lua de mel", description: "Um passeio para lembrar para sempre.", amountCents: 25000, imagem: "/presentes/passeio-de-barco.webp" },
  { title: "Café da manhã na cama", description: "Para começar o primeiro dia de casados com calma.", amountCents: 10000, imagem: "/presentes/cafe-da-manha-na-cama.webp" },
  { title: "Noite no hotel da lua de mel", description: "Uma noite de hospedagem na viagem.", amountCents: 50000, imagem: "/presentes/noite-no-hotel.webp" },
  { title: "Jogo de panelas", description: "Para as primeiras receitas da casa nova.", amountCents: 30000, imagem: "/presentes/jogo-de-panelas.webp" },
  { title: "Jogo de cama", description: "Para o quarto dos dois.", amountCents: 25000, imagem: "/presentes/jogo-de-cama.webp" },
  { title: "Eletrodoméstico para a cozinha", description: "Uma ajuda para equipar a casa.", amountCents: 40000, imagem: "/presentes/eletrodomestico.webp" },
  { title: "Cota para a decoração da casa", description: "Para deixar o lar com a cara de vocês.", amountCents: 15000, imagem: "/presentes/decoracao-da-casa.webp" },
  { title: "Cota para a reforma ou mudança", description: "Para ajudar com a casa nova.", amountCents: 20000, imagem: "/presentes/reforma-ou-mudanca.webp" },
  { title: "Uma garrafa de vinho para o aniversário de casamento", description: "Para brindar o primeiro ano.", amountCents: 12000, imagem: "/presentes/vinho-aniversario.webp" },
  { title: "Presente surpresa", description: "Um valor livre, para vocês usarem no que quiserem.", amountCents: 10000, imagem: "/presentes/presente-surpresa.webp" },
];

/** O que ainda não está na lista do casal (pelo título, sem diferenciar maiúsculas). */
export function presentesParaCriar(existentes: readonly string[]): PresentePronto[] {
  const tem = new Set(existentes.map((t) => t.trim().toLowerCase()));
  return LISTA_PRONTA_DE_PRESENTES.filter((p) => !tem.has(p.title.toLowerCase()));
}
