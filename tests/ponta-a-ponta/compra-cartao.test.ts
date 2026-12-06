import { afterAll, beforeAll, expect, it } from "vitest";
import { contarIngressos } from "../apoio.ts";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaVitrine } from "./apoio-compra.ts";
import { cancelarEvento, criarEvento, eventoAVenda, publicarEvento, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";

const [organizadorA, , participanteDaSeed] = CONTAS_SEED;
const MENSAGEM = "O número do cartão precisa ter 16 dígitos";

let app: AppNoAr;
let cookieParticipante: string;
let eventoId: number;

beforeAll(async () => {
  app = await subirApp();
  const cookieOrganizador = await entrarComo(app.base, organizadorA);
  cookieParticipante = await entrarComo(app.base, participanteDaSeed);
  eventoId = await eventoAVenda(app.base, cookieOrganizador, { nome: "Cartão inválido", lotacao: "3" });
});
afterAll(() => app.fechar());

it.each(["400000000000001", "40000000000000011", "400000000000000a", "4000 0000 0000 0001", ""])(
  "o cartão %j é recusado antes de criar o ingresso, com a mensagem junto ao campo vazio",
  async (cartao) => {
    const vagasAntes = (await textoDe(app.base, `/eventos/${eventoId}`, cookieParticipante)).texto.match(
      /Vagas disponíveis: \d+/,
    )?.[0];

    const resposta = await comprarPelaVitrine(app.base, cookieParticipante, eventoId, cartao);
    const pagina = await resposta.text();

    expect(resposta.status).toBe(422);
    expect(pagina).toContain(MENSAGEM);
    const campo = pagina.match(/<input id="cartao"[^>]*>/)?.[0];
    expect(campo).toContain('aria-invalid="true"');
    expect(campo).not.toContain("value=");
    if (cartao) expect(pagina).not.toContain(cartao);
    expect(vagasAntes).toBe("Vagas disponíveis: 3");
    expect(pagina).toContain(vagasAntes);
    expect(await contarIngressos(app.pool, eventoId)).toBe(0);
  },
);

it.each(["esgotado", "cancelado"])("num evento %s, o cartão inválido também mostra a mensagem", async (situacao) => {
  const cookieOrganizador = await entrarComo(app.base, organizadorA);
  const id = await criarEvento(app.base, cookieOrganizador, { nome: `Cartão inválido ${situacao}`, lotacao: "1" });
  await publicarEvento(app.base, cookieOrganizador, id);
  if (situacao === "esgotado") await comprarPelaVitrine(app.base, cookieParticipante, id);
  else await cancelarEvento(app.base, cookieOrganizador, id);

  const resposta = await comprarPelaVitrine(app.base, cookieParticipante, id, "400000000000001");

  expect(resposta.status).toBe(422);
  expect(await resposta.text()).toContain(MENSAGEM);
});
