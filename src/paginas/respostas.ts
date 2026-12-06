import type { FastifyReply } from "fastify";
import type { Conta } from "../contas/repositorio.ts";

export function naoEncontrada(reply: FastifyReply, conta: Conta | null) {
  return reply.code(404).viewAsync("nao-encontrada.eta", { titulo: "Página não encontrada", conta });
}
