import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { contarIngressos } from "../apoio.ts";
import { comprarPelaApi, eventoNaListagem, numeroDoIngresso, ticketIdDe } from "./apoio-api.ts";
import { CARTAO_APROVA_LENTO, CARTAO_APROVA_RAPIDO, comprarPelaVitrine, esperarStatus, meusIngressos } from "./apoio-compra.ts";
import { camposDoEvento, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, enviar, participanteNovo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;
const CODIGO = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

let app: AppNoAr;
let cookieOrganizador: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
});
afterAll(() => app.fechar());

async function linhaDoIngresso(ticketId: string) {
  const { rows } = await app.pool.query(
    `select canal, conta_id, email_comprador, checked_in, preco_pago, status
       from ingressos where id = $1`,
    [numeroDoIngresso(ticketId)],
  );
  return rows[0];
}

it("a compra válida responde 202 com exatamente ticketId, code e status pending", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra API" });

  const resposta = await comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO, "ana@example.com");

  expect(resposta.status).toBe(202);
  expect(resposta.tipo).toMatch(/^application\/json/);
  const ticketId = ticketIdDe(resposta);
  expect(ticketId).toMatch(/^tkt_[1-9]\d*$/);
  expect(resposta.corpo).toEqual({ ticketId, code: expect.stringMatching(CODIGO), status: "pending" });
});

it("o ingresso da API não tem conta, guarda o e-mail do comprador e o preço vigente", async () => {
  const campos = camposDoEvento({ nome: "Preço vigente API", preco: "100,00" });
  const id = await eventoAVenda(app.base, cookieOrganizador, campos);
  await enviar(app.base, `/organizador/eventos/${id}/editar`, { ...campos, preco: "150,00" }, cookieOrganizador);

  const ticketId = ticketIdDe(await comprarPelaApi(app.base, id, CARTAO_APROVA_LENTO, "bia@example.com"));

  expect(await linhaDoIngresso(ticketId)).toEqual({
    canal: "api",
    conta_id: null,
    email_comprador: "bia@example.com",
    checked_in: false,
    preco_pago: 15000,
    status: "pending",
  });
});

it("responde sem esperar o gateway: com o final 0003, em menos de 2 segundos", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Sem esperar API" });

  const inicio = Date.now();
  const resposta = await comprarPelaApi(app.base, id, CARTAO_APROVA_LENTO);

  expect(resposta.status).toBe(202);
  expect(Date.now() - inicio).toBeLessThan(2000);
});

it("sem vaga responde 409 sold_out e não cria ingresso", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Sem vaga API", lotacao: "1" });
  expect((await comprarPelaApi(app.base, id, CARTAO_APROVA_LENTO)).status).toBe(202);

  const resposta = await comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO);

  expect(resposta.status).toBe(409);
  expect(resposta.corpo).toEqual({ error: "sold_out" });
  expect(await contarIngressos(app.pool, id)).toBe(1);
});

it("a compra pela API ocupa a mesma vaga da vitrine (X-F03-F04-1)", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Vaga dividida API", lotacao: "2" });
  const participante = await participanteNovo(app.base);
  expect((await comprarPelaVitrine(app.base, participante, id, CARTAO_APROVA_RAPIDO)).status).toBe(303);
  const [daVitrine] = await meusIngressos(app.base, participante);
  await esperarStatus(app.base, participante, daVitrine!.codigo, "confirmado", 2000);

  const pelaApi = await comprarPelaApi(app.base, id, CARTAO_APROVA_LENTO);
  expect(pelaApi.status).toBe(202);

  expect((await eventoNaListagem(app.base, id))?.availableSeats).toBe(0);
  const outra = await comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO);
  expect(outra.status).toBe(409);
  expect(outra.corpo).toEqual({ error: "sold_out" });
  expect((await textoDe(app.base, `/eventos/${id}`)).texto).toContain("Ingressos esgotados");
  expect(await contarIngressos(app.pool, id)).toBe(2);
});
