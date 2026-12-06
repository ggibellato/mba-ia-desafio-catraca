import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { chamarApi, eventoNaListagem, idNaApi, listarPelaApi } from "./apoio-api.ts";
import { comprarPelaVitrine } from "./apoio-compra.ts";
import {
  camposDoEvento,
  cancelarEvento,
  criarEvento,
  dataRelativa,
  eventoAVenda,
  publicarEvento,
} from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, enviar, subirApp } from "./apoio-http.ts";

const [organizadorA, , participanteDaSeed] = CONTAS_SEED;

let app: AppNoAr;
let cookieOrganizador: string;
let cookieParticipante: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
  cookieParticipante = await entrarComo(app.base, participanteDaSeed);
});
afterAll(() => app.fechar());

it("lista um evento publicado com exatamente os cinco campos do contrato", async () => {
  const inicio = dataRelativa(5);
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Jazz API", inicio, lotacao: "2", preco: "100,00" });

  const resposta = await chamarApi(app.base, "/api/partner/events");

  expect(resposta.status).toBe(200);
  expect(resposta.tipo).toMatch(/^application\/json/);
  expect((resposta.corpo as unknown[]).find((item) => (item as { id: string }).id === idNaApi(id))).toEqual({
    id: idNaApi(id),
    name: "Jazz API",
    startsAt: `${inicio}:00-03:00`,
    priceCents: 10000,
    availableSeats: 2,
  });
});

it("rascunho não aparece; depois de publicado, aparece com o preço em centavos", async () => {
  const id = await criarEvento(app.base, cookieOrganizador, { nome: "Rascunho API", preco: "100,00" });
  expect(await eventoNaListagem(app.base, id)).toBeUndefined();

  await publicarEvento(app.base, cookieOrganizador, id);

  expect((await eventoNaListagem(app.base, id))?.priceCents).toBe(10000);
});

it("evento cancelado sai da listagem", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cancela API" });
  expect(await eventoNaListagem(app.base, id)).toBeDefined();

  await cancelarEvento(app.base, cookieOrganizador, id);

  expect(await eventoNaListagem(app.base, id)).toBeUndefined();
});

it("priceCents acompanha o preço vigente", async () => {
  const campos = camposDoEvento({ nome: "Preço API", preco: "100,00" });
  const id = await eventoAVenda(app.base, cookieOrganizador, campos);

  const edicao = await enviar(app.base, `/organizador/eventos/${id}/editar`, { ...campos, preco: "150,00" }, cookieOrganizador);

  expect(edicao.status).toBe(303);
  expect((await eventoNaListagem(app.base, id))?.priceCents).toBe(15000);
});

it("evento publicado sem vaga continua na listagem, com availableSeats 0", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Lotado API", lotacao: "1" });
  expect((await comprarPelaVitrine(app.base, cookieParticipante, id)).status).toBe(303);

  expect((await eventoNaListagem(app.base, id))?.availableSeats).toBe(0);
});

it("a ordem segue o início do evento", async () => {
  const depois = await eventoAVenda(app.base, cookieOrganizador, { nome: "Ordem depois", inicio: dataRelativa(9) });
  const antes = await eventoAVenda(app.base, cookieOrganizador, { nome: "Ordem antes", inicio: dataRelativa(8) });

  const ids = (await listarPelaApi(app.base)).map((item) => item.id);

  expect(ids.indexOf(idNaApi(antes))).toBeGreaterThanOrEqual(0);
  expect(ids.indexOf(idNaApi(antes))).toBeLessThan(ids.indexOf(idNaApi(depois)));
});
