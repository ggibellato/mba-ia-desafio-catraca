import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type pg from "pg";
import { criarApp } from "../../src/app.ts";
import { iniciarLacoDaPropagacao } from "../../src/cancelamento/laco-propagacao.ts";
import { iniciarLacoDoGateway } from "../../src/ingressos/laco-gateway.ts";
import { rodarSeed } from "../../src/seed.ts";
import { poolMigrado } from "../apoio.ts";

export interface AppNoAr {
  base: string;
  pool: pg.Pool;
  fechar: () => Promise<void>;
}

export async function subirApp({ fatorAtraso = 0.1 }: { fatorAtraso?: number } = {}): Promise<AppNoAr> {
  const pool = await poolMigrado();
  await rodarSeed(pool);
  const app = await criarApp({ pool, logger: false, fatorAtraso });
  const pararLacos = [iniciarLacoDoGateway(pool), iniciarLacoDaPropagacao(pool, { intervaloMs: 200 })];
  await app.listen({ host: "127.0.0.1", port: 0 });
  const { port } = app.server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    pool,
    fechar: async () => {
      await app.close();
      await Promise.all(pararLacos.map((parar) => parar()));
      await pool.end();
    },
  };
}

export function emailNovo(): string {
  return `teste-${randomUUID()}@exemplo.com`;
}

export function cookieDaSessao(resposta: Response): string | undefined {
  return resposta.headers
    .getSetCookie()
    .find((valor) => valor.startsWith("sessao=") && !valor.startsWith("sessao=;"))
    ?.split(";")[0];
}

export function abrir(base: string, caminho: string, cookie?: string): Promise<Response> {
  return fetch(base + caminho, { redirect: "manual", headers: cookie ? { cookie } : {} });
}

export function enviar(base: string, caminho: string, campos: Record<string, string>, cookie?: string): Promise<Response> {
  return fetch(base + caminho, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", ...(cookie ? { cookie } : {}) },
    body: new URLSearchParams(campos),
  });
}

type Credenciais = { email: string; senha: string };

export function entrar(base: string, conta: Credenciais): Promise<Response> {
  return enviar(base, "/entrar", { email: conta.email, senha: conta.senha });
}

export async function entrarComo(base: string, conta: Credenciais): Promise<string> {
  const cookie = cookieDaSessao(await entrar(base, conta));
  if (!cookie) throw new Error(`login de ${conta.email} falhou`);
  return cookie;
}

export async function participanteNovo(base: string): Promise<string> {
  const resposta = await enviar(base, "/criar-conta", { nome: "Participante Novo", email: emailNovo(), senha: "senha-forte-1" });
  const cookie = cookieDaSessao(resposta);
  if (!cookie) throw new Error(`criar conta respondeu ${resposta.status} sem sessão`);
  return cookie;
}

function tokenDaSessao(cookie: string): string {
  return cookie.replace("sessao=", "");
}

export async function expirarSessao(pool: pg.Pool, cookie: string): Promise<void> {
  await pool.query("update sessoes set expira_em = now() - interval '1 minute' where token = $1", [tokenDaSessao(cookie)]);
}

export async function sessaoExiste(pool: pg.Pool, cookie: string): Promise<boolean> {
  const { rowCount } = await pool.query("select 1 from sessoes where token = $1", [tokenDaSessao(cookie)]);
  return rowCount === 1;
}
