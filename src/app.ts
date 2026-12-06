import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import formbody from "@fastify/formbody";
import view from "@fastify/view";
import { Eta } from "eta";
import Fastify, { type FastifyInstance } from "fastify";
import type pg from "pg";
import { rotasContas } from "./contas/rotas.ts";
import { rotasPaginas } from "./paginas/rotas.ts";
import { rotasDeParceiros } from "./parceiros/rotas.ts";
import { registrarSessao } from "./sessao/sessao.ts";

export interface OpcoesApp {
  pool: pg.Pool;
  logger?: boolean;
  fatorAtraso?: number;
}

export async function criarApp({ pool, logger = true, fatorAtraso = 1 }: OpcoesApp): Promise<FastifyInstance> {
  const app = Fastify({ logger });
  await app.register(formbody);
  await app.register(cookie);
  await app.register(view, {
    engine: { eta: new Eta() },
    root: fileURLToPath(new URL("../views", import.meta.url)),
    layout: "layout.eta",
  });
  registrarSessao(app, pool);
  await app.register(rotasPaginas, { pool, fatorAtraso });
  await app.register(rotasContas, { pool });
  await app.register(rotasDeParceiros, { prefix: "/api/partner", pool, fatorAtraso });
  return app;
}
