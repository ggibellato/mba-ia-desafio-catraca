import type pg from "pg";
import { STATUS_QUE_PERMITEM, type StatusDoEvento } from "./acoes.ts";

export type { StatusDoEvento };

export interface DadosEvento {
  nome: string;
  inicio: Date;
  local: string;
  lotacao: number;
  preco: number;
}

export interface Evento extends DadosEvento {
  id: number;
  organizadorId: number;
  status: StatusDoEvento;
  canceladoEm: Date | null;
  vagasOcupadas: number;
}

const ID_DO_EVENTO = /^\d{1,15}$/;

export function lerIdDoEvento(texto: string): number | null {
  return ID_DO_EVENTO.test(texto) ? Number(texto) : null;
}

const COLUNAS = `id::integer as id, organizador_id::integer as "organizadorId", nome, inicio, local, lotacao, preco,
  status, cancelado_em as "canceladoEm", vagas_ocupadas as "vagasOcupadas"`;

export async function criar(pool: pg.Pool, organizadorId: number, dados: DadosEvento): Promise<Evento> {
  const { rows } = await pool.query<Evento>(
    `insert into eventos (organizador_id, nome, inicio, local, lotacao, preco)
     values ($1, $2, $3, $4, $5, $6) returning ${COLUNAS}`,
    [organizadorId, dados.nome, dados.inicio, dados.local, dados.lotacao, dados.preco],
  );
  const evento = rows[0];
  if (!evento) throw new Error("insert em eventos não devolveu a linha criada");
  return evento;
}

export async function listarDoOrganizador(pool: pg.Pool, organizadorId: number): Promise<Evento[]> {
  const { rows } = await pool.query<Evento>(
    `select ${COLUNAS} from eventos where organizador_id = $1 order by inicio, id`,
    [organizadorId],
  );
  return rows;
}

export async function listarAVenda(pool: pg.Pool): Promise<Evento[]> {
  const { rows } = await pool.query<Evento>(`select ${COLUNAS} from eventos where status = 'publicado' order by inicio, id`);
  return rows;
}

export async function buscarPorId(pool: pg.Pool, id: number): Promise<Evento | null> {
  const { rows } = await pool.query<Evento>(`select ${COLUNAS} from eventos where id = $1`, [id]);
  return rows[0] ?? null;
}

export async function buscarDoOrganizador(pool: pg.Pool, id: number, organizadorId: number): Promise<Evento | null> {
  const { rows } = await pool.query<Evento>(`select ${COLUNAS} from eventos where id = $1 and organizador_id = $2`, [
    id,
    organizadorId,
  ]);
  return rows[0] ?? null;
}

async function alterou(pool: pg.Pool, sql: string, parametros: unknown[]): Promise<boolean> {
  const { rowCount } = await pool.query(sql, parametros);
  return rowCount === 1;
}

// $3 é sempre a lista de status em que a ação é permitida (acoes.ts); o filtro no
// próprio UPDATE fecha a corrida entre ler o evento e alterá-lo.
const DO_ORGANIZADOR_E_PERMITIDO = "id = $1 and organizador_id = $2 and status = any($3::text[])";

export function publicar(pool: pg.Pool, id: number, organizadorId: number): Promise<boolean> {
  return alterou(pool, `update eventos set status = 'publicado' where ${DO_ORGANIZADOR_E_PERMITIDO}`, [
    id,
    organizadorId,
    STATUS_QUE_PERMITEM.publicar,
  ]);
}

export function editar(pool: pg.Pool, id: number, organizadorId: number, dados: DadosEvento): Promise<boolean> {
  return alterou(
    pool,
    `update eventos set nome = $4, inicio = $5, local = $6, lotacao = $7, preco = $8
      where ${DO_ORGANIZADOR_E_PERMITIDO} and vagas_ocupadas <= $7`,
    [id, organizadorId, STATUS_QUE_PERMITEM.editar, dados.nome, dados.inicio, dados.local, dados.lotacao, dados.preco],
  );
}

export function cancelar(pool: pg.Pool, id: number, organizadorId: number): Promise<boolean> {
  return alterou(
    pool,
    `update eventos set status = 'cancelado', cancelado_em = now() where ${DO_ORGANIZADOR_E_PERMITIDO}`,
    [id, organizadorId, STATUS_QUE_PERMITEM.cancelar],
  );
}
