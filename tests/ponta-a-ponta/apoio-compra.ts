import { expect } from "vitest";
import { textoDe } from "./apoio-eventos.ts";
import { enviar } from "./apoio-http.ts";

export const CARTAO_APROVA_RAPIDO = "4000000000000001";
export const CARTAO_APROVA_LENTO = "4000000000000003";
export const CARTAO_RECUSA_RAPIDO = "4000000000000002";
export const CARTAO_RECUSA_LENTO = "4000000000000004";

export interface LinhaDeIngresso {
  eventoId: number;
  evento: string;
  status: string;
  codigo: string;
}

const LINHA = /<tr class="ingresso">\s*<td><a href="\/eventos\/(\d+)">([^<]*)<\/a><\/td>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>/g;

export function comprarPelaVitrine(
  base: string,
  cookie: string | undefined,
  eventoId: number | string,
  cartao = CARTAO_APROVA_LENTO,
): Promise<Response> {
  return enviar(base, `/eventos/${eventoId}/comprar`, { cartao }, cookie);
}

export async function meusIngressos(base: string, cookie: string): Promise<LinhaDeIngresso[]> {
  const { texto } = await textoDe(base, "/meus-ingressos", cookie);
  return [...texto.matchAll(LINHA)].map(([, eventoId, evento, status, codigo]) => ({
    eventoId: Number(eventoId),
    evento: evento!,
    status: status!,
    codigo: codigo!,
  }));
}

export async function esperarStatus(base: string, cookie: string, codigo: string, status: string, limiteMs: number) {
  await expect
    .poll(async () => (await meusIngressos(base, cookie)).find((linha) => linha.codigo === codigo)?.status, {
      timeout: limiteMs,
      interval: 100,
    })
    .toBe(status);
}

// Compra na vitrine com a sessão dada e devolve o código do ingresso novo, lido em "Meus ingressos".
export async function comprarECodigo(base: string, cookie: string, eventoId: number, cartao: string): Promise<string> {
  const antes = new Set((await meusIngressos(base, cookie)).map((ingresso) => ingresso.codigo));
  await comprarPelaVitrine(base, cookie, eventoId, cartao);
  const nova = (await meusIngressos(base, cookie)).find(
    (ingresso) => ingresso.eventoId === eventoId && !antes.has(ingresso.codigo),
  );
  if (!nova) throw new Error("a compra na vitrine não gerou ingresso");
  return nova.codigo;
}
