import type pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { CHAVE_PARCEIRO_SEED, CONTAS_SEED, rodarSeed } from "../../src/seed.ts";
import { poolMigrado } from "../apoio.ts";

let pool: pg.Pool;
beforeAll(async () => {
  pool = await poolMigrado();
});
afterAll(() => pool.end());

it("rodar a seed duas vezes deixa dois organizadores, um participante e a chave de parceiro", async () => {
  await rodarSeed(pool);
  await rodarSeed(pool);

  const emails = CONTAS_SEED.map((conta) => conta.email);
  const { rows } = await pool.query<{ papel: string; total: number }>(
    "select papel, count(*)::int as total from contas where lower(email) = any($1) group by papel order by papel",
    [emails],
  );
  expect(rows).toEqual([
    { papel: "organizador", total: 2 },
    { papel: "participante", total: 1 },
  ]);
  const chaves = await pool.query("select nome from chaves_parceiro where chave = $1", [CHAVE_PARCEIRO_SEED.chave]);
  expect(chaves.rowCount).toBe(1);
});
