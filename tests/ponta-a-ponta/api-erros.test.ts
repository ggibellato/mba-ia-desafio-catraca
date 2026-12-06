import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { contarIngressos, ingressosEVagas } from "../apoio.ts";
import { chamarApi, comprarPelaApi, idNaApi } from "./apoio-api.ts";
import { CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
import { cancelarEvento, criarEvento, eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;
const VALIDO = { buyerEmail: "ana@example.com", cardNumber: CARTAO_APROVA_RAPIDO };
const INEXISTENTE = "evt_999999999";

let app: AppNoAr;
let cookieOrganizador: string;
let aVenda: number;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
  aVenda = await eventoAVenda(app.base, cookieOrganizador, { nome: "Erros API", lotacao: "5" });
});
afterAll(() => app.fechar());

function postarCompra(eventoId: string, corpo: string | undefined, contentType: string | null = "application/json") {
  return chamarApi(app.base, `/api/partner/events/${eventoId}/purchases`, { metodo: "POST", corpo, contentType });
}

const CORPOS_INVALIDOS: [string, string | undefined, (string | null)?][] = [
  ['"cardNumber":"123"', JSON.stringify({ ...VALIDO, cardNumber: "123" })],
  ["e-mail sem domínio", JSON.stringify({ ...VALIDO, buyerEmail: "ana@" })],
  ["e-mail com espaço", JSON.stringify({ ...VALIDO, buyerEmail: "ana example.com" })],
  ["sem buyerEmail", JSON.stringify({ cardNumber: VALIDO.cardNumber })],
  ["sem cardNumber", JSON.stringify({ buyerEmail: VALIDO.buyerEmail })],
  ["Content-Type text/plain", JSON.stringify(VALIDO), "text/plain"],
  ["formulário", new URLSearchParams(VALIDO).toString(), "application/x-www-form-urlencoded"],
  ["sem Content-Type", JSON.stringify(VALIDO), null],
  ["JSON quebrado", "{x"],
  ["corpo vazio", ""],
  ["sem corpo", undefined],
];

it.each(CORPOS_INVALIDOS)("%s responde 422 invalid_request sem criar ingresso", async (_caso, corpo, contentType) => {
  const antes = await ingressosEVagas(app.pool, aVenda);

  const resposta = await postarCompra(idNaApi(aVenda), corpo, contentType);

  expect(resposta.status).toBe(422);
  expect(resposta.tipo).toMatch(/^application\/json/);
  expect(resposta.corpo).toEqual({ error: "invalid_request" });
  expect(await ingressosEVagas(app.pool, aVenda)).toEqual(antes);
});

it("corpo inválido para evento inexistente é 422: o corpo vem antes do evento", async () => {
  const resposta = await postarCompra(INEXISTENTE, JSON.stringify({ ...VALIDO, cardNumber: "123" }));

  expect(resposta.status).toBe(422);
  expect(resposta.corpo).toEqual({ error: "invalid_request" });
});

it.each([INEXISTENTE, "evt_abc", "evt_99999999999999999999", "42", "tkt_1"])(
  "corpo válido para %j responde 404 event_not_available",
  async (eventoId) => {
    const resposta = await postarCompra(eventoId, JSON.stringify(VALIDO));

    expect(resposta.status).toBe(404);
    expect(resposta.corpo).toEqual({ error: "event_not_available" });
  },
);

it("rascunho responde 404 event_not_available sem criar ingresso", async () => {
  const rascunho = await criarEvento(app.base, cookieOrganizador, { nome: "Rascunho erros API" });

  const resposta = await comprarPelaApi(app.base, rascunho, VALIDO.cardNumber);

  expect(resposta.status).toBe(404);
  expect(resposta.corpo).toEqual({ error: "event_not_available" });
  expect(await contarIngressos(app.pool, rascunho)).toBe(0);
});

it("evento cancelado responde 404 event_not_available sem criar ingresso (X-F02-F04-2)", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cancelado erros API" });
  await cancelarEvento(app.base, cookieOrganizador, id);

  const resposta = await comprarPelaApi(app.base, id, VALIDO.cardNumber);

  expect(resposta.status).toBe(404);
  expect(resposta.corpo).toEqual({ error: "event_not_available" });
  expect(await contarIngressos(app.pool, id)).toBe(0);
});

it("corpo acima do limite do servidor também é 422 invalid_request, não 413", async () => {
  const enorme = JSON.stringify({ ...VALIDO, buyerEmail: `${"a".repeat(2_000_000)}@example.com` });

  const resposta = await postarCompra(idNaApi(aVenda), enorme);

  expect(resposta.status).toBe(422);
  expect(resposta.corpo).toEqual({ error: "invalid_request" });
});
