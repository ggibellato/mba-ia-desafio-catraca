import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cancelar } from "../../src/eventos/repositorio.ts";
import { calcularPainel } from "../../src/painel/painel.ts";
import { vagasOcupadas } from "../apoio.ts";
import { bancoComSeed, type Contas, eventoPublicado, ingressoNoBanco } from "./apoio-ingressos.ts";

let pool: pg.Pool;
let contas: Contas;

beforeAll(async () => {
  ({ pool, contas } = await bancoComSeed());
});
afterAll(() => pool.end());

const evento = (lotacao = 50) => eventoPublicado(pool, contas.organizador, lotacao);

describe("calcularPainel (R05, R12)", () => {
  it("cada status no seu número; Check-ins só de confirmados; recusados e cancelados em nenhum", async () => {
    const id = await evento(20);
    await ingressoNoBanco(pool, id, "confirmed");
    await ingressoNoBanco(pool, id, "confirmed", true);
    await ingressoNoBanco(pool, id, "pending");
    await ingressoNoBanco(pool, id, "declined");
    await ingressoNoBanco(pool, id, "cancelled");
    await ingressoNoBanco(pool, id, "refunded");
    await ingressoNoBanco(pool, id, "refunded", true);

    expect(await calcularPainel(pool, id)).toEqual({
      confirmados: 2,
      pendentes: 1,
      checkins: 1,
      vagasDisponiveis: 17,
      receita: "R$ 200,00",
      estornados: 2,
    });
  });

  it("a receita soma o preço pago em cada compra, só dos confirmados (R03)", async () => {
    const id = await evento();
    await ingressoNoBanco(pool, id, "confirmed", false, 10000);
    await ingressoNoBanco(pool, id, "confirmed", true, 10000);
    await ingressoNoBanco(pool, id, "confirmed", false, 15000);
    await ingressoNoBanco(pool, id, "pending", false, 15000);
    await ingressoNoBanco(pool, id, "refunded", false, 15000);
    await ingressoNoBanco(pool, id, "declined", false, 15000);

    expect((await calcularPainel(pool, id))?.receita).toBe("R$ 350,00");
  });

  it("receita acima do maior inteiro de 32 bits (dois ingressos de R$ 20.000.000,00)", async () => {
    const id = await evento();
    await ingressoNoBanco(pool, id, "confirmed", false, 2_000_000_000);
    await ingressoNoBanco(pool, id, "confirmed", false, 2_000_000_000);

    expect((await calcularPainel(pool, id))?.receita).toBe("R$ 40.000.000,00");
  });

  it("evento sem ingressos: zeros e Vagas disponíveis igual à lotação", async () => {
    const id = await evento(7);
    expect(await calcularPainel(pool, id)).toEqual({
      confirmados: 0,
      pendentes: 0,
      checkins: 0,
      vagasDisponiveis: 7,
      receita: "R$ 0,00",
      estornados: 0,
    });
  });

  // Só ingressos já fora de pending/confirmed: o laço da propagação, que roda nos testes de ponta a
  // ponta no mesmo banco, não tem o que mudar neste evento enquanto o teste lê o painel.
  it("evento cancelado: Vagas disponíveis 0 (R05)", async () => {
    const id = await evento(5);
    await ingressoNoBanco(pool, id, "refunded");
    await ingressoNoBanco(pool, id, "cancelled");
    expect(await cancelar(pool, id, contas.organizador)).toBe(true);

    expect(await calcularPainel(pool, id)).toMatchObject({ vagasDisponiveis: 0, estornados: 1, confirmados: 0 });
  });

  it("pendentes + confirmados batem com as vagas ocupadas do evento", async () => {
    const id = await evento(10);
    await ingressoNoBanco(pool, id, "confirmed");
    await ingressoNoBanco(pool, id, "pending");
    await ingressoNoBanco(pool, id, "declined");

    expect((await calcularPainel(pool, id))?.vagasDisponiveis).toBe(10 - (await vagasOcupadas(pool, id)));
  });

  it("evento inexistente → null", async () => {
    expect(await calcularPainel(pool, 999_999_999)).toBeNull();
  });
});
