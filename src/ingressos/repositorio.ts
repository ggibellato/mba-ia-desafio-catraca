import type pg from "pg";
import type { Ingresso } from "./compra.ts";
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

export type IngressoParaConsulta = Pick<Ingresso, "id" | "codigo" | "eventoId" | "status" | "checkedIn">;

export async function buscarIngressoPorId(pool: pg.Pool, id: number): Promise<IngressoParaConsulta | null> {
  const { rows } = await pool.query<IngressoParaConsulta>(
    `select id::integer as id, codigo, evento_id::integer as "eventoId", status, checked_in as "checkedIn"
       from ingressos where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}
