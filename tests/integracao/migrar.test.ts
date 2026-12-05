import { afterAll, expect, it } from "vitest";
import { migrar } from "../../src/banco/migrar.ts";
import { criarPool } from "../../src/banco/pool.ts";
import { urlDoBanco } from "../apoio.ts";

const pool = criarPool(urlDoBanco());
afterAll(() => pool.end());

it("aplicar as migrações duas vezes não falha e registra cada uma uma vez", async () => {
  await migrar(pool);
  const segundaVez = await migrar(pool);

  expect(segundaVez).toEqual([]);
  const { rows } = await pool.query<{ nome: string; vezes: number }>(
    "select nome, count(*)::int as vezes from migracoes group by nome",
  );
  expect(rows.map((linha) => linha.nome)).toContain("001_contas.sql");
  expect(rows.every((linha) => linha.vezes === 1)).toBe(true);
});
