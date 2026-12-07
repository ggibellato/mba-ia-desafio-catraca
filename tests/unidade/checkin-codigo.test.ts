import { expect, it } from "vitest";
import { normalizarCodigo } from "../../src/checkin/checkin.ts";
import { mensagemDoCheckin } from "../../src/checkin/mensagens.ts";

it("normaliza o código: sem espaços nas pontas e em maiúsculas", () => {
  expect(normalizarCodigo(" tc97rnpg ")).toBe("TC97RNPG");
  expect(normalizarCodigo("\tAbCd2345\n")).toBe("ABCD2345");
  expect(normalizarCodigo("")).toBe("");
  expect(normalizarCodigo("   ")).toBe("");
});

it("cada resultado tem o texto exato de R10", () => {
  expect(mensagemDoCheckin("invalido")).toBe("Ingresso inválido para este evento");
  expect(mensagemDoCheckin("evento_cancelado")).toBe("Evento cancelado");
  expect(mensagemDoCheckin("nao_confirmado")).toBe("Ingresso não confirmado");
  expect(mensagemDoCheckin("ja_utilizado")).toBe("Ingresso já utilizado");
  expect(mensagemDoCheckin("liberado")).toBe("Entrada liberada");
});
