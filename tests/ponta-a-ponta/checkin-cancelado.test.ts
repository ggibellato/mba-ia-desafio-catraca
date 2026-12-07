import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { linhaDoIngresso } from "../integracao/apoio-ingressos.ts";
import { confirmadoPelaApi, fazerCheckinPelaPagina, type IngressoDaApi } from "./apoio-checkin.ts";
import { cancelarEvento, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

describe("evento cancelado (F05-AC6, F05-AC7, X-F02-F05-2)", () => {
  let eventoId: number;
  let confirmadoAntes: IngressoDaApi;
  let usadoAntes: IngressoDaApi;
  let deOutroEvento: IngressoDaApi;

  beforeAll(async () => {
    const [cancelado, outro] = await Promise.all(
      ["Check-in cancelado", "Check-in outro evento"].map((nome) => eventoAVenda(app.base, cookieA, { nome, lotacao: "10" })),
    );
    eventoId = cancelado!;
    [confirmadoAntes, usadoAntes, deOutroEvento] = await Promise.all([
      confirmadoPelaApi(app.base, eventoId),
      confirmadoPelaApi(app.base, eventoId),
      confirmadoPelaApi(app.base, outro!),
    ]);
    const entrada = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, usadoAntes.codigo);
    if (entrada.mensagem !== "Entrada liberada") throw new Error(`check-in antes do cancelamento: ${entrada.mensagem}`);
    const cancelamento = await cancelarEvento(app.base, cookieA, eventoId);
    if (cancelamento.status !== 303) throw new Error(`cancelar respondeu ${cancelamento.status}`);
  });

  // "Evento cancelado" vem do status do evento, não do ingresso: vale logo depois do cancelamento,
  // antes ou depois de os ingressos serem levados a estornado. O caso determinístico, com o ingresso
  // ainda confirmed no banco, está em tests/integracao/checkin.test.ts.
  it("ingresso confirmado, logo depois do cancelamento → Evento cancelado, sem marcar check-in", async () => {
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, confirmadoAntes.codigo);
    expect(resposta.status).toBe(200);
    expect(resposta.mensagem).toBe("Evento cancelado");
    expect(resposta.campoVazio).toBe(true);
    const linha = await linhaDoIngresso(app.pool, confirmadoAntes.id);
    expect(linha.checked_in).toBe(false);
    expect(["confirmed", "refunded"]).toContain(linha.status);
  });

  it("a página do evento cancelado ainda tem o campo de check-in", async () => {
    const pagina = (await textoDe(app.base, `/organizador/eventos/${eventoId}`, cookieA)).texto;
    expect(pagina).toContain("Código do ingresso");
    expect(pagina).toContain("Fazer check-in");
  });

  it("código de outro evento → Ingresso inválido para este evento (F05-AC7)", async () => {
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, deOutroEvento.codigo);
    expect(resposta.mensagem).toBe("Ingresso inválido para este evento");
  });

  it("ingresso que já tinha entrado antes do cancelamento → Evento cancelado", async () => {
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, usadoAntes.codigo);
    expect(resposta.mensagem).toBe("Evento cancelado");
    expect((await linhaDoIngresso(app.pool, usadoAntes.id)).checked_in).toBe(true);
  });
});
