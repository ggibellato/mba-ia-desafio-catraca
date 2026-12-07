export type ResultadoDoCheckin = "invalido" | "evento_cancelado" | "nao_confirmado" | "ja_utilizado" | "liberado";

// Os textos exatos de R10, um por resultado.
const MENSAGENS: Record<ResultadoDoCheckin, string> = {
  invalido: "Ingresso inválido para este evento",
  evento_cancelado: "Evento cancelado",
  nao_confirmado: "Ingresso não confirmado",
  ja_utilizado: "Ingresso já utilizado",
  liberado: "Entrada liberada",
};

export function mensagemDoCheckin(resultado: ResultadoDoCheckin): string {
  return MENSAGENS[resultado];
}
