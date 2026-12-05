import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { abrir, type AppNoAr, cookieDaSessao, enviar, subirApp } from "./apoio-http.ts";

const MARCA_DA_AREA = "Seus eventos";
const [organizadorA, organizadorB, participante] = CONTAS_SEED;

let app: AppNoAr;
beforeAll(async () => {
  app = await subirApp();
});
afterAll(() => app.fechar());

async function entrar(conta: { email: string; senha: string }): Promise<Response> {
  return enviar(app.base, "/entrar", { email: conta.email, senha: conta.senha });
}

describe("organizadores da seed", () => {
  for (const conta of [organizadorA, organizadorB]) {
    it(`${conta.nome} entra, é levado à área do organizador e tem o link no cabeçalho`, async () => {
      const login = await entrar(conta);
      expect(login.status).toBe(303);
      expect(login.headers.get("location")).toBe("/organizador");

      const area = await abrir(app.base, "/organizador", cookieDaSessao(login));
      expect(area.status).toBe(200);
      const pagina = await area.text();
      expect(pagina).toContain(MARCA_DA_AREA);
      expect(pagina).toContain(conta.nome);
      expect(pagina).toContain('href="/organizador"');
    });
  }
});

describe("quem não é organizador", () => {
  it("o participante recebe Acesso negado, sem nada da área, em qualquer endereço dela", async () => {
    const cookie = cookieDaSessao(await entrar(participante));
    for (const caminho of ["/organizador", "/organizador/qualquer"]) {
      const resposta = await abrir(app.base, caminho, cookie);
      expect(resposta.status).toBe(403);
      const pagina = await resposta.text();
      expect(pagina).toContain("Acesso negado");
      expect(pagina).not.toContain(MARCA_DA_AREA);
      expect(pagina).not.toContain('href="/organizador"');
    }
  });

  it("o visitante é levado para Entrar, em qualquer endereço da área", async () => {
    for (const caminho of ["/organizador", "/organizador/qualquer"]) {
      const resposta = await abrir(app.base, caminho);
      expect(resposta.status).toBe(303);
      expect(resposta.headers.get("location")).toBe("/entrar");
    }
  });

  it("com a sessão expirada, o organizador volta a ser visitante", async () => {
    const cookie = cookieDaSessao(await entrar(organizadorA))!;
    const token = cookie.split("=")[1];
    await app.pool.query("update sessoes set expira_em = now() - interval '1 minute' where token = $1", [token]);

    const resposta = await abrir(app.base, "/organizador", cookie);
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("/entrar");
    const { rowCount } = await app.pool.query("select 1 from sessoes where token = $1", [token]);
    expect(rowCount).toBe(0);
  });
});
