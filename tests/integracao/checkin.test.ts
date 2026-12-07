import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fazerCheckin } from "../../src/checkin/checkin.ts";
import { cancelar } from "../../src/eventos/repositorio.ts";
import type { StatusDoIngresso } from "../../src/ingressos/status.ts";
import {
  bancoComSeed,
  type Contas,
  eventoPublicado,
  ingressoNoBanco,
  linhaDoIngresso,
} from "./apoio-ingressos.ts";

let pool: pg.Pool;
let contas: Contas;

beforeAll(async () => {
  ({ pool, contas } = await bancoComSeed());
});
afterAll(() => pool.end());

const ingresso = (eventoId: number, status?: StatusDoIngresso, checkedIn?: boolean) =>
  ingressoNoBanco(pool, eventoId, status, checkedIn);
const linha = (id: number) => linhaDoIngresso(pool, id);
const checkin = async (eventoId: number, codigo: string) => (await fazerCheckin(pool, eventoId, codigo)).resultado;

const evento = () => eventoPublicado(pool, contas.organizador, 50);

describe("fazerCheckin na ordem de R10", () => {
  it("código inexistente, vazio ou de outro evento → invalido, sem mudar nada", async () => {
    const eventoId = await evento();
    const outro = await ingresso(await evento());
    expect(await checkin(eventoId, "ZZZZZZZZ")).toBe("invalido");
    expect(await checkin(eventoId, "")).toBe("invalido");
    expect(await checkin(eventoId, "   ")).toBe("invalido");
    expect(await checkin(eventoId, outro.codigo)).toBe("invalido");
    expect(await linha(outro.id)).toEqual({ status: "confirmed", checked_in: false });
  });

  it("evento cancelado: confirmado → evento_cancelado; código de outro evento → invalido", async () => {
    const eventoId = await evento();
    const confirmado = await ingresso(eventoId);
    const usado = await ingresso(eventoId, "confirmed", true);
    const deOutro = await ingresso(await evento());
    await cancelar(pool, eventoId, contas.organizador);

    expect(await checkin(eventoId, confirmado.codigo)).toBe("evento_cancelado");
    expect(await checkin(eventoId, usado.codigo)).toBe("evento_cancelado");
    expect(await checkin(eventoId, deOutro.codigo)).toBe("invalido");
    expect(await linha(confirmado.id)).toEqual({ status: "confirmed", checked_in: false });
    expect(await linha(deOutro.id)).toEqual({ status: "confirmed", checked_in: false });
  });

  it.each(["pending", "declined", "cancelled", "refunded"] as const)("status %s → nao_confirmado", async (status) => {
    const eventoId = await evento();
    const naoConfirmado = await ingresso(eventoId, status);
    expect(await checkin(eventoId, naoConfirmado.codigo)).toBe("nao_confirmado");
    expect(await linha(naoConfirmado.id)).toEqual({ status, checked_in: false });
  });

  it("confirmado → liberado, depois ja_utilizado; só o liberado marca checked_in e o status fica confirmed (X-F05-F07-1)", async () => {
    const eventoId = await evento();
    const confirmado = await ingresso(eventoId);
    expect(await checkin(eventoId, confirmado.codigo)).toBe("liberado");
    expect(await linha(confirmado.id)).toEqual({ status: "confirmed", checked_in: true });
    expect(await checkin(eventoId, confirmado.codigo)).toBe("ja_utilizado");
    expect(await linha(confirmado.id)).toEqual({ status: "confirmed", checked_in: true });
  });

  it("código em minúsculas e com espaços nas pontas é achado", async () => {
    const eventoId = await evento();
    const confirmado = await ingresso(eventoId);
    expect(await checkin(eventoId, `  ${confirmado.codigo.toLowerCase()} `)).toBe("liberado");
  });
});

describe("simultaneidade", () => {
  it("dois check-ins simultâneos do mesmo código: exatamente um liberado e um ja_utilizado (FR-004)", async () => {
    const eventoId = await evento();
    const ingressos = await Promise.all(Array.from({ length: 10 }, () => ingresso(eventoId)));
    for (const { id, codigo } of ingressos) {
      const resultados = await Promise.all([checkin(eventoId, codigo), checkin(eventoId, codigo)]);
      expect(resultados.sort()).toEqual(["ja_utilizado", "liberado"]);
      expect((await linha(id)).checked_in).toBe(true);
    }
  });

  async function cancelamentoAberto(eventoId: number): Promise<pg.PoolClient> {
    const cliente = await pool.connect();
    await cliente.query("begin");
    await cliente.query("update eventos set status = 'cancelado', cancelado_em = now() where id = $1", [eventoId]);
    return cliente;
  }

  const esperou = (promessa: Promise<unknown>, ms: number) =>
    Promise.race([promessa.then(() => false), new Promise<boolean>((resolver) => setTimeout(() => resolver(true), ms))]);

  it.each([
    ["commit", "evento_cancelado", false],
    ["rollback", "liberado", true],
  ] as const)("check-in durante um cancelamento ainda aberto espera; depois do %s → %s", async (fim, esperado, marcado) => {
    const eventoId = await evento();
    const confirmado = await ingresso(eventoId);
    const cliente = await cancelamentoAberto(eventoId);
    try {
      const emAndamento = fazerCheckin(pool, eventoId, confirmado.codigo);
      expect(await esperou(emAndamento, 300)).toBe(true);
      await cliente.query(fim);
      expect(await emAndamento).toEqual({
        resultado: esperado,
        statusDoEvento: fim === "commit" ? "cancelado" : "publicado",
      });
      expect((await linha(confirmado.id)).checked_in).toBe(marcado);
    } finally {
      cliente.release();
    }
  });
});
