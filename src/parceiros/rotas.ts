import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { listarAVenda } from "../eventos/repositorio.ts";
import { comprar, type MotivoDaRecusa } from "../ingressos/compra.ts";
import { buscarIngressoPorId } from "../ingressos/repositorio.ts";
import { chaveValida } from "./chave.ts";
import { lerPedidoDeCompra } from "./corpo.ts";
import { type CodigoDeErro, compraParaApi, erroDaApi, eventoParaApi, ingressoParaApi } from "./formato.ts";
import { lerIdDoEventoDaApi, lerIdDoIngresso } from "./ids.ts";

// Como cada recusa do núcleo de compra aparece na API. O cartão já foi validado pela regra
// mais estrita do corpo, então "cartao_invalido" não deveria chegar aqui.
const RECUSA_NA_API: Record<MotivoDaRecusa, { status: number; codigo: CodigoDeErro }> = {
  cartao_invalido: { status: 422, codigo: "invalid_request" },
  inexistente: { status: 404, codigo: "event_not_available" },
  indisponivel: { status: 404, codigo: "event_not_available" },
  esgotado: { status: 409, codigo: "sold_out" },
};

// API de parceiros (contrato fixo do brief), registrada com o prefixo /api/partner.
export async function rotasDeParceiros(
  app: FastifyInstance,
  { pool, fatorAtraso }: { pool: pg.Pool; fatorAtraso: number },
): Promise<void> {
  // A chave vem antes de tudo: o onRequest roda antes de o corpo ser lido.
  app.addHook("onRequest", async (request, reply) => {
    if (!(await chaveValida(pool, request.headers["x-api-key"]))) return reply.code(401).send(erroDaApi("unauthorized"));
  });

  // Todo corpo chega à rota como texto, e a própria API decide se ele é válido (sempre 422,
  // nunca o 400 ou 415 dos leitores padrão, nem um formulário aceito como compra). Fica
  // encapsulado neste plugin: as páginas continuam com os leitores delas.
  app.removeAllContentTypeParsers();
  app.addContentTypeParser("*", { parseAs: "string" }, (_request, corpo, pronto) => pronto(null, corpo));

  // Corpo acima do limite do servidor também é corpo inválido; os outros erros seguem o padrão.
  app.setErrorHandler((erro: { code?: string }, _request, reply) => {
    if (erro.code === "FST_ERR_CTP_BODY_TOO_LARGE") return reply.code(422).send(erroDaApi("invalid_request"));
    throw erro;
  });

  app.get("/events", async () => (await listarAVenda(pool)).map(eventoParaApi));

  // Ordem do contrato, depois da chave: corpo (422), evento (404), vaga (409).
  app.post<{ Params: { eventId: string }; Body: string | undefined }>(
    "/events/:eventId/purchases",
    async (request, reply) => {
      const pedido = lerPedidoDeCompra(request.headers["content-type"], request.body);
      if (!pedido) return reply.code(422).send(erroDaApi("invalid_request"));
      const eventoId = lerIdDoEventoDaApi(request.params.eventId);
      if (eventoId === null) return reply.code(404).send(erroDaApi("event_not_available"));
      const resultado = await comprar(
        pool,
        { eventoId, canal: "api", contaId: null, email: pedido.buyerEmail, cartao: pedido.cardNumber },
        { agora: new Date(), sortear: Math.random, fatorAtraso },
      );
      if (resultado.ok) return reply.code(202).send(compraParaApi(resultado.ingresso));
      const recusa = RECUSA_NA_API[resultado.motivo];
      return reply.code(recusa.status).send(erroDaApi(recusa.codigo));
    },
  );

  // Ingresso de qualquer canal; o status e o checkedIn são lidos do banco a cada consulta.
  app.get<{ Params: { ticketId: string } }>("/tickets/:ticketId", async (request, reply) => {
    const id = lerIdDoIngresso(request.params.ticketId);
    const ingresso = id === null ? null : await buscarIngressoPorId(pool, id);
    if (!ingresso) return reply.code(404).send(erroDaApi("ticket_not_found"));
    return ingressoParaApi(ingresso);
  });
}
