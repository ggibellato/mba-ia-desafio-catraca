import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaApi } from "./apoio-api.ts";
import { confirmadoPelaApi } from "./apoio-checkin.ts";
import { CARTAO_APROVA_LENTO } from "./apoio-compra.ts";
import { cancelarEvento, eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";
import { emLinha, lerPainel } from "./apoio-painel.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

it("cancelar com um confirmado e um pendente: Vagas 0 na hora; depois da propagação, só Estornados 1 (X-F06-F07-1)", async () => {
  const id = await eventoAVenda(app.base, cookieA, { nome: "Painel cancela", lotacao: "5", preco: "50,00" });
  await confirmadoPelaApi(app.base, id);
  expect((await comprarPelaApi(app.base, id, CARTAO_APROVA_LENTO)).status).toBe(202);

  expect((await cancelarEvento(app.base, cookieA, id)).status).toBe(303);
  expect((await lerPainel(app.base, cookieA, id)).numeros["Vagas disponíveis"]).toBe("0");

  await expect
    .poll(async () => emLinha((await lerPainel(app.base, cookieA, id)).numeros), { timeout: 10_000, interval: 200 })
    .toBe("Confirmados 0;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 0,00;Estornados 1");
});
