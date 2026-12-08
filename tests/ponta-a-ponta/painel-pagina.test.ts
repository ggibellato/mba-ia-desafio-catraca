import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { statusDoEvento } from "../apoio.ts";
import {
  CARTAO_APROVA_LENTO,
  CARTAO_APROVA_RAPIDO,
  CARTAO_RECUSA_RAPIDO,
  comprarECodigo,
  esperarStatus,
} from "./apoio-compra.ts";
import { confirmadoPelaApi, fazerCheckinPelaPagina } from "./apoio-checkin.ts";
import { camposDoEvento, cancelarEvento, criarEvento, eventoAVenda, publicarEvento } from "./apoio-eventos.ts";
import { type AppNoAr, enviar, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";
import { emLinha, lerPainel, numerosDoPainel, ROTULOS } from "./apoio-painel.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;
let cookieParticipante: string;

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
  cookieParticipante = await participanteNovo(app.base);
});
afterAll(() => app.fechar());

const painel = async (eventoId: number) => emLinha((await lerPainel(app.base, cookieA, eventoId)).numeros);

const compraNaVitrine = (eventoId: number, cartao: string) =>
  comprarECodigo(app.base, cookieParticipante, eventoId, cartao);

describe("o bloco Painel na página de gestão (F07-AC1, X-F02-F07-1)", () => {
  it("aparece com os seis rótulos no rascunho, no publicado e no cancelado", async () => {
    const rascunho = await criarEvento(app.base, cookieA, { nome: "Painel rascunho", lotacao: "4" });
    const publicado = await eventoAVenda(app.base, cookieA, { nome: "Painel publicado" });
    const cancelado = await eventoAVenda(app.base, cookieA, { nome: "Painel cancelado" });
    await cancelarEvento(app.base, cookieA, cancelado);

    for (const id of [rascunho, publicado, cancelado]) {
      const { status, numeros, texto } = await lerPainel(app.base, cookieA, id);
      expect(status).toBe(200);
      expect(texto).toContain("<h2>Painel</h2>");
      expect(Object.keys(numeros)).toEqual([...ROTULOS]);
    }
    expect(await painel(rascunho)).toBe(
      "Confirmados 0;Pendentes 0;Check-ins 0;Vagas disponíveis 4;Receita R$ 0,00;Estornados 0",
    );
    expect((await lerPainel(app.base, cookieA, cancelado)).numeros["Vagas disponíveis"]).toBe("0");

    // Ação indisponível: a resposta 409 também é a página de gestão, com o painel.
    const indisponivel = await publicarEvento(app.base, cookieA, publicado);
    expect(indisponivel.status).toBe(409);
    expect(Object.keys(numerosDoPainel(await indisponivel.text()))).toEqual([...ROTULOS]);
  });
});

describe("compras da vitrine no painel (F07-AC2, F07-AC3, X-F03-F07-1)", () => {
  it("os números batem com a contagem por status; o recusado não conta nem ocupa vaga; recarregar atualiza", async () => {
    const id = await eventoAVenda(app.base, cookieA, { nome: "Painel vitrine", lotacao: "10", preco: "50,00" });
    const recusado = await compraNaVitrine(id, CARTAO_RECUSA_RAPIDO);
    await esperarStatus(app.base, cookieParticipante, recusado, "recusado", 2000);
    const confirmado = await compraNaVitrine(id, CARTAO_APROVA_RAPIDO);
    await esperarStatus(app.base, cookieParticipante, confirmado, "confirmado", 2000);
    const pendente = await compraNaVitrine(id, CARTAO_APROVA_LENTO);

    expect(await statusDoEvento(app.pool, id)).toEqual({ declined: 1, confirmed: 1, pending: 1 });
    expect(await painel(id)).toBe(
      "Confirmados 1;Pendentes 1;Check-ins 0;Vagas disponíveis 8;Receita R$ 50,00;Estornados 0",
    );

    await esperarStatus(app.base, cookieParticipante, pendente, "confirmado", 6000);
    expect(await painel(id)).toBe(
      "Confirmados 2;Pendentes 0;Check-ins 0;Vagas disponíveis 8;Receita R$ 100,00;Estornados 0",
    );
  });
});

function editar(eventoId: number, nome: string, mudancas: Record<string, string>): Promise<Response> {
  return enviar(app.base, `/organizador/eventos/${eventoId}/editar`, camposDoEvento({ nome, ...mudancas }), cookieA);
}

describe("receita com o preço vigente em cada compra (R03)", () => {
  it("R$ 100,00 com dois confirmados, preço R$ 150,00 e lotação 3, terceira compra → R$ 350,00 (F07-AC4)", async () => {
    const nome = "Painel preço";
    const id = await eventoAVenda(app.base, cookieA, { nome, lotacao: "2", preco: "100,00" });
    await confirmadoPelaApi(app.base, id);
    await confirmadoPelaApi(app.base, id);
    expect((await editar(id, nome, { lotacao: "3", preco: "150,00" })).status).toBe(303);
    await confirmadoPelaApi(app.base, id);

    expect(await painel(id)).toBe(
      "Confirmados 3;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 350,00;Estornados 0",
    );
  });

  it("um confirmado da vitrine e um da API, preço R$ 150,00, terceiro pela API → Confirmados 3 e R$ 350,00 (X-F04-F07-2)", async () => {
    const nome = "Painel canais";
    const id = await eventoAVenda(app.base, cookieA, { nome, lotacao: "5", preco: "100,00" });
    const daVitrine = await compraNaVitrine(id, CARTAO_APROVA_RAPIDO);
    await esperarStatus(app.base, cookieParticipante, daVitrine, "confirmado", 2000);
    await confirmadoPelaApi(app.base, id);
    expect((await editar(id, nome, { lotacao: "5", preco: "150,00" })).status).toBe(303);
    await confirmadoPelaApi(app.base, id);

    const { numeros } = await lerPainel(app.base, cookieA, id);
    expect(numeros).toMatchObject({ Confirmados: "3", Receita: "R$ 350,00" });
  });
});

describe("check-in no painel (X-F05-F07-1)", () => {
  it("Entrada liberada soma em Check-ins e o ingresso continua em Confirmados, já na resposta do check-in", async () => {
    const id = await eventoAVenda(app.base, cookieA, { nome: "Painel check-in", lotacao: "5" });
    const ingresso = await confirmadoPelaApi(app.base, id);
    await confirmadoPelaApi(app.base, id);

    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, id, ingresso.codigo);
    expect(resposta.mensagem).toBe("Entrada liberada");
    expect(numerosDoPainel(resposta.texto)).toMatchObject({ Confirmados: "2", "Check-ins": "1" });
    expect((await lerPainel(app.base, cookieA, id)).numeros).toMatchObject({ Confirmados: "2", "Check-ins": "1" });
  });
});
