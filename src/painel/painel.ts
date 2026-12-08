import type pg from "pg";
import { formatarPreco } from "../eventos/formato.ts";
import type { StatusDoEvento } from "../eventos/repositorio.ts";
import { vagasDisponiveis } from "../ingressos/vagas.ts";

// As contagens de um evento, lidas de uma vez; a receita em centavos.
export interface Contagens {
  status: StatusDoEvento;
  lotacao: number;
  confirmados: number;
  pendentes: number;
  checkins: number;
  receita: number;
  estornados: number;
}

// A receita soma como bigint (pode passar de 2³¹ centavos), que o pg entrega como texto.
type LinhaDoPainel = Omit<Contagens, "receita"> & { receita: string };

// Os seis números de R12, prontos para exibir.
export interface Painel {
  confirmados: number;
  pendentes: number;
  checkins: number;
  vagasDisponiveis: number;
  receita: string;
  estornados: number;
}

export function montarPainel(c: Contagens): Painel {
  return {
    confirmados: c.confirmados,
    pendentes: c.pendentes,
    checkins: c.checkins,
    vagasDisponiveis: vagasDisponiveis({ status: c.status, lotacao: c.lotacao, vagasOcupadas: c.pendentes + c.confirmados }),
    receita: formatarPreco(c.receita),
    estornados: c.estornados,
  };
}

// Um único comando lê o evento e as contagens dos ingressos dele: os seis números saem do mesmo
// instante e não se contradizem. Recusados e cancelados não entram em nenhum número; a receita é o
// preço pago em cada compra (o vigente na hora dela), só dos confirmados.
export async function calcularPainel(pool: pg.Pool, eventoId: number): Promise<Painel | null> {
  const { rows } = await pool.query<LinhaDoPainel>(
    `select e.status, e.lotacao,
            count(*) filter (where i.status = 'confirmed')::integer                  as confirmados,
            count(*) filter (where i.status = 'pending')::integer                    as pendentes,
            count(*) filter (where i.status = 'confirmed' and i.checked_in)::integer as checkins,
            coalesce(sum(i.preco_pago) filter (where i.status = 'confirmed'), 0)::bigint as receita,
            count(*) filter (where i.status = 'refunded')::integer                   as estornados
       from eventos e left join ingressos i on i.evento_id = e.id
      where e.id = $1
      group by e.id`,
    [eventoId],
  );
  const linha = rows[0];
  return linha ? montarPainel({ ...linha, receita: Number(linha.receita) }) : null;
}
