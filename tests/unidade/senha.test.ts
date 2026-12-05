import { expect, it } from "vitest";
import { conferirSenha, gerarHash } from "../../src/contas/senha.ts";

it("o hash confere a senha certa, recusa a errada e não contém a senha", async () => {
  const hash = await gerarHash("minha-senha-secreta");

  expect(hash).toMatch(/^scrypt\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  expect(hash).not.toContain("minha-senha-secreta");
  expect(await conferirSenha("minha-senha-secreta", hash)).toBe(true);
  expect(await conferirSenha("outra-senha", hash)).toBe(false);
});

it("duas contas com a mesma senha têm hashes diferentes", async () => {
  expect(await gerarHash("mesma")).not.toBe(await gerarHash("mesma"));
});
