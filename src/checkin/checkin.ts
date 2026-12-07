import type pg from "pg";
import { emTransacao } from "../banco/transacao.ts";
import type { StatusDoEvento } from "../eventos/acoes.ts";
import type { ResultadoDoCheckin } from "./mensagens.ts";

export function normalizarCodigo(texto: string): string {
  return texto.trim().toUpperCase();
}

export interface Checkin {
  resultado: ResultadoDoCheckin;
  // O status do evento lido sob a trava: o que vale para a página mostrada depois.
  statusDoEvento: StatusDoEvento;
}

interface Leitura {
  evento_status: StatusDoEvento;
  id: string | null;
  status: string | null;
  checked_in: boolean | null;
}

// Decide a primeira situação verdadeira de R10 para o código neste evento e, só no caso
// de entrada liberada, marca checked_in. O evento é travado (for share) antes do ingresso,
// na ordem da compra, do laço do gateway e do cancelamento: enquanto o check-in decide, o
// evento não muda de status. Quem muda o status de um ingresso (laço do gateway, propagação
// do cancelamento) trava o evento com for update antes, então o status lido também não muda;
// zero linhas no UPDATE condicional só pode ser outro check-in que ganhou a corrida.
export function fazerCheckin(pool: pg.Pool, eventoId: number, codigoDigitado: string): Promise<Checkin> {
  const codigo = normalizarCodigo(codigoDigitado);
  return emTransacao(pool, async (cliente) => {
    const { rows } = await cliente.query<Leitura>(
      `select e.status as evento_status, i.id, i.status, i.checked_in
       from eventos e left join ingressos i on i.evento_id = e.id and i.codigo = $2
       where e.id = $1
       for share of e`,
      [eventoId, codigo],
    );
    const leitura = rows[0];
    if (!leitura) throw new Error(`evento ${eventoId} não existe`);
    const decidir = (resultado: ResultadoDoCheckin): Checkin => ({ resultado, statusDoEvento: leitura.evento_status });
    if (leitura.id === null) return decidir("invalido");
    if (leitura.evento_status === "cancelado") return decidir("evento_cancelado");
    if (leitura.status !== "confirmed") return decidir("nao_confirmado");
    if (leitura.checked_in) return decidir("ja_utilizado");
    const marcou = await cliente.query(
      "update ingressos set checked_in = true where id = $1 and status = 'confirmed' and not checked_in",
      [leitura.id],
    );
    return decidir(marcou.rowCount === 1 ? "liberado" : "ja_utilizado");
  });
}
