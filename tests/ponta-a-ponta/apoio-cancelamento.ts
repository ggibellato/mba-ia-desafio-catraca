import type pg from "pg";
import { expect } from "vitest";

// Quantos ingressos do evento há em cada status, só com os status presentes.
export async function statusDoEvento(pool: pg.Pool, eventoId: number): Promise<Record<string, number>> {
  const { rows } = await pool.query<{ status: string; n: number }>(
    "select status, count(*)::integer as n from ingressos where evento_id = $1 group by status order by status",
    [eventoId],
  );
  return Object.fromEntries(rows.map(({ status, n }) => [status, n]));
}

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
