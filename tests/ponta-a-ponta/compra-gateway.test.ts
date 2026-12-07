import { afterAll, beforeAll, expect, it } from "vitest";
import { linhaDoEvento, vagasOcupadas } from "../apoio.ts";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaVitrine, esperarStatus, meusIngressos } from "./apoio-compra.ts";
import { cancelarEvento, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;
const LIMITE_RAPIDO_MS = 2000;
const LIMITE_LENTO_MS = 4500;

let app: AppNoAr;
let cookieOrganizador: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
});
afterAll(() => app.fechar());

async function comprarNovo(eventoId: number, cartao: string) {
  const cookie = await participanteNovo(app.base);
  const inicio = Date.now();
  const resposta = await comprarPelaVitrine(app.base, cookie, eventoId, cartao);
  const respondeuEmMs = Date.now() - inicio;
  expect(resposta.status).toBe(303);
  const [linha] = await meusIngressos(app.base, cookie);
  return { cookie, inicio, respondeuEmMs, codigo: linha!.codigo };
}

it.each(["4000000000000002", "4000000000000009"])(
  "o cartão %s é recusado e a vaga volta para a vitrine",
  async (cartao) => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: `Recusa ${cartao.slice(-4)}`, lotacao: "1" });
    const compra = await comprarNovo(id, cartao);

    await esperarStatus(app.base, compra.cookie, compra.codigo, "recusado", LIMITE_RAPIDO_MS);

    const pagina = (await textoDe(app.base, `/eventos/${id}`, compra.cookie)).texto;
    expect(pagina).toContain("Vagas disponíveis: 1");
    expect(pagina).toContain("Número do cartão");
  },
);

it.each([
  ["4000000000000003", "confirmado"],
  ["4000000000000004", "recusado"],
])("o cartão %s responde depressa, fica pendente por pelo menos 3 s e termina %s", async (cartao, final) => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: `Gateway lento ${cartao.slice(-4)}`, lotacao: "1" });
  const compra = await comprarNovo(id, cartao);
  expect(compra.respondeuEmMs).toBeLessThan(2000);

  await esperarStatus(app.base, compra.cookie, compra.codigo, final, LIMITE_LENTO_MS - (Date.now() - compra.inicio));
  expect(Date.now() - compra.inicio).toBeGreaterThanOrEqual(3000);
});

it("a resposta tardia de um ingresso de evento cancelado não desfaz a propagação: o ingresso fica cancelado e as vagas em zero", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cancelado com pendente", lotacao: "2" });
  const compra = await comprarNovo(id, "4000000000000003");
  await cancelarEvento(app.base, cookieOrganizador, id);
  expect((await linhaDoEvento(app.pool, id)).status).toBe("cancelado");

  await expect
    .poll(
      async () => {
        const { rows } = await app.pool.query<{ vencida: boolean }>(
          `select gateway_responde_em < now() - interval '1 second' as vencida
             from ingressos i join eventos e on e.id = i.evento_id where i.codigo = $1`,
          [compra.codigo],
        );
        return rows[0]!.vencida;
      },
      { timeout: LIMITE_LENTO_MS + 1000, interval: 100 },
    )
    .toBe(true);

  // A propagação do cancelamento já levou o pendente a cancelado e devolveu a vaga; a resposta vencida não desfaz.
  const [linha] = await meusIngressos(app.base, compra.cookie);
  expect(linha?.status).toBe("cancelado");
  expect(await vagasOcupadas(app.pool, id)).toBe(0);
});
