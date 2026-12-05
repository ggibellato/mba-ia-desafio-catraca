import { describe, expect, it } from "vitest";
import { formatarPreco, lerPreco, paraCampoPreco } from "../../src/eventos/formato.ts";

describe("lerPreco", () => {
  it.each([
    ["100", 10000],
    ["100,5", 10050],
    ["100,00", 10000],
    ["100.00", 10000],
    ["0,99", 99],
    [" 25 ", 2500],
    ["0", 0],
    ["-5", -500],
  ])("%s vira %i centavos", (texto, centavos) => {
    expect(lerPreco(texto)).toBe(centavos);
  });

  it.each(["100,001", "abc", "", "1.000,00", "10,", ",50"])("%s é inválido", (texto) => {
    expect(lerPreco(texto)).toBeNull();
  });
});

describe("formatarPreco", () => {
  it.each([
    [10000, "R$ 100,00"],
    [123456, "R$ 1.234,56"],
    [5, "R$ 0,05"],
    [100000000, "R$ 1.000.000,00"],
  ])("%i centavos aparece como %s", (centavos, texto) => {
    expect(formatarPreco(centavos)).toBe(texto);
  });

  it("separa R$ do valor com espaço comum, não com espaço não separável", () => {
    expect(formatarPreco(35000)).not.toContain(" ");
    expect(formatarPreco(35000)).toBe("R$ 350,00");
  });
});

it("devolve o preço para o campo do formulário, que lerPreco lê de volta", () => {
  expect(paraCampoPreco(10000)).toBe("100,00");
  expect(paraCampoPreco(123456)).toBe("1234,56");
  expect(lerPreco(paraCampoPreco(123456))).toBe(123456);
});
