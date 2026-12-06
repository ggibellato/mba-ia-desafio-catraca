import type { FastifyReply } from "fastify";
import type { Conta } from "../contas/repositorio.ts";

// Renderiza e envia: serve tanto num handler quanto numa barreira (preHandler),
// onde o valor devolvido não é enviado sozinho.
async function paginaDeErro(reply: FastifyReply, codigo: number, view: string, dados: object) {
  const pagina = await reply.viewAsync(view, dados);
  return reply.code(codigo).send(pagina);
}

export function naoEncontrada(reply: FastifyReply, conta: Conta | null) {
  return paginaDeErro(reply, 404, "nao-encontrada.eta", { titulo: "Página não encontrada", conta });
}

const AREA_DO_PAPEL: Record<Conta["papel"], string> = {
  organizador: "organizadores",
  participante: "participantes",
};

export function acessoNegado(reply: FastifyReply, conta: Conta | null, papelExigido: Conta["papel"]) {
  return paginaDeErro(reply, 403, "acesso-negado.eta", {
    titulo: "Acesso negado",
    conta,
    area: AREA_DO_PAPEL[papelExigido],
  });
}
