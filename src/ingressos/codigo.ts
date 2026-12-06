import { randomInt } from "node:crypto";

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TAMANHO = 8;

export function sortearCodigo(): string {
  return Array.from({ length: TAMANHO }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
}
