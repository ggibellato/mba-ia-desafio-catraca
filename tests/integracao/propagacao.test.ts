import type pg from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { iniciarLacoDaPropagacao } from "../../src/cancelamento/laco-propagacao.ts";
import { propagarCancelamento, propagarCancelamentosPendentes } from "../../src/cancelamento/propagacao.ts";
import { cancelar } from "../../src/eventos/repositorio.ts";
import { comprar, type Ingresso } from "../../src/ingressos/compra.ts";
import { aplicarRespostasVencidas } from "../../src/ingressos/laco-gateway.ts";
import { vagasOcupadas } from "../apoio.ts";
import {
  bancoComSeed,
  type Contas,
  compraVencida,
  eventoPublicado,
  ingressosDoEvento,
  pedidoDaVitrine,
  statusDoIngresso,
} from "./apoio-ingressos.ts";

const APROVA_RAPIDO = "4000000000000001";
const RECUSA_RAPIDO = "4000000000000002";
const APROVA_LENTO = "4000000000000003";

let pool: pg.Pool;
let contas: Contas;

beforeAll(async () => {
  ({ pool, contas } = await bancoComSeed());
});
afterAll(() => pool.end());

function exigir(resultado: Awaited<ReturnType<typeof comprar>>): Ingresso {
  if (!resultado.ok) throw new Error(`a compra de apoio falhou: ${resultado.motivo}`);
  return resultado.ingresso;
}

// Pendente cuja resposta do gateway só vem daqui a uns 30 s.
async function pendente(eventoId: number): Promise<Ingresso> {
  return exigir(
    await comprar(pool, pedidoDaVitrine(contas, eventoId, APROVA_LENTO), { agora: new Date(), sortear: () => 0, fatorAtraso: 1 }),
  );
}

// Ingresso cuja resposta já venceu; o gateway a aplica na próxima volta.
async function vencido(eventoId: number, cartao: string): Promise<Ingresso> {
  return exigir(await compraVencida(pool, pedidoDaVitrine(contas, eventoId, cartao)));
}

async function contagemPorStatus(eventoId: number): Promise<Record<string, number>> {
  const { rows } = await pool.query<{ status: string; n: number }>(
    "select status, count(*)::integer as n from ingressos where evento_id = $1 group by status",
    [eventoId],
  );
  return Object.fromEntries(rows.map(({ status, n }) => [status, n]));
}

async function checkedIn(id: number): Promise<boolean> {
  const { rows } = await pool.query<{ checked_in: boolean }>("select checked_in from ingressos where id = $1", [id]);
  return rows[0]!.checked_in;
}

// Evento com um confirmado, um confirmado com check-in, um recusado e um pendente.
async function eventoComOsQuatroStatus() {
  const eventoId = await eventoPublicado(pool, contas.organizador, 10);
  const confirmado = await vencido(eventoId, APROVA_RAPIDO);
  const comCheckin = await vencido(eventoId, APROVA_RAPIDO);
  const recusado = await vencido(eventoId, RECUSA_RAPIDO);
  await aplicarRespostasVencidas(pool);
  await pool.query("update ingressos set checked_in = true where id = $1", [comCheckin.id]);
  const pendenteLento = await pendente(eventoId);
  return { eventoId, confirmado, comCheckin, recusado, pendente: pendenteLento };
}

it("leva os confirmados a refunded e os pendentes a cancelled, sem tocar recusados nem check-in, e zera as vagas", async () => {
  const { eventoId, confirmado, comCheckin, recusado, pendente } = await eventoComOsQuatroStatus();
  expect(await vagasOcupadas(pool, eventoId)).toBe(3);
  await cancelar(pool, eventoId, contas.organizador);

  await propagarCancelamento(pool, eventoId);

  expect(await statusDoIngresso(pool, confirmado.id)).toBe("refunded");
  expect(await statusDoIngresso(pool, comCheckin.id)).toBe("refunded");
  expect(await checkedIn(comCheckin.id)).toBe(true);
  expect(await statusDoIngresso(pool, recusado.id)).toBe("declined");
  expect(await statusDoIngresso(pool, pendente.id)).toBe("cancelled");
  expect(await vagasOcupadas(pool, eventoId)).toBe(0);
  const contagem = await contagemPorStatus(eventoId);
  expect((contagem.pending ?? 0) + (contagem.confirmed ?? 0)).toBe(await vagasOcupadas(pool, eventoId));
});

it("rodar de novo não muda nada", async () => {
  const { eventoId } = await eventoComOsQuatroStatus();
  await cancelar(pool, eventoId, contas.organizador);
  await propagarCancelamento(pool, eventoId);
  const antes = await ingressosDoEvento(pool, eventoId);

  await propagarCancelamento(pool, eventoId);

  expect(await ingressosDoEvento(pool, eventoId)).toEqual(antes);
  expect(await vagasOcupadas(pool, eventoId)).toBe(0);
});

it("um evento publicado não é tocado", async () => {
  const { eventoId } = await eventoComOsQuatroStatus();
  const antes = await ingressosDoEvento(pool, eventoId);

  await propagarCancelamento(pool, eventoId);
  await propagarCancelamentosPendentes(pool);

  expect(await ingressosDoEvento(pool, eventoId)).toEqual(antes);
  expect(await vagasOcupadas(pool, eventoId)).toBe(3);
});

it("300 ingressos mudam numa volta, em menos de 10 s", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 300);
  for (let compra = 0; compra < 300; compra++) await pendente(eventoId);
  await pool.query(
    "update ingressos set status = 'confirmed' where id in (select id from ingressos where evento_id = $1 order by id limit 150)",
    [eventoId],
  );
  await cancelar(pool, eventoId, contas.organizador);

  const inicio = Date.now();
  await propagarCancelamentosPendentes(pool);
  const duracao = Date.now() - inicio;

  expect(duracao).toBeLessThan(10_000);
  expect(await contagemPorStatus(eventoId)).toEqual({ refunded: 150, cancelled: 150 });
  expect(await vagasOcupadas(pool, eventoId)).toBe(0);
});

it("duas propagações simultâneas do mesmo evento mudam cada ingresso uma vez e as vagas terminam em zero", async () => {
  const { eventoId } = await eventoComOsQuatroStatus();
  await cancelar(pool, eventoId, contas.organizador);

  await Promise.all([propagarCancelamento(pool, eventoId), propagarCancelamento(pool, eventoId)]);

  expect(await contagemPorStatus(eventoId)).toEqual({ refunded: 2, declined: 1, cancelled: 1 });
  expect(await vagasOcupadas(pool, eventoId)).toBe(0);
});

it("a resposta do gateway que vence depois da propagação não muda nada", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 2);
  const aprova = await pendente(eventoId);
  const recusa = await pendente(eventoId);
  await pool.query("update ingressos set gateway_aprova = false where id = $1", [recusa.id]);
  await cancelar(pool, eventoId, contas.organizador);
  await propagarCancelamento(pool, eventoId);
  await pool.query("update ingressos set gateway_responde_em = now() - interval '1 minute' where evento_id = $1", [eventoId]);

  await aplicarRespostasVencidas(pool);

  expect(await statusDoIngresso(pool, aprova.id)).toBe("cancelled");
  expect(await statusDoIngresso(pool, recusa.id)).toBe("cancelled");
  expect(await vagasOcupadas(pool, eventoId)).toBe(0);
});

it("um laço novo conclui na primeira volta as propagações que ficaram no banco", async () => {
  const primeiro = await eventoComOsQuatroStatus();
  const segundo = await eventoComOsQuatroStatus();
  await cancelar(pool, primeiro.eventoId, contas.organizador);
  await cancelar(pool, segundo.eventoId, contas.organizador);

  const parar = iniciarLacoDaPropagacao(pool, { intervaloMs: 60_000 });
  for (const { eventoId } of [primeiro, segundo]) {
    await expect
      .poll(() => contagemPorStatus(eventoId), { timeout: 5000, interval: 50 })
      .toEqual({ refunded: 2, declined: 1, cancelled: 1 });
  }
  await parar();

  expect(await vagasOcupadas(pool, primeiro.eventoId)).toBe(0);
  expect(await vagasOcupadas(pool, segundo.eventoId)).toBe(0);
});

it("a falha num evento não impede a volta de propagar os outros", async () => {
  const quebrado = await eventoComOsQuatroStatus();
  const bom = await eventoComOsQuatroStatus();
  await cancelar(pool, quebrado.eventoId, contas.organizador);
  await cancelar(pool, bom.eventoId, contas.organizador);
  // vagas abaixo do que a propagação devolve: a restrição de vagas não negativas faz a transação falhar
  await pool.query("update eventos set vagas_ocupadas = 0 where id = $1", [quebrado.eventoId]);
  const aoFalhar = vi.fn();

  await propagarCancelamentosPendentes(pool, aoFalhar);

  expect(await contagemPorStatus(bom.eventoId)).toEqual({ refunded: 2, declined: 1, cancelled: 1 });
  expect(await statusDoIngresso(pool, quebrado.pendente.id)).toBe("pending");
  expect(aoFalhar).toHaveBeenCalledTimes(1);
  await pool.query("update eventos set vagas_ocupadas = 3 where id = $1", [quebrado.eventoId]);
  await propagarCancelamentosPendentes(pool);
  expect(await statusDoIngresso(pool, quebrado.pendente.id)).toBe("cancelled");
});
