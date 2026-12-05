import type pg from "pg";
import { migrar } from "../src/banco/migrar.ts";
import { criarPool } from "../src/banco/pool.ts";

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
