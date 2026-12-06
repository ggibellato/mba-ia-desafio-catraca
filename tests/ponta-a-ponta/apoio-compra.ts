import type pg from "pg";
import { expect } from "vitest";
import { textoDe } from "./apoio-eventos.ts";
import { cookieDaSessao, emailNovo, enviar } from "./apoio-http.ts";

export const CARTAO_APROVA_RAPIDO = "4000000000000001";
export const CARTAO_APROVA_LENTO = "4000000000000003";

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

export async function participanteNovo(base: string): Promise<string> {
  const resposta = await enviar(base, "/criar-conta", { nome: "Participante Novo", email: emailNovo(), senha: "senha-forte-1" });
  const cookie = cookieDaSessao(resposta);
  if (!cookie) throw new Error(`criar conta respondeu ${resposta.status} sem sessão`);
  return cookie;
}

export async function contarIngressos(pool: pg.Pool, eventoId: number): Promise<number> {
  const { rows } = await pool.query<{ n: number }>("select count(*)::integer as n from ingressos where evento_id = $1", [
    eventoId,
  ]);
  return rows[0]!.n;
}
