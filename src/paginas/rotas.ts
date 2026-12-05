import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { exigirOrganizador } from "../sessao/sessao.ts";

async function areaDoOrganizador(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", exigirOrganizador);

  app.get("/", async (request, reply) =>
    reply.viewAsync("organizador/inicio.eta", { titulo: "Área do organizador", conta: request.conta }),
  );

  app.get("/*", async (request, reply) =>
    reply.code(404).viewAsync("nao-encontrada.eta", { titulo: "Página não encontrada", conta: request.conta }),
  );
}

export async function rotasPaginas(app: FastifyInstance, _opcoes: { pool: pg.Pool }): Promise<void> {
  app.get("/saude", async () => ({ status: "ok" }));

  app.get("/", async (request, reply) => reply.viewAsync("inicio.eta", { titulo: "Catraca", conta: request.conta }));

  await app.register(areaDoOrganizador, { prefix: "/organizador" });
}
