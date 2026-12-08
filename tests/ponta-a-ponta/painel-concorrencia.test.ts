import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaApi } from "./apoio-api.ts";
import { CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
import { eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";
import { lerPainel } from "./apoio-painel.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

it("30 compras simultâneas pela API num evento de lotação 5: em até 10 s, Confirmados 5 e Vagas disponíveis 0 (X-F04-F07-1)", async () => {
  const id = await eventoAVenda(app.base, cookieA, { nome: "Painel pico", lotacao: "5", preco: "10,00" });

  const respostas = await Promise.all(
    Array.from({ length: 30 }, (_, i) => comprarPelaApi(app.base, id, CARTAO_APROVA_RAPIDO, `pico-${i}@example.com`)),
  );
  expect(respostas.filter((resposta) => resposta.status === 202)).toHaveLength(5);

  await expect
    .poll(async () => (await lerPainel(app.base, cookieA, id)).numeros, { timeout: 10_000, interval: 200 })
    .toMatchObject({ Confirmados: "5", Pendentes: "0", "Vagas disponíveis": "0", Receita: "R$ 50,00" });
});
