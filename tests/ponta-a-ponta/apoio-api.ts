import { expect } from "vitest";
import { idDoEvento, lerIdDoIngresso } from "../../src/parceiros/ids.ts";
import { CHAVE_PARCEIRO_SEED } from "../../src/seed.ts";

export { idDoEvento as idNaApi, idDoIngresso } from "../../src/parceiros/ids.ts";

export const CHAVE = CHAVE_PARCEIRO_SEED.chave;

export interface RespostaDaApi {
  status: number;
  tipo: string;
  corpo: unknown;
}

interface OpcoesDaChamada {
  metodo?: string;
  chave?: string | null;
  corpo?: string;
  contentType?: string | null;
}

// Chama a API com a chave da seed, salvo quando o teste pede outra (ou nenhuma, com null).
export async function chamarApi(base: string, caminho: string, opcoes: OpcoesDaChamada = {}): Promise<RespostaDaApi> {
  const { metodo = "GET", chave = CHAVE, corpo, contentType = "application/json" } = opcoes;
  const headers: Record<string, string> = {};
  if (chave !== null) headers["x-api-key"] = chave;
  if (corpo !== undefined && contentType !== null) headers["content-type"] = contentType;
  const resposta = await fetch(base + caminho, { method: metodo, headers, body: corpo });
  const texto = await resposta.text();
  return { status: resposta.status, tipo: resposta.headers.get("content-type") ?? "", corpo: texto ? JSON.parse(texto) : null };
}

export function comprarPelaApi(
  base: string,
  eventoId: number,
  cartao: string,
  email = "comprador@example.com",
): Promise<RespostaDaApi> {
  return chamarApi(base, `/api/partner/events/${idDoEvento(eventoId)}/purchases`, {
    metodo: "POST",
    corpo: JSON.stringify({ buyerEmail: email, cardNumber: cartao }),
  });
}

export async function listarPelaApi(base: string): Promise<Record<string, unknown>[]> {
  const { status, corpo } = await chamarApi(base, "/api/partner/events");
  if (status !== 200) throw new Error(`listagem respondeu ${status}`);
  return corpo as Record<string, unknown>[];
}

export async function eventoNaListagem(base: string, eventoId: number): Promise<Record<string, unknown> | undefined> {
  return (await listarPelaApi(base)).find((item) => item.id === idDoEvento(eventoId));
}

export async function statusNaApi(base: string, ticketId: string): Promise<unknown> {
  const { corpo } = await chamarApi(base, `/api/partner/tickets/${ticketId}`);
  return (corpo as { status?: unknown } | null)?.status;
}

export async function esperarStatusNaApi(base: string, ticketId: string, status: string, limiteMs: number) {
  await expect.poll(() => statusNaApi(base, ticketId), { timeout: limiteMs, interval: 100 }).toBe(status);
}

export function ticketIdDe(resposta: RespostaDaApi): string {
  const ticketId = (resposta.corpo as { ticketId?: unknown } | null)?.ticketId;
  if (typeof ticketId !== "string") throw new Error(`compra respondeu ${resposta.status} sem ticketId`);
  return ticketId;
}

// O número do ingresso no banco, a partir do ticketId devolvido pela API.
export function numeroDoIngresso(ticketId: string): number {
  const numero = lerIdDoIngresso(ticketId);
  if (numero === null) throw new Error(`ticketId fora do formato: ${ticketId}`);
  return numero;
}
