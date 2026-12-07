export type StatusDoEvento = "rascunho" | "publicado" | "cancelado";

export type AcaoDoEvento = "publicar" | "editar" | "cancelar" | "checkin";

// O que cada ação exige do status do evento. Fonte única para o UPDATE condicional
// do repositório, a barreira das rotas do organizador e os botões da página de gestão.
export const STATUS_QUE_PERMITEM: Record<AcaoDoEvento, readonly StatusDoEvento[]> = {
  publicar: ["rascunho"],
  editar: ["rascunho", "publicado"],
  cancelar: ["publicado"],
  checkin: ["publicado", "cancelado"],
};

export function permite(status: StatusDoEvento, acao: AcaoDoEvento): boolean {
  return STATUS_QUE_PERMITEM[acao].includes(status);
}

export function acoesPermitidas(status: StatusDoEvento): Record<AcaoDoEvento, boolean> {
  const acoes = Object.keys(STATUS_QUE_PERMITEM) as AcaoDoEvento[];
  return Object.fromEntries(acoes.map((acao) => [acao, permite(status, acao)])) as Record<AcaoDoEvento, boolean>;
}
