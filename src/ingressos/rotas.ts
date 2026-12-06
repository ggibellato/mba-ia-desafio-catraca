import type { FastifyInstance, FastifyReply } from "fastify";
import type pg from "pg";
import type { Conta } from "../contas/repositorio.ts";
import { paginaDoEvento } from "../eventos/exibicao.ts";
import { buscarPorId, lerIdDoEvento } from "../eventos/repositorio.ts";
import { naoEncontrada } from "../paginas/respostas.ts";
import { contaLogada, exigirParticipante } from "../sessao/sessao.ts";
import { comprar, type MotivoDaRecusa } from "./compra.ts";
import { listarDaConta } from "./repositorio.ts";
import { rotuloDoStatus } from "./status.ts";

const CODIGO_DA_RECUSA: Record<Exclude<MotivoDaRecusa, "inexistente">, number> = {
  cartao_invalido: 422,
  esgotado: 409,
  indisponivel: 409,
};

export async function rotasDeIngressos(
  app: FastifyInstance,
  { pool, fatorAtraso }: { pool: pg.Pool; fatorAtraso: number },
): Promise<void> {
  async function recusar(reply: FastifyReply, conta: Conta, eventoId: number, motivo: MotivoDaRecusa) {
    const evento = await buscarPorId(pool, eventoId);
    if (motivo === "inexistente" || !evento) return naoEncontrada(reply, conta);
    const erroDoCartao = motivo === "cartao_invalido" ? "O número do cartão precisa ter 16 dígitos" : undefined;
    return reply.code(CODIGO_DA_RECUSA[motivo]).viewAsync("evento.eta", paginaDoEvento(evento, conta, erroDoCartao));
  }

  app.post<{ Params: { id: string }; Body: Record<string, string | undefined> }>(
    "/eventos/:id/comprar",
    { preHandler: exigirParticipante },
    async (request, reply) => {
      const conta = contaLogada(request);
      const eventoId = lerIdDoEvento(request.params.id);
      if (eventoId === null) return naoEncontrada(reply, conta);
      const resultado = await comprar(
        pool,
        { eventoId, canal: "vitrine", contaId: conta.id, email: conta.email, cartao: request.body?.cartao ?? "" },
        { agora: new Date(), sortear: Math.random, fatorAtraso },
      );
      if (resultado.ok) return reply.redirect("/meus-ingressos", 303);
      return recusar(reply, conta, eventoId, resultado.motivo);
    },
  );

  app.get("/meus-ingressos", { preHandler: exigirParticipante }, async (request, reply) => {
    const conta = contaLogada(request);
    const ingressos = (await listarDaConta(pool, conta.id)).map((ingresso) => ({
      ...ingresso,
      rotulo: rotuloDoStatus(ingresso.status),
    }));
    return reply.viewAsync("meus-ingressos.eta", { titulo: "Meus ingressos", conta, ingressos });
  });
}
