import type pg from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { cancelar } from "../../src/eventos/repositorio.ts";
import type { Ingresso } from "../../src/ingressos/compra.ts";
import { aplicarRespostasVencidas, iniciarLacoDoGateway } from "../../src/ingressos/laco-gateway.ts";
import { rodarSeed } from "../../src/seed.ts";
import { poolMigrado } from "../apoio.ts";
import {
  type Contas,
  compraVencida,
  contasDaSeed,
  eventoPublicado,
  pedidoDaVitrine,
  statusDoIngresso,
  vagasOcupadas,
} from "./apoio-ingressos.ts";

const APROVA = "4000000000000001";
const RECUSA = "4000000000000002";

let pool: pg.Pool;
let contas: Contas;

beforeAll(async () => {
  pool = await poolMigrado();
  await rodarSeed(pool);
  contas = await contasDaSeed(pool);
});
afterAll(() => pool.end());

async function pendenteVencido(eventoId: number, cartao: string, haMs?: number): Promise<Ingresso> {
  const resultado = await compraVencida(pool, pedidoDaVitrine(contas, eventoId, cartao), haMs);
  if (!resultado.ok) throw new Error(`a compra de apoio falhou: ${resultado.motivo}`);
  return resultado.ingresso;
}

it("uma volta confirma a resposta vencida que aprova, sem mexer nas vagas", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 2);
  const ingresso = await pendenteVencido(eventoId, APROVA);

  await aplicarRespostasVencidas(pool);

  expect(await statusDoIngresso(pool, ingresso.id)).toBe("confirmed");
  expect(await vagasOcupadas(pool, eventoId)).toBe(1);
});

it("uma volta recusa a resposta vencida que recusa e devolve a vaga", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 2);
  const ingresso = await pendenteVencido(eventoId, RECUSA);

  await aplicarRespostasVencidas(pool);

  expect(await statusDoIngresso(pool, ingresso.id)).toBe("declined");
  expect(await vagasOcupadas(pool, eventoId)).toBe(0);
});

it("a resposta de um evento cancelado não é aplicada", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 2);
  const ingresso = await pendenteVencido(eventoId, RECUSA);
  await cancelar(pool, eventoId, contas.organizador);

  await aplicarRespostasVencidas(pool);

  expect(await statusDoIngresso(pool, ingresso.id)).toBe("pending");
  expect(await vagasOcupadas(pool, eventoId)).toBe(1);
});

it("um ingresso que já saiu de pendente não muda", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 2);
  const ingresso = await pendenteVencido(eventoId, RECUSA);
  await pool.query("update ingressos set status = 'confirmed' where id = $1", [ingresso.id]);

  await aplicarRespostasVencidas(pool);

  expect(await statusDoIngresso(pool, ingresso.id)).toBe("confirmed");
  expect(await vagasOcupadas(pool, eventoId)).toBe(1);
});

it("duas voltas simultâneas sobre a mesma recusa devolvem a vaga uma vez só", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 3);
  await pendenteVencido(eventoId, APROVA);
  const recusado = await pendenteVencido(eventoId, RECUSA);

  await Promise.all([aplicarRespostasVencidas(pool), aplicarRespostasVencidas(pool)]);

  expect(await statusDoIngresso(pool, recusado.id)).toBe("declined");
  expect(await vagasOcupadas(pool, eventoId)).toBe(1);
});

it("um laço novo aplica na primeira volta as respostas que venceram enquanto ele não rodava", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 3);
  const ingressos = [
    await pendenteVencido(eventoId, APROVA),
    await pendenteVencido(eventoId, RECUSA),
    await pendenteVencido(eventoId, APROVA),
  ];

  const parar = iniciarLacoDoGateway(pool, { intervaloMs: 60_000 });
  await expect
    .poll(async () => Promise.all(ingressos.map((i) => statusDoIngresso(pool, i.id))), { timeout: 5000, interval: 50 })
    .toEqual(["confirmed", "declined", "confirmed"]);
  await parar();

  expect(await vagasOcupadas(pool, eventoId)).toBe(2);
});

it("pendentes de eventos cancelados não tomam o lote da volta", async () => {
  const cancelado = await eventoPublicado(pool, contas.organizador, 101);
  for (let compra = 0; compra < 101; compra++) await pendenteVencido(cancelado, APROVA, 600_000);
  await cancelar(pool, cancelado, contas.organizador);
  const eventoId = await eventoPublicado(pool, contas.organizador, 1);
  const ingresso = await pendenteVencido(eventoId, APROVA);

  await aplicarRespostasVencidas(pool);

  expect(await statusDoIngresso(pool, ingresso.id)).toBe("confirmed");
});

it("a falha de um ingresso não impede a volta de aplicar os outros", async () => {
  const quebrado = await eventoPublicado(pool, contas.organizador, 2);
  const comFalha = await pendenteVencido(quebrado, RECUSA, 300_000);
  await pool.query("update eventos set vagas_ocupadas = 0 where id = $1", [quebrado]);
  const eventoId = await eventoPublicado(pool, contas.organizador, 2);
  const ingresso = await pendenteVencido(eventoId, APROVA);
  const aoFalhar = vi.fn();

  await aplicarRespostasVencidas(pool, aoFalhar);

  expect(await statusDoIngresso(pool, ingresso.id)).toBe("confirmed");
  expect(await statusDoIngresso(pool, comFalha.id)).toBe("pending");
  expect(aoFalhar).toHaveBeenCalledTimes(1);
  await pool.query("update eventos set vagas_ocupadas = 1 where id = $1", [quebrado]);
  await aplicarRespostasVencidas(pool);
  expect(await statusDoIngresso(pool, comFalha.id)).toBe("declined");
});
