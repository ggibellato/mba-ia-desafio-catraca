import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { camposDoEvento, criarEvento, entrarComo, publicarEvento, textoDe } from "./apoio-eventos.ts";
import { abrir, type AppNoAr, enviar, subirApp } from "./apoio-http.ts";

const [organizadorA, organizadorB, participante] = CONTAS_SEED;
const NOME = "Evento só do A";

let app: AppNoAr;
let cookieA: string;
let cookieB: string;
let id: number;
let linhaAntes: unknown;

async function linhaDoEvento(): Promise<unknown> {
  const { rows } = await app.pool.query("select * from eventos where id = $1", [id]);
  return rows[0];
}

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
  cookieB = await entrarComo(app.base, organizadorB!);
  id = await criarEvento(app.base, cookieA, { nome: NOME });
  await publicarEvento(app.base, cookieA, id);
  linhaAntes = await linhaDoEvento();
});
afterAll(() => app.fechar());

describe("o organizador B não vê nem opera o evento do A", () => {
  it("Meus eventos do B não lista o evento", async () => {
    const lista = await textoDe(app.base, "/organizador", cookieB);
    expect(lista.texto).toContain("Meus eventos");
    expect(lista.texto).not.toContain(NOME);
  });

  it.each(["", "/editar", "/cancelar"])("GET /organizador/eventos/:id%s responde não encontrado, sem dado do evento", async (sufixo) => {
    const pagina = await textoDe(app.base, `/organizador/eventos/${id}${sufixo}`, cookieB);
    expect(pagina.status).toBe(404);
    expect(pagina.texto).toContain("Página não encontrada");
    expect(pagina.texto).not.toContain(NOME);
  });

  it.each([
    ["/publicar", {}],
    ["/cancelar", {}],
    ["/editar", camposDoEvento({ nome: "Invadido" })],
  ])("POST %s responde não encontrado e o evento não muda", async (sufixo, campos) => {
    const resposta = await enviar(app.base, `/organizador/eventos/${id}${sufixo}`, campos, cookieB);
    expect(resposta.status).toBe(404);
    expect(await resposta.text()).not.toContain(NOME);
    expect(await linhaDoEvento()).toEqual(linhaAntes);
  });

  it("um id que não existe responde igual a um evento de outro organizador", async () => {
    const pagina = await textoDe(app.base, "/organizador/eventos/999999999", cookieB);
    expect(pagina.status).toBe(404);
    expect(pagina.texto).toContain("Página não encontrada");
  });
});

describe("participante e visitante não alcançam a área de eventos", () => {
  it("o participante da seed recebe Acesso negado, sem dado do evento", async () => {
    const cookie = await entrarComo(app.base, participante!);
    for (const caminho of [`/organizador/eventos/${id}`, "/organizador/eventos/novo"]) {
      const pagina = await textoDe(app.base, caminho, cookie);
      expect(pagina.status).toBe(403);
      expect(pagina.texto).toContain("Acesso negado");
      expect(pagina.texto).not.toContain(NOME);
    }
  });

  it("o visitante é levado para Entrar, inclusive ao enviar o formulário, e nada é gravado", async () => {
    for (const caminho of [`/organizador/eventos/${id}`, "/organizador/eventos/novo"]) {
      const resposta = await abrir(app.base, caminho);
      expect(resposta.status).toBe(303);
      expect(resposta.headers.get("location")).toBe("/entrar");
    }
    const envio = await enviar(app.base, "/organizador/eventos", camposDoEvento({ nome: "Criado por visitante" }));
    expect(envio.status).toBe(303);
    expect(envio.headers.get("location")).toBe("/entrar");
    const { rows } = await app.pool.query("select count(*)::int as n from eventos where nome = 'Criado por visitante'");
    expect(rows[0].n).toBe(0);
  });

  it("com a sessão expirada, o envio do formulário também volta para Entrar sem gravar", async () => {
    const cookie = await entrarComo(app.base, organizadorA!);
    await app.pool.query("update sessoes set expira_em = now() - interval '1 minute' where token = $1", [cookie.split("=")[1]]);
    const envio = await enviar(app.base, "/organizador/eventos", camposDoEvento({ nome: "Sessão vencida" }), cookie);
    expect(envio.status).toBe(303);
    expect(envio.headers.get("location")).toBe("/entrar");
    const { rows } = await app.pool.query("select count(*)::int as n from eventos where nome = 'Sessão vencida'");
    expect(rows[0].n).toBe(0);
  });
});
