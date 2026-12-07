import type pg from "pg";
import { iniciarLacoPeriodico, type OpcoesDoLaco } from "../banco/laco-periodico.ts";
import { propagarCancelamentosPendentes } from "./propagacao.ts";

export function iniciarLacoDaPropagacao(
  pool: pg.Pool,
  { intervaloMs = 1000, aoFalhar = console.error }: OpcoesDoLaco = {},
): () => Promise<void> {
  return iniciarLacoPeriodico(() => propagarCancelamentosPendentes(pool, aoFalhar), { intervaloMs, aoFalhar });
}
