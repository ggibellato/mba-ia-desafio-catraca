import type pg from "pg";
import { emTransacao } from "../banco/transacao.ts";

type AoFalhar = (erro: unknown) => void;

export interface OpcoesDoLaco {
  intervaloMs?: number;
  aoFalhar?: AoFalhar;
}

const LOTE = 100;

export async function aplicarRespostasVencidas(pool: pg.Pool, aoFalhar: AoFalhar = console.error): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `select i.id::integer as id from ingressos i join eventos e on e.id = i.evento_id
      where i.status = 'pending' and i.gateway_responde_em <= now() and e.status <> 'cancelado'
      order by i.gateway_responde_em limit $1`,
    [LOTE],
  );
  let aplicadas = 0;
  for (const { id } of rows) {
    try {
      if (await aplicarResposta(pool, id)) aplicadas++;
    } catch (erro) {
      aoFalhar(erro);
    }
  }
  return aplicadas;
}

function aplicarResposta(pool: pg.Pool, ingressoId: number): Promise<boolean> {
  return emTransacao(pool, async (cliente) => {
    const evento = await cliente.query<{ status: string }>(
      `select e.status from eventos e join ingressos i on i.evento_id = e.id
        where i.id = $1 for update of e`,
      [ingressoId],
    );
    if (evento.rows[0]?.status === "cancelado") return false;
    const aplicada = await cliente.query<{ eventoId: number; aprova: boolean }>(
      `update ingressos set status = case when gateway_aprova then 'confirmed' else 'declined' end
        where id = $1 and status = 'pending'
        returning evento_id::integer as "eventoId", gateway_aprova as aprova`,
      [ingressoId],
    );
    const ingresso = aplicada.rows[0];
    if (ingresso && !ingresso.aprova) {
      await cliente.query("update eventos set vagas_ocupadas = vagas_ocupadas - 1 where id = $1", [ingresso.eventoId]);
    }
    return ingresso !== undefined;
  });
}

export function iniciarLacoDoGateway(
  pool: pg.Pool,
  { intervaloMs = 250, aoFalhar = console.error }: OpcoesDoLaco = {},
): () => Promise<void> {
  let parado = false;
  let proxima: NodeJS.Timeout | undefined;
  let voltaAtual: Promise<void>;

  async function volta(): Promise<void> {
    try {
      await aplicarRespostasVencidas(pool, aoFalhar);
    } catch (erro) {
      aoFalhar(erro);
    }
    if (!parado) {
      proxima = setTimeout(() => {
        voltaAtual = volta();
      }, intervaloMs);
    }
  }

  voltaAtual = volta();
  return async () => {
    parado = true;
    clearTimeout(proxima);
    await voltaAtual;
  };
}
