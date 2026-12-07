import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { vagasOcupadas } from "../apoio.ts";
import { esperarSemValidos } from "./apoio-cancelamento.ts";
import { comprarPelaApi, esperarStatusNaApi, statusNaApi, ticketIdDe } from "./apoio-api.ts";
import { CARTAO_APROVA_LENTO, CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
import { cancelarEvento, eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;
const PRAZO_DA_PROPAGACAO_MS = 10_000;

let app: AppNoAr;
let cookieOrganizador: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
});
afterAll(() => app.fechar());

it(
  "pela API, cancelar o evento leva o confirmado a refunded e o pendente a cancelled em até 10 s (X-F04-F06-1)",
  async () => {
    const eventoId = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cancelamento API", lotacao: "5" });
    const t5 = ticketIdDe(await comprarPelaApi(app.base, eventoId, CARTAO_APROVA_LENTO));
    const t6 = ticketIdDe(await comprarPelaApi(app.base, eventoId, CARTAO_APROVA_RAPIDO));
    await esperarStatusNaApi(app.base, t6, "confirmed", 2000);
    expect(await statusNaApi(app.base, t5)).toBe("pending");

    expect((await cancelarEvento(app.base, cookieOrganizador, eventoId)).status).toBe(303);

    await esperarStatusNaApi(app.base, t6, "refunded", PRAZO_DA_PROPAGACAO_MS);
    await esperarStatusNaApi(app.base, t5, "cancelled", PRAZO_DA_PROPAGACAO_MS);
    await esperarSemValidos(app.pool, eventoId, PRAZO_DA_PROPAGACAO_MS);
    expect(await vagasOcupadas(app.pool, eventoId)).toBe(0);
  },
  30_000,
);
