import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { buscarPorId, lerIdDoEvento, listarAVenda } from "./repositorio.ts";
import { paraExibir } from "./rotas-organizador.ts";

export async function rotasDaVitrine(app: FastifyInstance, { pool }: { pool: pg.Pool }): Promise<void> {
  app.get("/", async (request, reply) => {
    const eventos = (await listarAVenda(pool)).map(paraExibir);
    return reply.viewAsync("inicio.eta", { titulo: "Catraca", conta: request.conta, eventos });
  });

  app.get<{ Params: { id: string } }>("/eventos/:id", async (request, reply) => {
    const id = lerIdDoEvento(request.params.id);
    const evento = id === null ? null : await buscarPorId(pool, id);
    if (!evento || evento.status === "rascunho") {
      return reply.code(404).viewAsync("nao-encontrada.eta", { titulo: "Página não encontrada", conta: request.conta });
    }
    return reply.viewAsync("evento.eta", { titulo: evento.nome, conta: request.conta, evento: paraExibir(evento) });
  });
}
