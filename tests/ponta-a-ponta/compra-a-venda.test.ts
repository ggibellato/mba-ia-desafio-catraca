import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaVitrine } from "./apoio-compra.ts";
import { camposDoEvento, cancelarEvento, criarEvento, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, enviar, subirApp } from "./apoio-http.ts";

const [organizadorA, , participanteDaSeed] = CONTAS_SEED;

let app: AppNoAr;
let cookieOrganizador: string;
let cookieParticipante: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
  cookieParticipante = await entrarComo(app.base, participanteDaSeed);
});
afterAll(() => app.fechar());

async function precosPagos(eventoId: number): Promise<number[]> {
  const { rows } = await app.pool.query<{ preco: number }>(
    "select preco_pago as preco from ingressos where evento_id = $1 order by id",
    [eventoId],
  );
  return rows.map((linha) => linha.preco);
}

it("a compra num evento publicado é aceita", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "À venda" });

  expect((await comprarPelaVitrine(app.base, cookieParticipante, id)).status).toBe(303);
  expect(await precosPagos(id)).toHaveLength(1);
});

it("a compra direta num rascunho, num id inexistente ou num id inválido não encontra a página", async () => {
  const rascunho = await criarEvento(app.base, cookieOrganizador, { nome: "Ainda rascunho" });

  for (const alvo of [rascunho, 999_999_999, "abc"]) {
    const resposta = await comprarPelaVitrine(app.base, cookieParticipante, alvo);
    expect(resposta.status).toBe(404);
    expect(await resposta.text()).toContain("Página não encontrada");
  }
  expect(await precosPagos(rascunho)).toEqual([]);
});

it("depois de o preço mudar de R$ 100,00 para R$ 150,00, a compra seguinte paga o novo e a anterior fica com o antigo", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Preço que muda", preco: "100,00" });
  await comprarPelaVitrine(app.base, cookieParticipante, id);

  const edicao = await enviar(
    app.base,
    `/organizador/eventos/${id}/editar`,
    camposDoEvento({ nome: "Preço que muda", preco: "150,00" }),
    cookieOrganizador,
  );
  expect(edicao.status).toBe(303);
  await comprarPelaVitrine(app.base, cookieParticipante, id);

  expect(await precosPagos(id)).toEqual([10000, 15000]);
});

it("o evento cancelado mostra só o aviso, sem compra nem vagas, e a compra direta é recusada", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Vai ser cancelado" });
  await cancelarEvento(app.base, cookieOrganizador, id);

  for (const cookie of [cookieParticipante, undefined]) {
    const pagina = await textoDe(app.base, `/eventos/${id}`, cookie);
    expect(pagina.status).toBe(200);
    expect(pagina.texto).toContain("Evento cancelado");
    for (const ausente of ["Comprar", "Entrar para comprar", "Vagas disponíveis"]) {
      expect(pagina.texto).not.toContain(ausente);
    }
  }

  const compra = await comprarPelaVitrine(app.base, cookieParticipante, id);
  expect(compra.status).toBe(409);
  expect(await compra.text()).toContain("Evento cancelado");
  expect(await precosPagos(id)).toEqual([]);
});
