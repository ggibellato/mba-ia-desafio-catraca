import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contarContasComEmail } from "../apoio.ts";
import { abrir, type AppNoAr, cookieDaSessao, emailNovo, entrar, enviar, subirApp } from "./apoio-http.ts";

let app: AppNoAr;
beforeAll(async () => {
  app = await subirApp();
});
afterAll(() => app.fechar());

describe("cadastro, saída e entrada de um participante", () => {
  const email = emailNovo();
  const senha = "senha-do-participante";
  let cookie: string | undefined;

  it("criar conta leva à página inicial já logado, com o nome e Sair no cabeçalho", async () => {
    const resposta = await enviar(app.base, "/criar-conta", { nome: "Carla Teste", email, senha });
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("/");
    cookie = cookieDaSessao(resposta);
    expect(cookie).toBeDefined();

    const inicio = await (await abrir(app.base, "/", cookie)).text();
    expect(inicio).toContain("Carla Teste");
    expect(inicio).toContain("Sair");
    expect(inicio).not.toContain("Área do organizador");
    expect(inicio).not.toContain("Criar conta");
  });

  it("logado, /criar-conta e /entrar levam à página inicial", async () => {
    for (const caminho of ["/criar-conta", "/entrar"]) {
      const resposta = await abrir(app.base, caminho, cookie);
      expect(resposta.status).toBe(303);
      expect(resposta.headers.get("location")).toBe("/");
    }
  });

  it("sair apaga a sessão e o cabeçalho volta a ser o de visitante", async () => {
    const resposta = await enviar(app.base, "/sair", {}, cookie);
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("/");

    const inicio = await (await abrir(app.base, "/", cookie)).text();
    expect(inicio).toContain("Entrar");
    expect(inicio).toContain("Criar conta");
    expect(inicio).not.toContain("Carla Teste");
  });

  it("entrar de novo com o mesmo e-mail e senha mostra o nome", async () => {
    const resposta = await entrar(app.base, { email, senha });
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("/");

    const inicio = await (await abrir(app.base, "/", cookieDaSessao(resposta))).text();
    expect(inicio).toContain("Carla Teste");
  });

  it("o mesmo e-mail em maiúsculas é recusado, com os valores mantidos", async () => {
    const resposta = await enviar(app.base, "/criar-conta", { nome: "Outra Pessoa", email: email.toUpperCase(), senha });
    expect(resposta.status).toBe(422);
    const pagina = await resposta.text();
    expect(pagina).toContain("Este e-mail já está em uso");
    expect(pagina).toContain('value="Outra Pessoa"');
    expect(pagina).toContain(`value="${email.toUpperCase()}"`);
    expect(cookieDaSessao(resposta)).toBeUndefined();
    expect(await contarContasComEmail(app.pool, email)).toBe(1);
  });
});

describe("validação do cadastro", () => {
  it("nome vazio e e-mail inválido mostram o erro de cada campo e não criam conta", async () => {
    const resposta = await enviar(app.base, "/criar-conta", { nome: "  ", email: "nao-e-email", senha: "x" });
    expect(resposta.status).toBe(422);
    const pagina = await resposta.text();
    expect(pagina).toContain("Campo obrigatório");
    expect(pagina).toContain("E-mail inválido");
    expect(pagina).toContain('value="nao-e-email"');
    expect(await contarContasComEmail(app.pool, "nao-e-email")).toBe(0);
  });

  it("senha vazia é campo obrigatório", async () => {
    const email = emailNovo();
    const resposta = await enviar(app.base, "/criar-conta", { nome: "Sem Senha", email, senha: "" });
    expect(resposta.status).toBe(422);
    expect(await resposta.text()).toContain("Campo obrigatório");
    expect(await contarContasComEmail(app.pool, email)).toBe(0);
  });
});

describe("entrada com credenciais erradas", () => {
  it("senha errada e e-mail inexistente dão a mesma mensagem, sem dizer qual errou", async () => {
    const senhaErrada = await entrar(app.base, { email: "participante@catraca.local", senha: "errada" });
    const emailInexistente = await entrar(app.base, { email: emailNovo(), senha: "qualquer" });
    for (const resposta of [senhaErrada, emailInexistente]) {
      expect(resposta.status).toBe(401);
      expect(await resposta.text()).toContain("E-mail ou senha incorretos");
      expect(cookieDaSessao(resposta)).toBeUndefined();
    }
  });
});
