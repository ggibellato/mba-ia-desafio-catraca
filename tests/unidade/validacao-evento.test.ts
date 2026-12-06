import { describe, expect, it } from "vitest";
import { validarEvento } from "../../src/eventos/validacao.ts";

const agora = new Date("2026-12-05T12:00:00-03:00");
const valido = { nome: "Jazz no Porão", inicio: "2026-12-06T20:00", local: "Bar do Zé", lotacao: "2", preco: "100,00" };

it("formulário válido devolve os dados prontos para gravar", () => {
  const resultado = validarEvento({ ...valido, nome: "  Jazz no Porão  " }, agora);

  expect(resultado).toEqual({
    ok: true,
    dados: {
      nome: "Jazz no Porão",
      inicio: new Date("2026-12-06T23:00:00Z"),
      local: "Bar do Zé",
      lotacao: 2,
      preco: 10000,
    },
  });
});

describe("cada campo inválido recebe a mensagem dele e os valores voltam como digitados", () => {
  it.each([
    ["nome", "", "Campo obrigatório"],
    ["nome", "   ", "Campo obrigatório"],
    ["local", "", "Campo obrigatório"],
    ["inicio", "", "Campo obrigatório"],
    ["inicio", "amanhã", "Data e hora inválidas"],
    ["inicio", "2026-12-04T20:00", "A data de início precisa estar no futuro"],
    ["lotacao", "", "Campo obrigatório"],
    ["lotacao", "0", "A lotação precisa ser um número inteiro maior ou igual a 1"],
    ["lotacao", "2.5", "A lotação precisa ser um número inteiro maior ou igual a 1"],
    ["lotacao", "abc", "A lotação precisa ser um número inteiro maior ou igual a 1"],
    ["lotacao", "-1", "A lotação precisa ser um número inteiro maior ou igual a 1"],
    ["lotacao", "99999999999", "A lotação precisa ser um número inteiro maior ou igual a 1"],
    ["preco", "", "Campo obrigatório"],
    ["preco", "abc", "Preço inválido: use reais, como 100,00"],
    ["preco", "99999999999", "Preço inválido: use reais, como 100,00"],
    ["preco", "0", "O preço precisa ser maior que zero"],
    ["preco", "-5", "O preço precisa ser maior que zero"],
  ])("%s = %j → %s", (campo, valor, mensagem) => {
    const formulario = { ...valido, [campo]: valor };
    const resultado = validarEvento(formulario, agora);

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erros).toEqual({ [campo]: mensagem });
    expect(resultado.valores[campo as keyof typeof valido]).toBe(valor.trim());
  });
});

it("campos ausentes contam como vazios", () => {
  const resultado = validarEvento({}, agora);

  expect(resultado.ok).toBe(false);
  if (resultado.ok) return;
  expect(Object.keys(resultado.erros).sort()).toEqual(["inicio", "local", "lotacao", "nome", "preco"]);
});

it("lotação menor que as vagas ocupadas é recusada, com o número delas", () => {
  expect(validarEvento({ ...valido, lotacao: "1" }, agora, 2)).toMatchObject({
    ok: false,
    erros: { lotacao: "A lotação não pode ser menor que as vagas ocupadas (2)" },
  });
  expect(validarEvento({ ...valido, lotacao: "2" }, agora, 2).ok).toBe(true);
});
