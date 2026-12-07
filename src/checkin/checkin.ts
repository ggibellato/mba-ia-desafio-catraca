import type pg from "pg";
import { emTransacao } from "../banco/transacao.ts";
import type { ResultadoDoCheckin } from "./mensagens.ts";

export function normalizarCodigo(texto: string): string {
  return texto.trim().toUpperCase();
}

// Decide a primeira situação verdadeira de R10 para o código neste evento e, só no caso
// de entrada liberada, marca checked_in. O evento é travado antes do ingresso (a ordem da
// compra, do laço do gateway e do cancelamento): enquanto o check-in decide, o evento não
// muda de status. O UPDATE condicional garante uma única entrada por ingresso, mesmo com
// dois check-ins simultâneos do mesmo código.
export function fazerCheckin(pool: pg.Pool, eventoId: number, codigoDigitado: string): Promise<ResultadoDoCheckin> {
  const codigo = normalizarCodigo(codigoDigitado);
  return emTransacao(pool, async (cliente) => {
    const evento = await cliente.query<{ status: string }>("select status from eventos where id = $1 for share", [eventoId]);
    const { rows } = await cliente.query<{ id: string; status: string; checked_in: boolean }>(
      "select id, status, checked_in from ingressos where evento_id = $1 and codigo = $2",
      [eventoId, codigo],
    );
    const ingresso = rows[0];
    if (!ingresso) return "invalido";
    if (evento.rows[0]?.status === "cancelado") return "evento_cancelado";
    if (ingresso.status !== "confirmed") return "nao_confirmado";
    if (ingresso.checked_in) return "ja_utilizado";
    const marcou = await cliente.query(
      "update ingressos set checked_in = true where id = $1 and status = 'confirmed' and not checked_in",
      [ingresso.id],
    );
    return marcou.rowCount === 1 ? "liberado" : "ja_utilizado";
  });
}
