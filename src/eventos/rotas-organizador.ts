import type { FastifyInstance, FastifyReply } from "fastify";
import type pg from "pg";
import type { Conta } from "../contas/repositorio.ts";
import { naoEncontrada } from "../paginas/respostas.ts";
import { contaLogada } from "../sessao/sessao.ts";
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
  function gestao(reply: FastifyReply, conta: Conta | null, evento: Evento, aviso?: string) {
    return reply.viewAsync("organizador/evento.eta", { titulo: evento.nome, conta, evento: paraExibir(evento), aviso });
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

  async function aplicar(
    request: { params: { id: string }; conta: Conta | null },
    reply: FastifyReply,
    acao: (evento: Evento) => Promise<boolean>,
  ) {
    const evento = await eventoDaConta(request.params.id, contaLogada(request));
    if (!evento) return naoEncontrada(reply, request.conta);
    if (!(await acao(evento))) {
      const atual = await eventoDaConta(request.params.id, contaLogada(request));
      if (!atual) return naoEncontrada(reply, request.conta);
      return gestao(reply.code(409), request.conta, atual, indisponivel(atual));
    }
    return reply.redirect(`/organizador/eventos/${evento.id}`, 303);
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
    const evento = await eventoDaConta(request.params.id, contaLogada(request));
    return evento ? gestao(reply, request.conta, evento) : naoEncontrada(reply, request.conta);
  });

  app.post<ComId>("/eventos/:id/publicar", (request, reply) =>
    aplicar(request, reply, (evento) => publicar(pool, evento.id, contaLogada(request).id)),
  );

  app.get<ComId>("/eventos/:id/editar", async (request, reply) => {
    const evento = await eventoDaConta(request.params.id, contaLogada(request));
    if (!evento) return naoEncontrada(reply, request.conta);
    if (evento.status === "cancelado") return gestao(reply.code(409), request.conta, evento, indisponivel(evento));
    return formulario(reply, request.conta, evento, valoresDoEvento(evento), {});
  });

  app.post<ComIdEFormulario>("/eventos/:id/editar", async (request, reply) => {
    const evento = await eventoDaConta(request.params.id, contaLogada(request));
    if (!evento) return naoEncontrada(reply, request.conta);
    if (evento.status === "cancelado") return gestao(reply.code(409), request.conta, evento, indisponivel(evento));
    const resultado = validarEvento(request.body, new Date(), evento.vagasOcupadas);
    if (!resultado.ok) return formulario(reply.code(422), request.conta, evento, resultado.valores, resultado.erros);
    return aplicar(request, reply, () => editar(pool, evento.id, contaLogada(request).id, resultado.dados));
  });

  app.get<ComId>("/eventos/:id/cancelar", async (request, reply) => {
    const evento = await eventoDaConta(request.params.id, contaLogada(request));
    if (!evento) return naoEncontrada(reply, request.conta);
    if (evento.status !== "publicado") return gestao(reply.code(409), request.conta, evento, indisponivel(evento));
    return reply.viewAsync("organizador/cancelar.eta", {
      titulo: "Cancelar evento",
      conta: request.conta,
      evento: paraExibir(evento),
    });
  });

  app.post<ComId>("/eventos/:id/cancelar", (request, reply) =>
    aplicar(request, reply, (evento) => cancelar(pool, evento.id, contaLogada(request).id)),
  );
}
