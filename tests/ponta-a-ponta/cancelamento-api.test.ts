import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { esperar, statusDoEvento, urlDoBanco, vagasOcupadas } from "../apoio.ts";
import { criarPool } from "../../src/banco/pool.ts";
import { esperarSemValidos, PRAZO_DA_PROPAGACAO_MS, TEMPO_DO_GATEWAY_LENTO_MS } from "./apoio-cancelamento.ts";
import { comprarPelaApi, esperarStatusNaApi, numeroDoIngresso, statusNaApi, ticketIdDe } from "./apoio-api.ts";
import { CARTAO_APROVA_LENTO, CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
import { cancelarEvento, eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;
// Com os tempos reais, o gateway responde a um cartão final 0001 em até 4,5 s depois da compra.
const TEMPO_DO_GATEWAY_RAPIDO_REAL_MS = 5000;

describe("com o atraso do gateway encurtado (fator 0,1)", () => {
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
      const compraDoT5 = Date.now();
      const t5 = ticketIdDe(await comprarPelaApi(app.base, eventoId, CARTAO_APROVA_LENTO));
      const t6 = ticketIdDe(await comprarPelaApi(app.base, eventoId, CARTAO_APROVA_RAPIDO));
      await esperarStatusNaApi(app.base, t6, "confirmed", 2000);
      expect(await statusNaApi(app.base, t5)).toBe("pending");

      expect((await cancelarEvento(app.base, cookieOrganizador, eventoId)).status).toBe(303);

      await esperarStatusNaApi(app.base, t6, "refunded", PRAZO_DA_PROPAGACAO_MS);
      await esperarStatusNaApi(app.base, t5, "cancelled", PRAZO_DA_PROPAGACAO_MS);
      await esperarSemValidos(app.pool, eventoId, PRAZO_DA_PROPAGACAO_MS);
      expect(await vagasOcupadas(app.pool, eventoId)).toBe(0);

      // Passado o tempo do gateway, a resposta tardia não desfaz nada.
      await esperar(TEMPO_DO_GATEWAY_LENTO_MS - (Date.now() - compraDoT5));
      expect(await statusNaApi(app.base, t5)).toBe("cancelled");
      expect(await statusNaApi(app.base, t6)).toBe("refunded");
      expect(await vagasOcupadas(app.pool, eventoId)).toBe(0);
    },
    30_000,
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

  it(
    "compra pela API e cancelamento logo em seguida: cancelled, e continua depois da resposta do gateway (X-F04-F06-2)",
    async () => {
      const eventoId = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cancelamento imediato API", lotacao: "5" });
      const compra = Date.now();
      const ticketId = ticketIdDe(await comprarPelaApi(app.base, eventoId, CARTAO_APROVA_RAPIDO));

      expect(await statusNaApi(app.base, ticketId)).toBe("pending");
      expect((await cancelarEvento(app.base, cookieOrganizador, eventoId)).status).toBe(303);
      // o cancelamento chegou antes da resposta do gateway, qualquer que seja a demora das chamadas
      const { rows } = await app.pool.query<{ antes: boolean }>(
        `select e.cancelado_em < i.gateway_responde_em as antes
           from ingressos i join eventos e on e.id = i.evento_id where i.id = $1`,
        [numeroDoIngresso(ticketId)],
      );
      expect(rows[0]!.antes).toBe(true);

      await esperarStatusNaApi(app.base, ticketId, "cancelled", PRAZO_DA_PROPAGACAO_MS);
      await esperar(TEMPO_DO_GATEWAY_RAPIDO_REAL_MS - (Date.now() - compra));
      expect(await statusNaApi(app.base, ticketId)).toBe("cancelled");
      expect(await vagasOcupadas(app.pool, eventoId)).toBe(0);
    },
    30_000,
  );
});

it(
  "um evento cancelado com a aplicação parada é propagado em até 10 s depois que ela volta (FR-007)",
  async () => {
    const antes = await subirApp();
    const cookieOrganizador = await entrarComo(antes.base, organizadorA);
    const eventoId = await eventoAVenda(antes.base, cookieOrganizador, { nome: "Cancelamento no reinício", lotacao: "5" });
    const confirmado = ticketIdDe(await comprarPelaApi(antes.base, eventoId, CARTAO_APROVA_RAPIDO));
    const pendente = ticketIdDe(await comprarPelaApi(antes.base, eventoId, CARTAO_APROVA_LENTO));
    await esperarStatusNaApi(antes.base, confirmado, "confirmed", 2000);
    await antes.fechar();

    const pool = criarPool(urlDoBanco());
    try {
      await pool.query("update eventos set status = 'cancelado', cancelado_em = now() where id = $1", [eventoId]);
      expect(await statusDoEvento(pool, eventoId)).toEqual({ confirmed: 1, pending: 1 });
    } finally {
      await pool.end();
    }

    const depois = await subirApp();
    try {
      await esperarSemValidos(depois.pool, eventoId, PRAZO_DA_PROPAGACAO_MS);
      expect(await statusNaApi(depois.base, confirmado)).toBe("refunded");
      expect(await statusNaApi(depois.base, pendente)).toBe("cancelled");
      expect(await vagasOcupadas(depois.pool, eventoId)).toBe(0);
    } finally {
      await depois.fechar();
    }
  },
  30_000,
);
