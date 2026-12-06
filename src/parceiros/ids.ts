// Ids da API de parceiros: o número do banco com o prefixo do tipo. Só a forma que a própria
// API devolve é lida (sem zero à esquerda); qualquer outro texto é inexistente, sem consultar o
// banco. O limite de 15 dígitos é o mesmo dos ids das páginas e evita estourar o bigint.
const ID_DO_EVENTO = /^evt_([1-9]\d{0,14})$/;
const ID_DO_INGRESSO = /^tkt_([1-9]\d{0,14})$/;

export function idDoEvento(id: number): string {
  return `evt_${id}`;
}

export function idDoIngresso(id: number): string {
  return `tkt_${id}`;
}

export function lerIdDoEventoDaApi(texto: string): number | null {
  const numero = ID_DO_EVENTO.exec(texto)?.[1];
  return numero === undefined ? null : Number(numero);
}

export function lerIdDoIngresso(texto: string): number | null {
  const numero = ID_DO_INGRESSO.exec(texto)?.[1];
  return numero === undefined ? null : Number(numero);
}
