import type pg from "pg";
import type { StatusDoIngresso } from "./status.ts";

export interface IngressoDaConta {
  codigo: string;
  status: StatusDoIngresso;
  eventoId: number;
  eventoNome: string;
}

export async function listarDaConta(pool: pg.Pool, contaId: number): Promise<IngressoDaConta[]> {
  const { rows } = await pool.query<IngressoDaConta>(
    `select i.codigo, i.status, e.id::integer as "eventoId", e.nome as "eventoNome"
       from ingressos i join eventos e on e.id = i.evento_id
      where i.conta_id = $1
      order by i.criado_em desc, i.id desc`,
    [contaId],
  );
  return rows;
}
