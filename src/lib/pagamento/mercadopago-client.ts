"use client";

import { somenteDigitos } from "../formatacao/telefone.ts";

/**
 * Tokenização de cartão no navegador via SDK oficial do Mercado Pago (MercadoPago.js v2).
 * Os dados do cartão vão direto do navegador para o Mercado Pago: nosso servidor recebe
 * apenas o token de uso único, o que reduz drasticamente o escopo PCI-DSS.
 */

interface InstanciaDoMercadoPago {
  createCardToken(data: {
    cardNumber: string;
    cardholderName: string;
    cardExpirationMonth: string;
    cardExpirationYear: string;
    securityCode: string;
    identificationType?: string;
    identificationNumber?: string;
  }): Promise<{ id: string }>;
  getPaymentMethods(params: { bin: string }): Promise<{ results: { id: string; name: string }[] }>;
}

declare global {
  interface Window {
    MercadoPago?: new (publicKey: string, options?: { locale?: string }) => InstanciaDoMercadoPago;
  }
}

const URL_DO_SDK = "https://sdk.mercadopago.com/js/v2";
let promessaDoSdk: Promise<void> | null = null;
const instanciasPorChave = new Map<string, InstanciaDoMercadoPago>();

function carregarSdk(): Promise<void> {
  if (window.MercadoPago) return Promise.resolve();
  if (!promessaDoSdk) {
    promessaDoSdk = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = URL_DO_SDK;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        promessaDoSdk = null;
        reject(new Error("Não foi possível carregar o Mercado Pago."));
      };
      document.head.appendChild(script);
    });
  }
  return promessaDoSdk;
}

async function obterInstancia(chaveDoCasal?: string): Promise<InstanciaDoMercadoPago> {
  // Casal com a conta do Mercado Pago conectada: o cartão é validado com a chave pública DELE (a mesma conta que recebe o pagamento).
  // Senão, a do Aceito. Aceita também NEXT_PUBLIC_MP_PUBLIC_KEY, o nome usado na Vercel do projeto (cada acesso precisa ser literal para o Next embutir no build).
  const publicKey = chaveDoCasal || process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || process.env.NEXT_PUBLIC_MP_PUBLIC_KEY;
  if (!publicKey) throw new Error("Pagamento com cartão indisponível no momento.");
  await carregarSdk();
  if (!window.MercadoPago) throw new Error("Não foi possível carregar o Mercado Pago.");
  let instancia = instanciasPorChave.get(publicKey);
  if (!instancia) {
    instancia = new window.MercadoPago(publicKey, { locale: "pt-BR" });
    instanciasPorChave.set(publicKey, instancia);
  }
  return instancia;
}

export async function tokenizarCartao(input: {
  cardNumber: string;
  cardholderName: string;
  cardExpiry: string; // "MM/AA" ou "MM/AAAA"
  securityCode: string;
  /** Chave pública do casal, quando ele conectou a conta do Mercado Pago. */
  publicKey?: string;
}): Promise<{ token: string; paymentMethodId: string }> {
  const mp = await obterInstancia(input.publicKey);
  const cardNumber = somenteDigitos(input.cardNumber);
  const [month = "", yearRaw = ""] = input.cardExpiry.split("/").map((p) => p.trim());
  const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;

  const methods = await mp.getPaymentMethods({ bin: cardNumber.slice(0, 8) });
  const paymentMethodId = methods.results?.[0]?.id;
  if (!paymentMethodId) throw new Error("Bandeira do cartão não reconhecida.");

  const { id } = await mp.createCardToken({
    cardNumber,
    cardholderName: input.cardholderName.trim().toUpperCase(),
    cardExpirationMonth: month.padStart(2, "0"),
    cardExpirationYear: year,
    securityCode: somenteDigitos(input.securityCode),
  });

  return { token: id, paymentMethodId };
}
