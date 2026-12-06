import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { CHAVE, chamarApi } from "./apoio-api.ts";
import { CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
import { type AppNoAr, subirApp } from "./apoio-http.ts";

let app: AppNoAr;

beforeAll(async () => {
  app = await subirApp();
});
afterAll(() => app.fechar());

const COMPRA = JSON.stringify({ buyerEmail: "ana@example.com", cardNumber: CARTAO_APROVA_RAPIDO });

const ROTAS = [
  { nome: "listagem", caminho: "/api/partner/events", metodo: "GET" },
  { nome: "consulta", caminho: "/api/partner/tickets/tkt_1", metodo: "GET" },
  { nome: "compra", caminho: "/api/partner/events/evt_1/purchases", metodo: "POST", corpo: COMPRA },
];

const CHAVES_RECUSADAS: [string, string | null][] = [
  ["sem o cabeçalho", null],
  ["com o cabeçalho vazio", ""],
  ["com uma chave errada", "errada"],
];

for (const rota of ROTAS) {
  it.each(CHAVES_RECUSADAS)(`${rota.nome} %s responde 401 unauthorized`, async (_caso, chave) => {
    const resposta = await chamarApi(app.base, rota.caminho, { metodo: rota.metodo, corpo: rota.corpo, chave });

    expect(resposta.status).toBe(401);
    expect(resposta.tipo).toMatch(/^application\/json/);
    expect(resposta.corpo).toEqual({ error: "unauthorized" });
  });

  it(`${rota.nome} aceita a chave da seed`, async () => {
    const resposta = await chamarApi(app.base, rota.caminho, { metodo: rota.metodo, corpo: rota.corpo });

    expect(resposta.status).not.toBe(401);
  });
}

it("a chave vem antes do corpo: sem chave e com JSON quebrado, 401", async () => {
  const resposta = await chamarApi(app.base, "/api/partner/events/evt_1/purchases", {
    metodo: "POST",
    corpo: "{x",
    chave: null,
  });

  expect(resposta.status).toBe(401);
  expect(resposta.corpo).toEqual({ error: "unauthorized" });
});

it("a chave documentada no README é a da seed", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");

  expect(readme).toMatch(new RegExp(`Chave de parceiro.*\`${CHAVE}\``));
});
