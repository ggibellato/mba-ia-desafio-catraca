import type { Conta } from "../contas/repositorio.ts";
import { vagasDisponiveis } from "../ingressos/vagas.ts";
import { formatarDataHora } from "./datas.ts";
import { formatarPreco } from "./formato.ts";
import type { Evento } from "./repositorio.ts";

export type AreaDeCompra = "esgotado" | "entrar" | "formulario" | "so-participantes";

export function paraExibir(evento: Evento) {
  return {
    ...evento,
    quando: formatarDataHora(evento.inicio),
    precoExibido: formatarPreco(evento.preco),
    vagasDisponiveis: vagasDisponiveis(evento),
  };
}

function areaDeCompra(evento: Evento, conta: Conta | null): AreaDeCompra | null {
  if (evento.status !== "publicado") return null;
  if (vagasDisponiveis(evento) === 0) return "esgotado";
  if (!conta) return "entrar";
  return conta.papel === "participante" ? "formulario" : "so-participantes";
}

export function paginaDoEvento(evento: Evento, conta: Conta | null, erroDoCartao?: string) {
  return { titulo: evento.nome, conta, evento: paraExibir(evento), compra: areaDeCompra(evento, conta), erroDoCartao };
}
