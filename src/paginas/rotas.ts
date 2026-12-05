import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { rotasDoOrganizador } from "../eventos/rotas-organizador.ts";
import { rotasDaVitrine } from "../eventos/rotas-vitrine.ts";
import { exigirOrganizador } from "../sessao/sessao.ts";

async function areaDoOrganizador(app: FastifyInstance, { pool }: { pool: pg.Pool }): Promise<void> {
  app.addHook("preHandler", exigirOrganizador);
  await app.register(rotasDoOrganizador, { pool });

  app.get("/*", async (request, reply) =>
    reply.code(404).viewAsync("nao-encontrada.eta", { titulo: "Página não encontrada", conta: request.conta }),
  );
}

export async function rotasPaginas(app: FastifyInstance, { pool }: { pool: pg.Pool }): Promise<void> {
  app.get("/saude", async () => ({ status: "ok" }));

  await app.register(rotasDaVitrine, { pool });

  await app.register(areaDoOrganizador, { prefix: "/organizador", pool });
}
