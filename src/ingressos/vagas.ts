import type { Evento } from "../eventos/repositorio.ts";

export function vagasDisponiveis(evento: Pick<Evento, "status" | "lotacao" | "vagasOcupadas">): number {
  return evento.status === "cancelado" ? 0 : evento.lotacao - evento.vagasOcupadas;
}
