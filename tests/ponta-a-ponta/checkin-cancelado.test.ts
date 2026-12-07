import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaApi, numeroDoIngresso, statusNaApi, ticketIdDe } from "./apoio-api.ts";
import { fazerCheckinPelaPagina } from "./apoio-checkin.ts";
import { CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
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

// Compra pela API e espera a confirmação (fora de um teste, onde expect.poll não roda).
async function confirmado(eventoId: number): Promise<{ codigo: string; id: number }> {
  const compra = await comprarPelaApi(app.base, eventoId, CARTAO_APROVA_RAPIDO);
  const ticketId = ticketIdDe(compra);
  const limite = Date.now() + 3000;
  while ((await statusNaApi(app.base, ticketId)) !== "confirmed") {
    if (Date.now() > limite) throw new Error(`${ticketId} não confirmou em 3 s`);
    await new Promise((resolver) => setTimeout(resolver, 100));
  }
  return { codigo: (compra.corpo as { code: string }).code, id: numeroDoIngresso(ticketId) };
}

async function linhaDoIngresso(id: number): Promise<{ status: string; checked_in: boolean }> {
  const { rows } = await app.pool.query("select status, checked_in from ingressos where id = $1", [id]);
  return rows[0];
}

describe("evento cancelado (F05-AC6, F05-AC7, X-F02-F05-2)", () => {
  let eventoId: number;
  let confirmadoAntes: { codigo: string; id: number };
  let usadoAntes: { codigo: string; id: number };
  let deOutroEvento: string;

  beforeAll(async () => {
    eventoId = await eventoAVenda(app.base, cookieA, { nome: "Check-in cancelado", lotacao: "10" });
    confirmadoAntes = await confirmado(eventoId);
    usadoAntes = await confirmado(eventoId);
    const entrada = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, usadoAntes.codigo);
    if (entrada.mensagem !== "Entrada liberada") throw new Error(`check-in antes do cancelamento: ${entrada.mensagem}`);
    const outro = await eventoAVenda(app.base, cookieA, { nome: "Check-in outro evento", lotacao: "10" });
    deOutroEvento = (await confirmado(outro)).codigo;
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
    const linha = await linhaDoIngresso(confirmadoAntes.id);
    expect(linha.checked_in).toBe(false);
    expect(["confirmed", "refunded"]).toContain(linha.status);
  });

  it("a página do evento cancelado ainda tem o campo de check-in", async () => {
    const pagina = (await textoDe(app.base, `/organizador/eventos/${eventoId}`, cookieA)).texto;
    expect(pagina).toContain("Código do ingresso");
    expect(pagina).toContain("Fazer check-in");
  });

  it("código de outro evento → Ingresso inválido para este evento (F05-AC7)", async () => {
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, deOutroEvento);
    expect(resposta.mensagem).toBe("Ingresso inválido para este evento");
  });

  it("ingresso que já tinha entrado antes do cancelamento → Evento cancelado", async () => {
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, usadoAntes.codigo);
    expect(resposta.mensagem).toBe("Evento cancelado");
    expect((await linhaDoIngresso(usadoAntes.id)).checked_in).toBe(true);
  });
});
