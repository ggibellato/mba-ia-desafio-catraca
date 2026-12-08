import { describe, expect, it } from "vitest";
import { type Contagens, montarPainel } from "../../src/painel/painel.ts";

const contagens = (mudancas: Partial<Contagens> = {}): Contagens => ({
  status: "publicado",
  lotacao: 10,
  confirmados: 3,
  pendentes: 2,
  checkins: 1,
  receita: 35000,
  estornados: 1,
  ...mudancas,
});

describe("montarPainel (R05, R12)", () => {
  it("Vagas disponíveis é a lotação menos pendentes e confirmados", () => {
    expect(montarPainel(contagens())).toEqual({
      confirmados: 3,
      pendentes: 2,
      checkins: 1,
      vagasDisponiveis: 5,
      receita: "R$ 350,00",
      estornados: 1,
    });
  });

  it("em evento cancelado, Vagas disponíveis é 0", () => {
    expect(montarPainel(contagens({ status: "cancelado" })).vagasDisponiveis).toBe(0);
  });

  it.each([
    [0, "R$ 0,00"],
    [5050, "R$ 50,50"],
    [35000, "R$ 350,00"],
    [150000, "R$ 1.500,00"],
  ])("receita %i centavos → %s", (receita, texto) => {
    expect(montarPainel(contagens({ receita })).receita).toBe(texto);
  });
});
