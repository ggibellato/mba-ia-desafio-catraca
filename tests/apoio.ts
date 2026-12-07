import type pg from "pg";
import { migrar } from "../src/banco/migrar.ts";
import { criarPool } from "../src/banco/pool.ts";

export function esperar(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, Math.max(0, ms)));
}

export function urlDoBanco(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida: rode os testes com npm run gates");
  return url;
}

export async function poolMigrado(): Promise<pg.Pool> {
  const pool = criarPool(urlDoBanco());
  await migrar(pool);
  return pool;
}

export async function linhaDoEvento(pool: pg.Pool, id: number): Promise<Record<string, unknown>> {
  const { rows } = await pool.query("select * from eventos where id = $1", [id]);
  if (!rows[0]) throw new Error(`evento ${id} não existe`);
  return rows[0];
}

export async function contarEventosComNome(pool: pg.Pool, nome: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>("select count(*)::integer as n from eventos where nome = $1", [nome]);
  return rows[0]!.n;
}

export async function vagasOcupadas(pool: pg.Pool, eventoId: number): Promise<number> {
  const { rows } = await pool.query<{ vagas: number }>("select vagas_ocupadas as vagas from eventos where id = $1", [
    eventoId,
  ]);
  return rows[0]!.vagas;
}

export async function contarIngressos(pool: pg.Pool, eventoId: number): Promise<number> {
  const { rows } = await pool.query<{ n: number }>("select count(*)::integer as n from ingressos where evento_id = $1", [
    eventoId,
  ]);
  return rows[0]!.n;
}

export async function contarContasComEmail(pool: pg.Pool, email: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>("select count(*)::integer as n from contas where lower(email) = lower($1)", [
    email,
  ]);
  return rows[0]!.n;
}

// Quantos ingressos do evento há em cada status, só com os status presentes.
export async function statusDoEvento(pool: pg.Pool, eventoId: number): Promise<Record<string, number>> {
  const { rows } = await pool.query<{ status: string; n: number }>(
    "select status, count(*)::integer as n from ingressos where evento_id = $1 group by status order by status",
    [eventoId],
  );
  return Object.fromEntries(rows.map(({ status, n }) => [status, n]));
}

export async function ingressosEVagas(pool: pg.Pool, eventoId: number): Promise<{ ingressos: number; vagasOcupadas: number }> {
  return { ingressos: await contarIngressos(pool, eventoId), vagasOcupadas: await vagasOcupadas(pool, eventoId) };
}
