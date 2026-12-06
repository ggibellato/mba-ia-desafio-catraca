import { expect, it } from "vitest";
import { decidir } from "../../src/ingressos/gateway-simulado.ts";

const agora = new Date("2026-12-06T12:00:00Z");
const INICIO_DO_CARTAO = "400000000000";

function atrasoEmMs(final: string, sorteio: number, fatorAtraso = 1): number {
  const { respondeEm } = decidir(INICIO_DO_CARTAO + final, agora, { sortear: () => sorteio, fatorAtraso });
  return respondeEm.getTime() - agora.getTime();
}

it.each([
  ["0001", true],
  ["0003", true],
  ["0002", false],
  ["0004", false],
  ["0009", false],
])("o final %s aprova: %s", (final, aprova) => {
  expect(decidir(INICIO_DO_CARTAO + final, agora, { sortear: () => 0.5, fatorAtraso: 1 }).aprova).toBe(aprova);
});

it.each(["0001", "0002", "0009"])("o final %s responde entre 2 e 4,5 s", (final) => {
  expect(atrasoEmMs(final, 0)).toBe(2000);
  expect(atrasoEmMs(final, 1)).toBe(4500);
});

it.each(["0003", "0004"])("o final %s responde entre 30 e 39,5 s", (final) => {
  expect(atrasoEmMs(final, 0)).toBe(30_000);
  expect(atrasoEmMs(final, 1)).toBe(39_500);
});

it("o fator de atraso multiplica os extremos das duas faixas", () => {
  expect(atrasoEmMs("0001", 0, 0.1)).toBe(200);
  expect(atrasoEmMs("0001", 1, 0.1)).toBe(450);
  expect(atrasoEmMs("0003", 0, 0.1)).toBe(3000);
  expect(atrasoEmMs("0003", 1, 0.1)).toBe(3950);
});
