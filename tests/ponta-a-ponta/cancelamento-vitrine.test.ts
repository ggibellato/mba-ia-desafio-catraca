import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { vagasOcupadas } from "../apoio.ts";
import { esperarSemValidos, statusDoEvento } from "./apoio-cancelamento.ts";
import { CARTAO_APROVA_LENTO, CARTAO_APROVA_RAPIDO, comprarPelaVitrine, esperarStatus, meusIngressos } from "./apoio-compra.ts";
import { cancelarEvento, eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;
const PRAZO_DA_PROPAGACAO_MS = 10_000;

let app: AppNoAr;
let cookieOrganizador: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
});
afterAll(() => app.fechar());

// Compra pela vitrine e devolve o código do ingresso novo (o participante não tinha outro neste evento).
async function comprar(cookie: string, eventoId: number, cartao: string): Promise<string> {
  const antes = new Set((await meusIngressos(app.base, cookie)).map((linha) => linha.codigo));
  expect((await comprarPelaVitrine(app.base, cookie, eventoId, cartao)).status).toBe(303);
  const novo = (await meusIngressos(app.base, cookie)).find((linha) => !antes.has(linha.codigo));
  if (!novo) throw new Error("a compra não apareceu em Meus ingressos");
  return novo.codigo;
}

function statusEmMeusIngressos(cookie: string, codigo: string) {
  return meusIngressos(app.base, cookie).then((linhas) => linhas.find((linha) => linha.codigo === codigo)?.status);
}

it(
  "cancelar o evento estorna o confirmado e cancela o pendente em até 10 s (F06-AC1, X-F02-F06-1, X-F03-F06-1)",
  async () => {
    const eventoId = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cancelamento vitrine", lotacao: "5" });
    const cookie = await participanteNovo(app.base);
    const confirmado = await comprar(cookie, eventoId, CARTAO_APROVA_RAPIDO);
    await esperarStatus(app.base, cookie, confirmado, "confirmado", 2000);
    const pendente = await comprar(cookie, eventoId, CARTAO_APROVA_LENTO);
    expect(await statusEmMeusIngressos(cookie, pendente)).toBe("pendente");

    expect((await cancelarEvento(app.base, cookieOrganizador, eventoId)).status).toBe(303);

    await esperarStatus(app.base, cookie, confirmado, "estornado", PRAZO_DA_PROPAGACAO_MS);
    await esperarStatus(app.base, cookie, pendente, "cancelado", PRAZO_DA_PROPAGACAO_MS);
    await esperarSemValidos(app.pool, eventoId, PRAZO_DA_PROPAGACAO_MS);
    expect(await statusDoEvento(app.pool, eventoId)).toEqual({ cancelled: 1, refunded: 1 });
    expect(await vagasOcupadas(app.pool, eventoId)).toBe(0);
  },
  30_000,
);
