import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type pg from "pg";
import { criarApp } from "../../src/app.ts";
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
  const pararLaco = iniciarLacoDoGateway(pool);
  await app.listen({ host: "127.0.0.1", port: 0 });
  const { port } = app.server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    pool,
    fechar: async () => {
      await app.close();
      await pararLaco();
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
