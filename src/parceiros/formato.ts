// Respostas da API montadas campo a campo, com os nomes do contrato fixo e nada além deles.
import { paraIsoComFuso } from "../eventos/datas.ts";
import type { Evento } from "../eventos/repositorio.ts";
import type { Ingresso } from "../ingressos/compra.ts";
import type { IngressoParaConsulta } from "../ingressos/repositorio.ts";
import { vagasDisponiveis } from "../ingressos/vagas.ts";
import { idDoEvento, idDoIngresso } from "./ids.ts";

export type CodigoDeErro = "unauthorized" | "invalid_request" | "event_not_available" | "sold_out" | "ticket_not_found";

export function eventoParaApi(evento: Evento) {
  return {
    id: idDoEvento(evento.id),
    name: evento.nome,
    startsAt: paraIsoComFuso(evento.inicio),
    priceCents: evento.preco,
    availableSeats: vagasDisponiveis(evento),
  };
}

export function compraParaApi(ingresso: Ingresso) {
  return { ticketId: idDoIngresso(ingresso.id), code: ingresso.codigo, status: ingresso.status };
}

export function ingressoParaApi(ingresso: IngressoParaConsulta) {
  return {
    ticketId: idDoIngresso(ingresso.id),
    code: ingresso.codigo,
    eventId: idDoEvento(ingresso.eventoId),
    status: ingresso.status,
    checkedIn: ingresso.checkedIn,
  };
}

export function erroDaApi(codigo: CodigoDeErro) {
  return { error: codigo };
}
