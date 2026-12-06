import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { contarIngressos, vagasOcupadas } from "../apoio.ts";
import { comprarPelaApi } from "./apoio-api.ts";
import { CARTAO_APROVA_RAPIDO, comprarPelaVitrine } from "./apoio-compra.ts";
import { eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieOrganizador: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
});
afterAll(() => app.fechar());

function contagem(codigos: number[]): Record<number, number> {
  const resultado: Record<number, number> = {};
  for (const codigo of codigos) resultado[codigo] = (resultado[codigo] ?? 0) + 1;
  return resultado;
}

it.each([1, 2])("rodada %i: 30 compras simultâneas pela API num evento de lotação 5 vendem exatamente 5", async (rodada) => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: `Carga API ${rodada}`, lotacao: "5", preco: "10,00" });

  const respostas = await Promise.all(
    Array.from({ length: 30 }, (_, i) =>
      comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO, `carga${rodada}-${i}@example.com`),
    ),
  );

  expect(contagem(respostas.map((resposta) => resposta.status))).toEqual({ 202: 5, 409: 25 });
  expect(await contarIngressos(app.pool, id)).toBe(5);
  expect(await vagasOcupadas(app.pool, id)).toBe(5);
});

it("rodada mista: API e vitrine disputando a última vaga vendem exatamente 1", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Carga mista", lotacao: "1" });
  const participantes = await Promise.all(Array.from({ length: 5 }, () => participanteNovo(app.base)));

  const [pelaApi, pelaVitrine] = await Promise.all([
    Promise.all(Array.from({ length: 5 }, (_, i) => comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO, `mista-${i}@example.com`))),
    Promise.all(participantes.map((cookie) => comprarPelaVitrine(app.base, cookie, id, CARTAO_APROVA_RAPIDO))),
  ]);

  const statusApi = pelaApi.map((resposta) => resposta.status);
  const statusVitrine = pelaVitrine.map((resposta) => resposta.status);
  const sucessos = statusApi.filter((s) => s === 202).length + statusVitrine.filter((s) => s === 303).length;
  expect(sucessos).toBe(1);
  expect(statusApi.every((s) => s === 202 || s === 409)).toBe(true);
  expect(statusVitrine.every((s) => s === 303 || s === 409)).toBe(true);
  expect(await contarIngressos(app.pool, id)).toBe(1);
  expect(await vagasOcupadas(app.pool, id)).toBe(1);
});
