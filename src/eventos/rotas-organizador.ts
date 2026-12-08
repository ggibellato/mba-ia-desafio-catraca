import type { FastifyInstance, FastifyReply } from "fastify";
import type pg from "pg";
import { fazerCheckin } from "../checkin/checkin.ts";
import { mensagemDoCheckin } from "../checkin/mensagens.ts";
import type { Conta } from "../contas/repositorio.ts";
import { naoEncontrada } from "../paginas/respostas.ts";
import { calcularPainel } from "../painel/painel.ts";
import { contaLogada } from "../sessao/sessao.ts";
import { acoesPermitidas, permite } from "./acoes.ts";
import { paraCampoDataHora } from "./datas.ts";
import { paraExibir } from "./exibicao.ts";
import { paraCampoPreco } from "./formato.ts";
import {
  buscarDoOrganizador,
  cancelar,
  criar,
  editar,
  type Evento,
  lerIdDoEvento,
  listarDoOrganizador,
  publicar,
} from "./repositorio.ts";
import { type ErrosDoFormulario, validarEvento, type ValoresDoFormulario } from "./validacao.ts";

type Formulario = Record<string, string | undefined>;
type ComId = { Params: { id: string } };
type ComIdEFormulario = { Params: { id: string }; Body: Formulario };
type Requisicao = { params: { id: string }; conta: Conta | null };

function valoresDoEvento(evento: Evento): ValoresDoFormulario {
  return {
    nome: evento.nome,
    inicio: paraCampoDataHora(evento.inicio),
    local: evento.local,
    lotacao: String(evento.lotacao),
    preco: paraCampoPreco(evento.preco),
  };
}

const VALORES_VAZIOS: ValoresDoFormulario = { nome: "", inicio: "", local: "", lotacao: "", preco: "" };

const indisponivel = (evento: Evento) => `Esta ação não está disponível para um evento ${evento.status}.`;

export async function rotasDoOrganizador(app: FastifyInstance, { pool }: { pool: pg.Pool }): Promise<void> {
  // Toda resposta que mostra a página de gestão traz o painel, lido na hora (R04, R12).
  async function gestao(
    reply: FastifyReply,
    conta: Conta | null,
    evento: Evento,
    mensagens: { aviso?: string; checkin?: string } = {},
  ) {
    return reply.viewAsync("organizador/evento.eta", {
      titulo: evento.nome,
      conta,
      evento: paraExibir(evento),
      acoes: acoesPermitidas(evento.status),
      painel: await calcularPainel(pool, evento.id),
      ...mensagens,
    });
  }

  function formulario(
    reply: FastifyReply,
    conta: Conta | null,
    evento: Evento | null,
    valores: ValoresDoFormulario,
    erros: ErrosDoFormulario,
  ) {
    return reply.viewAsync("organizador/evento-form.eta", {
      titulo: evento ? "Editar evento" : "Criar evento",
      conta,
      acao: evento ? `/organizador/eventos/${evento.id}/editar` : "/organizador/eventos",
      botao: evento ? "Salvar" : "Criar evento",
      valores,
      erros,
    });
  }

  async function eventoDaConta(id: string, conta: Conta): Promise<Evento | null> {
    const numero = lerIdDoEvento(id);
    return numero === null ? null : buscarDoOrganizador(pool, numero, conta.id);
  }

  // Resposta comum quando a ação não pode seguir: 404 se o evento não é da conta,
  // 409 com a página de gestão se o status não permite a ação.
  function recusar(reply: FastifyReply, conta: Conta | null, evento: Evento | null) {
    if (!evento) return naoEncontrada(reply, conta);
    return gestao(reply.code(409), conta, evento, { aviso: indisponivel(evento) });
  }

  // O evento do endereço, se é da conta logada; senão null.
  function eventoDoPedido(request: Requisicao): Promise<Evento | null> {
    return eventoDaConta(request.params.id, contaLogada(request));
  }

  // Depois do UPDATE condicional: se a linha não mudou (o evento mudou entre a leitura
  // e a escrita), responde com o estado atual.
  async function depoisDeAlterar(request: Requisicao, reply: FastifyReply, evento: Evento, alterou: boolean) {
    if (alterou) return reply.redirect(`/organizador/eventos/${evento.id}`, 303);
    return recusar(reply, request.conta, await eventoDoPedido(request));
  }

  app.get("/", async (request, reply) => {
    const eventos = (await listarDoOrganizador(pool, contaLogada(request).id)).map(paraExibir);
    return reply.viewAsync("organizador/inicio.eta", { titulo: "Meus eventos", conta: request.conta, eventos });
  });

  app.get("/eventos/novo", async (request, reply) => formulario(reply, request.conta, null, VALORES_VAZIOS, {}));

  app.post<{ Body: Formulario }>("/eventos", async (request, reply) => {
    const resultado = validarEvento(request.body, new Date());
    if (!resultado.ok) return formulario(reply.code(422), request.conta, null, resultado.valores, resultado.erros);
    const evento = await criar(pool, contaLogada(request).id, resultado.dados);
    return reply.redirect(`/organizador/eventos/${evento.id}`, 303);
  });

  app.get<ComId>("/eventos/:id", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    return evento ? gestao(reply, request.conta, evento) : naoEncontrada(reply, request.conta);
  });

  app.post<ComId>("/eventos/:id/publicar", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    if (!evento || !permite(evento.status, "publicar")) return recusar(reply, request.conta, evento);
    return depoisDeAlterar(request, reply, evento, await publicar(pool, evento.id, contaLogada(request).id));
  });

  app.get<ComId>("/eventos/:id/editar", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    if (!evento || !permite(evento.status, "editar")) return recusar(reply, request.conta, evento);
    return formulario(reply, request.conta, evento, valoresDoEvento(evento), {});
  });

  app.post<ComIdEFormulario>("/eventos/:id/editar", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    if (!evento || !permite(evento.status, "editar")) return recusar(reply, request.conta, evento);
    const resultado = validarEvento(request.body, new Date(), evento.vagasOcupadas);
    if (!resultado.ok) return formulario(reply.code(422), request.conta, evento, resultado.valores, resultado.erros);
    return depoisDeAlterar(request, reply, evento, await editar(pool, evento.id, contaLogada(request).id, resultado.dados));
  });

  app.get<ComId>("/eventos/:id/cancelar", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    if (!evento || !permite(evento.status, "cancelar")) return recusar(reply, request.conta, evento);
    return reply.viewAsync("organizador/cancelar.eta", {
      titulo: "Cancelar evento",
      conta: request.conta,
      evento: paraExibir(evento),
    });
  });

  app.post<ComId>("/eventos/:id/cancelar", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    if (!evento || !permite(evento.status, "cancelar")) return recusar(reply, request.conta, evento);
    return depoisDeAlterar(request, reply, evento, await cancelar(pool, evento.id, contaLogada(request).id));
  });

  // As cinco mensagens de R10 são resultados normais do check-in: 200 com a página e o campo vazio.
  app.post<{ Params: { id: string }; Body: { codigo?: string | string[] } }>("/eventos/:id/checkin", async (request, reply) => {
    const evento = await eventoDoPedido(request);
    if (!evento || !permite(evento.status, "checkin")) return recusar(reply, request.conta, evento);
    const codigo = request.body?.codigo;
    const { resultado, statusDoEvento } = await fazerCheckin(pool, evento.id, typeof codigo === "string" ? codigo : "");
    // A página mostra o status lido sob a trava: o evento pode ter sido cancelado no meio.
    return gestao(reply, request.conta, { ...evento, status: statusDoEvento }, { checkin: mensagemDoCheckin(resultado) });
  });
}
