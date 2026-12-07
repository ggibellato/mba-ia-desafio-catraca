import type pg from "pg";
import type { AoFalhar } from "../banco/laco-periodico.ts";
import { emTransacao } from "../banco/transacao.ts";

const LOTE = 50;

// Propaga o cancelamento de um evento aos ingressos: confirmados viram refunded, pendentes viram cancelled,
// e as vagas ocupadas caem do mesmo número, na mesma transação. Trava o evento antes dos ingressos, a mesma
// ordem da compra e do laço do gateway; os demais status nunca mudam, então rodar de novo não muda nada.
export function propagarCancelamento(pool: pg.Pool, eventoId: number): Promise<number> {
  return emTransacao(pool, async (cliente) => {
    const evento = await cliente.query("select 1 from eventos where id = $1 and status = 'cancelado' for update", [eventoId]);
    if (evento.rowCount === 0) return 0;
    const { rowCount } = await cliente.query(
      `update ingressos set status = case status when 'confirmed' then 'refunded' else 'cancelled' end
        where evento_id = $1 and status in ('pending', 'confirmed')`,
      [eventoId],
    );
    const mudados = rowCount ?? 0;
    if (mudados > 0) {
      await cliente.query("update eventos set vagas_ocupadas = vagas_ocupadas - $2 where id = $1", [eventoId, mudados]);
    }
    return mudados;
  });
}

// Uma volta: os eventos cancelados que ainda têm ingressos pendentes ou confirmados. O que falta propagar
// é derivado do banco, então um reinício só retoma; a falha num evento não impede os outros.
export async function propagarCancelamentosPendentes(pool: pg.Pool, aoFalhar: AoFalhar = console.error): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `select distinct e.id::integer as id from eventos e join ingressos i on i.evento_id = e.id
      where e.status = 'cancelado' and i.status in ('pending', 'confirmed')
      limit $1`,
    [LOTE],
  );
  let propagados = 0;
  for (const { id } of rows) {
    try {
      propagados += await propagarCancelamento(pool, id);
    } catch (erro) {
      aoFalhar(erro);
    }
  }
  return propagados;
}
