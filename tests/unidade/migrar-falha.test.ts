import type pg from "pg";
import { expect, it } from "vitest";
import { migrar } from "../../src/banco/migrar.ts";

it("migração que falha com rollback quebrado propaga o erro dela e descarta a conexão", async () => {
  const erroDaMigracao = new Error("sintaxe inválida na migração");
  let descartada: unknown;
  const cliente = {
    async query(sql: string) {
      if (sql === "select nome from migracoes") return { rows: [] };
      if (sql === "rollback" || sql.startsWith("select pg_advisory_unlock")) throw new Error("conexão perdida");
      if (sql.startsWith("create table") && sql.includes("contas")) throw erroDaMigracao;
      return { rows: [] };
    },
    release(destruir?: unknown) {
      descartada = destruir;
    },
  };
  const pool = { connect: async () => cliente } as unknown as pg.Pool;

  await expect(migrar(pool)).rejects.toBe(erroDaMigracao);
  expect(descartada).toBe(true);
});
