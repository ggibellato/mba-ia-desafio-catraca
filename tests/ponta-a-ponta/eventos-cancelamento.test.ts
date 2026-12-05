import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { camposDoEvento, cancelarEvento, criarEvento, entrarComo, publicarEvento, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, enviar, subirApp } from "./apoio-http.ts";

const [organizadorA, organizadorB] = CONTAS_SEED;
const NOME = "Cancelamento AC9";
const IRREVERSIVEL =
  "O cancelamento é irreversível: o evento sai da vitrine, não vende mais e não pode ser editado nem publicado de novo.";

let app: AppNoAr;
let cookieA: string;
let id: number;

async function linhaDoEvento(evento = id) {
  const { rows } = await app.pool.query("select * from eventos where id = $1", [evento]);
  return rows[0];
}

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
  id = await criarEvento(app.base, cookieA, { nome: NOME });
  await publicarEvento(app.base, cookieA, id);
});
afterAll(() => app.fechar());

describe("cancelar um evento publicado", () => {
  it("a confirmação explica que é irreversível e, sozinha, não muda nada", async () => {
    const confirmacao = await textoDe(app.base, `/organizador/eventos/${id}/cancelar`, cookieA);
    expect(confirmacao.status).toBe(200);
    expect(confirmacao.texto).toContain(IRREVERSIVEL);
    expect(confirmacao.texto).toContain("Confirmar cancelamento");
    expect(confirmacao.texto).toContain(`action="/organizador/eventos/${id}/cancelar"`);
    expect((await linhaDoEvento()).status).toBe("publicado");
  });

  it("o organizador B não cancela o evento do A", async () => {
    const cookieB = await entrarComo(app.base, organizadorB!);
    expect((await cancelarEvento(app.base, cookieB, id)).status).toBe(404);
    expect((await linhaDoEvento()).status).toBe("publicado");
  });

  it("confirmado, o evento fica cancelado, sai da vitrine e perde as ações", async () => {
    const resposta = await cancelarEvento(app.base, cookieA, id);
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe(`/organizador/eventos/${id}`);

    const linha = await linhaDoEvento();
    expect(linha.status).toBe("cancelado");
    expect(linha.cancelado_em).toBeInstanceOf(Date);

    expect((await textoDe(app.base, "/")).texto).not.toContain(NOME);
    const gestao = (await textoDe(app.base, `/organizador/eventos/${id}`, cookieA)).texto;
    expect(gestao).toContain("Evento cancelado");
    for (const acao of ["/publicar", "/editar", "/cancelar"]) expect(gestao).not.toContain(`/organizador/eventos/${id}${acao}`);
  });

  it("a página do evento na vitrine, pelo endereço direto, mostra os dados e o aviso, sem compra", async () => {
    const pagina = await textoDe(app.base, `/eventos/${id}`);
    expect(pagina.status).toBe(200);
    expect(pagina.texto).toContain(NOME);
    expect(pagina.texto).toContain("Evento cancelado");
    expect(pagina.texto).not.toContain("Comprar");
  });

  it("publicar, editar e cancelar de novo são recusados e nada muda", async () => {
    const antes = await linhaDoEvento();
    for (const [sufixo, campos] of [
      ["/publicar", {}],
      ["/editar", camposDoEvento({ nome: "Depois de cancelado" })],
      ["/cancelar", {}],
    ] as const) {
      const resposta = await enviar(app.base, `/organizador/eventos/${id}${sufixo}`, campos, cookieA);
      expect(resposta.status).toBe(409);
      expect(await resposta.text()).toContain("Esta ação não está disponível para um evento cancelado.");
    }
    for (const sufixo of ["/editar", "/cancelar"]) {
      expect((await textoDe(app.base, `/organizador/eventos/${id}${sufixo}`, cookieA)).status).toBe(409);
    }
    expect(await linhaDoEvento()).toEqual(antes);
  });
});

it("rascunho não oferece cancelar, e uma tentativa direta é recusada", async () => {
  const rascunho = await criarEvento(app.base, cookieA, { nome: "Rascunho não cancela" });

  expect((await textoDe(app.base, `/organizador/eventos/${rascunho}`, cookieA)).texto).not.toContain(
    `/organizador/eventos/${rascunho}/cancelar`,
  );
  expect((await cancelarEvento(app.base, cookieA, rascunho)).status).toBe(409);
  expect((await linhaDoEvento(rascunho)).status).toBe("rascunho");
});
