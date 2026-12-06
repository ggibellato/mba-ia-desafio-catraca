import { expect, it } from "vitest";
import {
  estaNoFuturo,
  formatarDataHora,
  lerDataHora,
  paraCampoDataHora,
  paraIsoComFuso,
} from "../../src/eventos/datas.ts";

const agora = new Date("2026-12-05T12:00:00-03:00");

it("lê o valor do campo datetime-local no fuso -03:00", () => {
  expect(lerDataHora("2026-12-06T20:00")?.toISOString()).toBe("2026-12-06T23:00:00.000Z");
});

it.each(["", "2026-12-06", "2026-12-06 20:00", "2026-02-30T10:00", "2026-12-06T25:00", "amanhã"])(
  "recusa %s",
  (texto) => {
    expect(lerDataHora(texto)).toBeNull();
  },
);

it("exibe DD/MM/AAAA HH:MM no mesmo fuso", () => {
  expect(formatarDataHora(new Date("2026-12-06T23:00:00Z"))).toBe("06/12/2026 20:00");
});

it("devolve o valor do campo para preencher o formulário de edição", () => {
  expect(paraCampoDataHora(new Date("2026-12-06T23:00:00Z"))).toBe("2026-12-06T20:00");
});

it("no futuro é estritamente depois do relógio recebido", () => {
  expect(estaNoFuturo(new Date(agora.getTime() + 60_000), agora)).toBe(true);
  expect(estaNoFuturo(agora, agora)).toBe(false);
  expect(estaNoFuturo(new Date(agora.getTime() - 60_000), agora)).toBe(false);
});

it("devolve a data com o deslocamento do fuso, como o startsAt da API", () => {
  const instante = lerDataHora("2026-12-05T21:00");
  expect(instante && paraIsoComFuso(instante)).toBe("2026-12-05T21:00:00-03:00");
});

it("perto da meia-noite UTC, o dia é o do fuso", () => {
  expect(paraIsoComFuso(new Date("2026-12-06T01:30:45Z"))).toBe("2026-12-05T22:30:45-03:00");
});
