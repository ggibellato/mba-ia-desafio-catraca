import type pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarConta, EmailEmUso } from "../../src/contas/repositorio.ts";
import { poolMigrado } from "../apoio.ts";
import { emailNovo } from "../ponta-a-ponta/apoio-http.ts";

let pool: pg.Pool;
beforeAll(async () => {
  pool = await poolMigrado();
});
afterAll(() => pool.end());

it("o cadastro grava a conta como participante e a senha só como hash scrypt", async () => {
  const email = emailNovo();
  const conta = await criarConta(pool, { nome: "Ana", email, senha: "senha-da-ana" }, "participante");

  expect(conta).toMatchObject({ nome: "Ana", email, papel: "participante" });
  const { rows } = await pool.query("select papel, senha_hash from contas where id = $1", [conta.id]);
  expect(rows[0].papel).toBe("participante");
  expect(rows[0].senha_hash).toMatch(/^scrypt\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  expect(rows[0].senha_hash).not.toContain("senha-da-ana");
});

it("o mesmo e-mail com outras maiúsculas é recusado", async () => {
  const email = emailNovo();
  await criarConta(pool, { nome: "Bia", email, senha: "x" }, "participante");

  await expect(criarConta(pool, { nome: "Outra", email: email.toUpperCase(), senha: "y" }, "participante")).rejects.toBeInstanceOf(
    EmailEmUso,
  );
});
