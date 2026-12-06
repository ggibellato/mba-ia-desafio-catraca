import type pg from "pg";

export type StatusDoEvento = "rascunho" | "publicado" | "cancelado";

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

export function publicar(pool: pg.Pool, id: number, organizadorId: number): Promise<boolean> {
  return alterou(
    pool,
    "update eventos set status = 'publicado' where id = $1 and organizador_id = $2 and status = 'rascunho'",
    [id, organizadorId],
  );
}

export function editar(pool: pg.Pool, id: number, organizadorId: number, dados: DadosEvento): Promise<boolean> {
  return alterou(
    pool,
    `update eventos set nome = $3, inicio = $4, local = $5, lotacao = $6, preco = $7
      where id = $1 and organizador_id = $2 and status <> 'cancelado' and vagas_ocupadas <= $6`,
    [id, organizadorId, dados.nome, dados.inicio, dados.local, dados.lotacao, dados.preco],
  );
}

export function cancelar(pool: pg.Pool, id: number, organizadorId: number): Promise<boolean> {
  return alterou(
    pool,
    `update eventos set status = 'cancelado', cancelado_em = now()
      where id = $1 and organizador_id = $2 and status = 'publicado'`,
    [id, organizadorId],
  );
}
