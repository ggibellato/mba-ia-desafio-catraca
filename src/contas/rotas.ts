import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { encerrarSessao, iniciarSessao } from "../sessao/sessao.ts";
import { buscarPorEmail, criarConta, EmailEmUso } from "./repositorio.ts";
import { conferirSenha } from "./senha.ts";

type Formulario = Record<string, string | undefined>;
type Erros = Partial<Record<"nome" | "email" | "senha", string>>;

const CAMPO_OBRIGATORIO = "Campo obrigatório";
const EMAIL_INVALIDO = "E-mail inválido";
const CREDENCIAIS_INCORRETAS = "E-mail ou senha incorretos";
const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarCadastro(nome: string, email: string, senha: string): Erros {
  const erros: Erros = {};
  if (!nome) erros.nome = CAMPO_OBRIGATORIO;
  if (!email) erros.email = CAMPO_OBRIGATORIO;
  else if (!FORMATO_DE_EMAIL.test(email)) erros.email = EMAIL_INVALIDO;
  if (!senha) erros.senha = CAMPO_OBRIGATORIO;
  return erros;
}

export async function rotasContas(app: FastifyInstance, { pool }: { pool: pg.Pool }): Promise<void> {
  app.addHook("preHandler", async (request, reply) => {
    if (request.conta && request.url !== "/sair") return reply.redirect("/", 303);
  });

  app.get("/criar-conta", async (request, reply) =>
    reply.viewAsync("criar-conta.eta", { titulo: "Criar conta", conta: request.conta, valores: {}, erros: {} }),
  );

  app.post<{ Body: Formulario }>("/criar-conta", async (request, reply) => {
    const nome = (request.body.nome ?? "").trim();
    const email = (request.body.email ?? "").trim();
    const senha = request.body.senha ?? "";
    const valores = { nome, email };
    const pagina = (erros: Erros) =>
      reply.code(422).viewAsync("criar-conta.eta", { titulo: "Criar conta", conta: null, valores, erros });

    const erros = validarCadastro(nome, email, senha);
    if (Object.keys(erros).length > 0) return pagina(erros);
    try {
      const conta = await criarConta(pool, { nome, email, senha }, "participante");
      await iniciarSessao(pool, reply, conta.id);
      return reply.redirect("/", 303);
    } catch (erro) {
      if (erro instanceof EmailEmUso) return pagina({ email: erro.message });
      throw erro;
    }
  });

  app.get("/entrar", async (request, reply) =>
    reply.viewAsync("entrar.eta", { titulo: "Entrar", conta: request.conta, valores: {}, erro: null }),
  );

  app.post<{ Body: Formulario }>("/entrar", async (request, reply) => {
    const email = (request.body.email ?? "").trim();
    const senha = request.body.senha ?? "";
    const conta = email && senha ? await buscarPorEmail(pool, email) : null;
    if (!conta || !(await conferirSenha(senha, conta.senhaHash))) {
      return reply
        .code(401)
        .viewAsync("entrar.eta", { titulo: "Entrar", conta: null, valores: { email }, erro: CREDENCIAIS_INCORRETAS });
    }
    await iniciarSessao(pool, reply, conta.id);
    return reply.redirect(conta.papel === "organizador" ? "/organizador" : "/", 303);
  });

  app.post("/sair", async (request, reply) => {
    await encerrarSessao(pool, request, reply);
    return reply.redirect("/", 303);
  });
}
