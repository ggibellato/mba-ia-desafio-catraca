import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type pg from "pg";
import type { Conta } from "../contas/repositorio.ts";

declare module "fastify" {
  interface FastifyRequest {
    conta: Conta | null;
  }
}

const COOKIE_SESSAO = "sessao";
const DURACAO_SEGUNDOS = 8 * 60 * 60;

export function registrarSessao(app: FastifyInstance, pool: pg.Pool): void {
  app.decorateRequest("conta", null);
  app.addHook("onRequest", async (request) => {
    const token = request.cookies[COOKIE_SESSAO];
    if (!token) return;
    const { rows } = await pool.query<Conta & { expirada: boolean }>(
      `select c.id::integer as id, c.nome, c.email, c.papel, s.expira_em <= now() as expirada
         from sessoes s join contas c on c.id = s.conta_id
        where s.token = $1`,
      [token],
    );
    const sessao = rows[0];
    if (!sessao) return;
    if (sessao.expirada) {
      await pool.query("delete from sessoes where token = $1", [token]);
      return;
    }
    request.conta = { id: sessao.id, nome: sessao.nome, email: sessao.email, papel: sessao.papel };
  });
}

export async function iniciarSessao(pool: pg.Pool, reply: FastifyReply, contaId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await pool.query("insert into sessoes (token, conta_id, expira_em) values ($1, $2, now() + make_interval(secs => $3))", [
    token,
    contaId,
    DURACAO_SEGUNDOS,
  ]);
  reply.setCookie(COOKIE_SESSAO, token, { path: "/", httpOnly: true, sameSite: "lax", maxAge: DURACAO_SEGUNDOS });
}

export async function encerrarSessao(pool: pg.Pool, request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = request.cookies[COOKIE_SESSAO];
  if (token) await pool.query("delete from sessoes where token = $1", [token]);
  reply.clearCookie(COOKIE_SESSAO, { path: "/" });
}

async function exigirPapel(
  papel: Conta["papel"],
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | undefined> {
  if (!request.conta) return reply.redirect("/entrar", 303);
  if (request.conta.papel !== papel) {
    const pagina = await reply.viewAsync("acesso-negado.eta", { titulo: "Acesso negado", conta: request.conta });
    return reply.code(403).type("text/html; charset=utf-8").send(pagina);
  }
  return undefined;
}

export function exigirOrganizador(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> {
  return exigirPapel("organizador", request, reply);
}

export function exigirParticipante(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> {
  return exigirPapel("participante", request, reply);
}

export function contaLogada(request: { conta: Conta | null }): Conta {
  if (!request.conta) throw new Error("rota com papel exigido sem conta logada: a barreira exigirPapel não rodou");
  return request.conta;
}
