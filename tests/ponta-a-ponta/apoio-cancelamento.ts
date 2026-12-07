import type pg from "pg";
import { expect } from "vitest";
import { statusDoEvento } from "../apoio.ts";

export const PRAZO_DA_PROPAGACAO_MS = 10_000;
// Com o fator 0,1, o gateway responde a um cartão final 0003 em até 3,95 s depois da compra.
export const TEMPO_DO_GATEWAY_LENTO_MS = 4500;

// Espera, por sondagem curta, o evento ficar sem nenhum ingresso pendente ou confirmado.
export async function esperarSemValidos(pool: pg.Pool, eventoId: number, limiteMs: number): Promise<void> {
  await expect
    .poll(
      async () => {
        const contagem = await statusDoEvento(pool, eventoId);
        return (contagem.pending ?? 0) + (contagem.confirmed ?? 0);
      },
      { timeout: limiteMs, interval: 100 },
    )
    .toBe(0);
}
