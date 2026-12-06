import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import {
  chamarApi,
  comprarPelaApi,
  esperarStatusNaApi,
  eventoNaListagem,
  idDoIngresso,
  idNaApi,
  numeroDoIngresso,
  statusNaApi,
  ticketIdDe,
} from "./apoio-api.ts";
import {
  CARTAO_APROVA_RAPIDO,
  CARTAO_RECUSA_LENTO,
  CARTAO_RECUSA_RAPIDO,
  comprarPelaVitrine,
  esperarStatus,
  meusIngressos,
} from "./apoio-compra.ts";
import { eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;

describe("com o atraso do gateway encurtado (fator 0,1)", () => {
  let app: AppNoAr;
  let cookieOrganizador: string;

  beforeAll(async () => {
    app = await subirApp();
    cookieOrganizador = await entrarComo(app.base, organizadorA);
  });
  afterAll(() => app.fechar());

  it("a consulta responde 200 com exatamente os cinco campos do contrato", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Consulta API" });
    const compra = await comprarPelaApi(app.base, id, CARTAO_RECUSA_LENTO);
    const ticketId = ticketIdDe(compra);

    const resposta = await chamarApi(app.base, `/api/partner/tickets/${ticketId}`);

    expect(resposta.status).toBe(200);
    expect(resposta.tipo).toMatch(/^application\/json/);
    expect(resposta.corpo).toEqual({
      ticketId,
      code: (compra.corpo as { code: string }).code,
      eventId: idNaApi(id),
      status: "pending",
      checkedIn: false,
    });
  });

  it("final 0004: pendente logo depois e recusado quando o gateway responde", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Recusa lenta API" });
    const ticketId = ticketIdDe(await comprarPelaApi(app.base, id, CARTAO_RECUSA_LENTO));

    expect(await statusNaApi(app.base, ticketId)).toBe("pending");
    await esperarStatusNaApi(app.base, ticketId, "declined", 4500);
  });

  it("ingresso recusado aparece como declined e devolve a vaga (X-F03-F04-3)", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Recusa devolve API", lotacao: "1" });
    const ticketId = ticketIdDe(await comprarPelaApi(app.base, id, CARTAO_RECUSA_RAPIDO));
    expect((await eventoNaListagem(app.base, id))?.availableSeats).toBe(0);

    await esperarStatusNaApi(app.base, ticketId, "declined", 2000);

    expect((await eventoNaListagem(app.base, id))?.availableSeats).toBe(1);
  });

  it("consulta um ingresso comprado na vitrine", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Vitrine na API" });
    const participante = await participanteNovo(app.base);
    await comprarPelaVitrine(app.base, participante, id, CARTAO_APROVA_RAPIDO);
    const [linha] = await meusIngressos(app.base, participante);
    await esperarStatus(app.base, participante, linha!.codigo, "confirmado", 2000);
    const { rows } = await app.pool.query<{ id: number }>("select id::integer as id from ingressos where codigo = $1", [
      linha!.codigo,
    ]);

    const ticketId = idDoIngresso(rows[0]!.id);
    const resposta = await chamarApi(app.base, `/api/partner/tickets/${ticketId}`);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toEqual({
      ticketId,
      code: linha!.codigo,
      eventId: idNaApi(id),
      status: "confirmed",
      checkedIn: false,
    });
  });

  it("mostra o status e o checkedIn gravados por quem vier depois (check-in, cancelamento, estorno)", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Gravado depois API" });
    const ticketId = ticketIdDe(await comprarPelaApi(app.base, id, CARTAO_RECUSA_LENTO));

    for (const [status, checkedIn] of [
      ["cancelled", false],
      ["refunded", false],
      ["confirmed", true],
    ] as const) {
      await app.pool.query("update ingressos set status = $2, checked_in = $3 where id = $1", [
        numeroDoIngresso(ticketId),
        status,
        checkedIn,
      ]);
      const { corpo } = await chamarApi(app.base, `/api/partner/tickets/${ticketId}`);
      expect(corpo).toMatchObject({ status, checkedIn });
    }
  });

  it.each(["tkt_999999999", "tkt_abc", "51", "evt_1", "tkt_99999999999999999999"])(
    "o ingresso %j responde 404 ticket_not_found",
    async (ticketId) => {
      const resposta = await chamarApi(app.base, `/api/partner/tickets/${ticketId}`);

      expect(resposta.status).toBe(404);
      expect(resposta.corpo).toEqual({ error: "ticket_not_found" });
    },
  );
});

describe("com os tempos reais do gateway", () => {
  let app: AppNoAr;
  let cookieOrganizador: string;

  beforeAll(async () => {
    app = await subirApp({ fatorAtraso: 1 });
    cookieOrganizador = await entrarComo(app.base, organizadorA);
  });
  afterAll(() => app.fechar());

  it("final 0001: confirmed em até 5 segundos desde a compra", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Confirma real API" });
    const ticketId = ticketIdDe(await comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO));

    await esperarStatusNaApi(app.base, ticketId, "confirmed", 5000);
  }, 10_000);
});
