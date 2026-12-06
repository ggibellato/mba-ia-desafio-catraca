import { expect, it } from "vitest";
import { emailValido } from "../../src/contas/email.ts";

it.each(["ana@example.com", "carga7@example.com", "a.b+c@x.co"])("aceita %j", (email) => {
  expect(emailValido(email)).toBe(true);
});

it.each(["", "ana@", "@x.com", "ana@x", "ana @x.com", "a@@x.com"])("recusa %j", (email) => {
  expect(emailValido(email)).toBe(false);
});

it("aceita até 254 caracteres e recusa acima disso (limite da RFC 5321)", () => {
  const dominio = "@example.com";
  expect(emailValido("a".repeat(254 - dominio.length) + dominio)).toBe(true);
  expect(emailValido("a".repeat(255 - dominio.length) + dominio)).toBe(false);
});

it("recusa rápido um texto enorme e sem ponto válido (sem backtracking quadrático)", () => {
  const inicio = performance.now();
  expect(emailValido(`a@${".".repeat(1_000_000)} `)).toBe(false);
  expect(performance.now() - inicio).toBeLessThan(100);
});
