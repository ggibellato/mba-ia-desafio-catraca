import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { rotasDoOrganizador } from "../eventos/rotas-organizador.ts";
import { rotasDaVitrine } from "../eventos/rotas-vitrine.ts";
import { rotasDeIngressos } from "../ingressos/rotas.ts";
import { exigirOrganizador } from "../sessao/sessao.ts";
import { naoEncontrada } from "./respostas.ts";

async function areaDoOrganizador(app: FastifyInstance, { pool }: { pool: pg.Pool }): Promise<void> {
  app.addHook("preHandler", exigirOrganizador);
  await app.register(rotasDoOrganizador, { pool });

  app.get("/*", async (request, reply) => naoEncontrada(reply, request.conta));
}

export async function rotasPaginas(
  app: FastifyInstance,
  { pool, fatorAtraso }: { pool: pg.Pool; fatorAtraso: number },
): Promise<void> {
  app.get("/saude", async () => ({ status: "ok" }));

  await app.register(rotasDaVitrine, { pool });
  await app.register(rotasDeIngressos, { pool, fatorAtraso });

  await app.register(areaDoOrganizador, { prefix: "/organizador", pool });
}
