export const DESLOCAMENTO_DO_FUSO = "-03:00";
const DESLOCAMENTO_EM_MS = -3 * 60 * 60 * 1000;
const CAMPO_DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function lerDataHora(texto: string): Date | null {
  if (!CAMPO_DATA_HORA.test(texto)) return null;
  const instante = new Date(`${texto}:00${DESLOCAMENTO_DO_FUSO}`);
  if (Number.isNaN(instante.getTime()) || paraCampoDataHora(instante) !== texto) return null;
  return instante;
}

function noFuso(instante: Date): Date {
  return new Date(instante.getTime() + DESLOCAMENTO_EM_MS);
}

const doisDigitos = (n: number) => n.toString().padStart(2, "0");

export function paraCampoDataHora(instante: Date): string {
  const d = noFuso(instante);
  return `${d.getUTCFullYear()}-${doisDigitos(d.getUTCMonth() + 1)}-${doisDigitos(d.getUTCDate())}T${doisDigitos(d.getUTCHours())}:${doisDigitos(d.getUTCMinutes())}`;
}

export function paraIsoComFuso(instante: Date): string {
  return `${paraCampoDataHora(instante)}:${doisDigitos(instante.getUTCSeconds())}${DESLOCAMENTO_DO_FUSO}`;
}

export function formatarDataHora(instante: Date): string {
  const d = noFuso(instante);
  return `${doisDigitos(d.getUTCDate())}/${doisDigitos(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${doisDigitos(d.getUTCHours())}:${doisDigitos(d.getUTCMinutes())}`;
}

export function estaNoFuturo(instante: Date, agora: Date): boolean {
  return instante.getTime() > agora.getTime();
}
