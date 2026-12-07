import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { normalizarCodigo } from "../../src/checkin/checkin.ts";
import { CONTAS_SEED } from "../../src/seed.ts";
import { linhaDoIngresso } from "../integracao/apoio-ingressos.ts";
import { chamarApi, comprarPelaApi } from "./apoio-api.ts";
import { confirmadoPelaApi, fazerCheckinPelaPagina } from "./apoio-checkin.ts";
import {
  CARTAO_APROVA_LENTO,
  CARTAO_APROVA_RAPIDO,
  CARTAO_RECUSA_LENTO,
  CARTAO_RECUSA_RAPIDO,
  comprarPelaVitrine,
  esperarStatus,
  meusIngressos,
} from "./apoio-compra.ts";
import { criarEvento, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";

const [organizadorA, organizadorB] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;
let cookieParticipante: string;

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
  cookieParticipante = await participanteNovo(app.base);
});
afterAll(() => app.fechar());

const linha = (id: number) => linhaDoIngresso(app.pool, id);

async function idPeloCodigo(codigo: string): Promise<number> {
  const { rows } = await app.pool.query<{ id: number }>("select id::integer as id from ingressos where codigo = $1", [codigo]);
  return rows[0]!.id;
}

// Compra na vitrine e devolve o código do ingresso.
async function compraNaVitrine(eventoId: number, cartao: string): Promise<string> {
  const antes = new Set((await meusIngressos(app.base, cookieParticipante)).map((ingresso) => ingresso.codigo));
  await comprarPelaVitrine(app.base, cookieParticipante, eventoId, cartao);
  const nova = (await meusIngressos(app.base, cookieParticipante)).find(
    (ingresso) => ingresso.eventoId === eventoId && !antes.has(ingresso.codigo),
  );
  if (!nova) throw new Error("a compra na vitrine não gerou ingresso");
  return nova.codigo;
}

const eventoComVagas = (nome: string) => eventoAVenda(app.base, cookieA, { nome, lotacao: "10" });

describe("o campo de check-in na página de gestão (X-F02-F05-1)", () => {
  it("aparece num evento publicado e não num rascunho", async () => {
    const publicado = await eventoComVagas("Check-in campo");
    const pagina = (await textoDe(app.base, `/organizador/eventos/${publicado}`, cookieA)).texto;
    expect(pagina).toContain("Código do ingresso");
    expect(pagina).toContain("Fazer check-in");
    expect(pagina).toContain(`action="/organizador/eventos/${publicado}/checkin"`);

    const rascunho = await criarEvento(app.base, cookieA, { nome: "Check-in rascunho" });
    const paginaDoRascunho = (await textoDe(app.base, `/organizador/eventos/${rascunho}`, cookieA)).texto;
    expect(paginaDoRascunho).not.toContain("Código do ingresso");
    expect(paginaDoRascunho).not.toContain("Fazer check-in");
  });
});

describe("liberar a entrada (F05-AC1)", () => {
  it("ingresso confirmado da vitrine → Entrada liberada, campo vazio, status continua confirmed (X-F03-F05-1)", async () => {
    const eventoId = await eventoComVagas("Check-in vitrine");
    const codigo = await compraNaVitrine(eventoId, CARTAO_APROVA_RAPIDO);
    await esperarStatus(app.base, cookieParticipante, codigo, "confirmado", 3000);

    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, codigo);

    expect(resposta.status).toBe(200);
    expect(resposta.mensagem).toBe("Entrada liberada");
    expect(resposta.campoVazio).toBe(true);
    expect(await linha(await idPeloCodigo(codigo))).toEqual({ status: "confirmed", checked_in: true });
  });

  it("ingresso confirmado da API, em minúsculas e com espaços → Entrada liberada; a consulta mostra checkedIn true (X-F04-F05-1)", async () => {
    const eventoId = await eventoComVagas("Check-in API");
    const { ticketId, codigo, id } = await confirmadoPelaApi(app.base, eventoId);

    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, `  ${codigo.toLowerCase()} `);

    expect(resposta.status).toBe(200);
    expect(resposta.mensagem).toBe("Entrada liberada");
    const consulta = await chamarApi(app.base, `/api/partner/tickets/${ticketId}`);
    expect(consulta.corpo).toMatchObject({ status: "confirmed", checkedIn: true });
    expect((await linha(id)).status).toBe("confirmed");
  });
});

describe("o mesmo código não entra duas vezes (F05-AC2)", () => {
  it("o segundo check-in do mesmo código → Ingresso já utilizado", async () => {
    const eventoId = await eventoComVagas("Check-in repetido");
    const { codigo, id } = await confirmadoPelaApi(app.base, eventoId);

    expect((await fazerCheckinPelaPagina(app.base, cookieA, eventoId, codigo)).mensagem).toBe("Entrada liberada");
    const segunda = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, codigo);

    expect(segunda.status).toBe(200);
    expect(segunda.mensagem).toBe("Ingresso já utilizado");
    expect(segunda.campoVazio).toBe(true);
    expect(await linha(id)).toEqual({ status: "confirmed", checked_in: true });
  });

  it("dois envios simultâneos do mesmo código → um Entrada liberada e um Ingresso já utilizado", async () => {
    const eventoId = await eventoComVagas("Check-in simultâneo");
    const ingressos = await Promise.all([1, 2, 3].map(() => confirmadoPelaApi(app.base, eventoId)));
    for (const { codigo } of ingressos) {
      const respostas = await Promise.all([
        fazerCheckinPelaPagina(app.base, cookieA, eventoId, codigo),
        fazerCheckinPelaPagina(app.base, cookieA, eventoId, codigo),
      ]);
      expect(respostas.map((r) => r.mensagem).sort()).toEqual(["Entrada liberada", "Ingresso já utilizado"]);
    }
  });
});

describe("mensagem certa para quem não entra (F05-AC3 a AC5)", () => {
  let eventoId: number;

  beforeAll(async () => {
    eventoId = await eventoComVagas("Check-in recusas");
  });

  async function confereNegado(codigo: string, mensagem: string) {
    const id = await idPeloCodigo(normalizarCodigo(codigo));
    const antes = await linha(id);
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, codigo);
    expect(resposta.status).toBe(200);
    expect(resposta.mensagem).toBe(mensagem);
    expect(resposta.campoVazio).toBe(true);
    expect(await linha(id)).toEqual({ ...antes, checked_in: false });
    return resposta;
  }

  it("pendente da vitrine (0003) e da API (0004) → Ingresso não confirmado (X-F03-F05-1, X-F04-F05-1)", async () => {
    const [daVitrine, compraDaApi] = await Promise.all([
      compraNaVitrine(eventoId, CARTAO_APROVA_LENTO),
      comprarPelaApi(app.base, eventoId, CARTAO_RECUSA_LENTO),
    ]);
    await confereNegado(daVitrine, "Ingresso não confirmado");
    await confereNegado((compraDaApi.corpo as { code: string }).code, "Ingresso não confirmado");
    expect((await linha(await idPeloCodigo(daVitrine))).status).toBe("pending");
  });

  it("recusado (0002) → Ingresso não confirmado", async () => {
    const codigo = await compraNaVitrine(eventoId, CARTAO_RECUSA_RAPIDO);
    await esperarStatus(app.base, cookieParticipante, codigo, "recusado", 3000);
    await confereNegado(codigo, "Ingresso não confirmado");
    expect((await linha(await idPeloCodigo(codigo))).status).toBe("declined");
  });

  it("campo codigo enviado duas vezes → Ingresso inválido para este evento, não erro", async () => {
    // enviar() recebe um objeto e não repete campo: o corpo vai escrito à mão.
    const resposta = await fetch(`${app.base}/organizador/eventos/${eventoId}/checkin`, {
      method: "POST",
      redirect: "manual",
      headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookieA },
      body: "codigo=AAAAAAAA&codigo=BBBBBBBB",
    });
    expect(resposta.status).toBe(200);
    expect(await resposta.text()).toContain('<p class="checkin" role="status">Ingresso inválido para este evento</p>');
  });

  it("código inexistente → Ingresso inválido para este evento", async () => {
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, eventoId, "ZZZZZZZZ");
    expect(resposta.status).toBe(200);
    expect(resposta.mensagem).toBe("Ingresso inválido para este evento");
    expect(resposta.campoVazio).toBe(true);
  });

  it("código de outro evento, do mesmo organizador ou do B → Ingresso inválido, sem revelar o outro evento (X-F02-F05-1)", async () => {
    const cookieB = await entrarComo(app.base, organizadorB!);
    const outros = await Promise.all([
      eventoComVagas("Outro evento do A"),
      eventoAVenda(app.base, cookieB, { nome: "Evento do organizador B", lotacao: "10" }),
    ]);
    const ingressos = await Promise.all(outros.map((outro) => confirmadoPelaApi(app.base, outro)));
    for (const { codigo, id } of ingressos) {
      const resposta = await confereNegado(codigo, "Ingresso inválido para este evento");
      expect(resposta.texto).not.toContain("Outro evento do A");
      expect(resposta.texto).not.toContain("Evento do organizador B");
      expect((await linha(id)).status).toBe("confirmed");
    }
  });
});
