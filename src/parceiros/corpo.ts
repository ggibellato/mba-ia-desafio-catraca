import { emailValido } from "../contas/email.ts";
import { temDezesseisDigitos } from "../ingressos/cartao.ts";

export interface PedidoDeCompra {
  buyerEmail: string;
  cardNumber: string;
}

function tipoDeMidia(contentType: string | undefined): string {
  return (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
}

function lerJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

// O corpo chega como texto (o plugin da API não usa os leitores do Fastify): qualquer corpo que
// não seja um objeto JSON com os dois campos válidos é corpo inválido, e a rota responde 422.
export function lerPedidoDeCompra(contentType: string | undefined, texto: string | undefined): PedidoDeCompra | null {
  if (tipoDeMidia(contentType) !== "application/json" || !texto) return null;
  const corpo = lerJson(texto);
  if (typeof corpo !== "object" || corpo === null || Array.isArray(corpo)) return null;
  const { buyerEmail, cardNumber } = corpo as Record<string, unknown>;
  if (typeof buyerEmail !== "string" || typeof cardNumber !== "string") return null;
  if (!emailValido(buyerEmail) || !temDezesseisDigitos(cardNumber)) return null;
  return { buyerEmail, cardNumber };
}
