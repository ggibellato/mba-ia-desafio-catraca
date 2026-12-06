import type pg from "pg";
import { emTransacao } from "../banco/transacao.ts";
import { cartaoValido } from "./cartao.ts";
import { sortearCodigo } from "./codigo.ts";
import { decidir, type OpcoesDoGateway, type RespostaDoGateway } from "./gateway-simulado.ts";
import type { StatusDoIngresso } from "./status.ts";

export type Canal = "vitrine" | "api";

export interface Ingresso {
  id: number;
  codigo: string;
  eventoId: number;
  status: StatusDoIngresso;
  checkedIn: boolean;
  precoPago: number;
  canal: Canal;
  contaId: number | null;
  emailComprador: string;
  gatewayAprova: boolean;
  gatewayRespondeEm: Date;
  criadoEm: Date;
}

export interface PedidoDeCompra {
  eventoId: number;
  canal: Canal;
  contaId: number | null;
  email: string;
  cartao: string;
}

export interface OpcoesDaCompra extends OpcoesDoGateway {
  agora: Date;
}

export type MotivoDaRecusa = "cartao_invalido" | "esgotado" | "indisponivel" | "inexistente";

export type ResultadoDaCompra = { ok: true; ingresso: Ingresso } | { ok: false; motivo: MotivoDaRecusa };

const COLUNAS = `id::integer as id, codigo, evento_id::integer as "eventoId", status, checked_in as "checkedIn",
  preco_pago as "precoPago", canal, conta_id::integer as "contaId", email_comprador as "emailComprador",
  gateway_aprova as "gatewayAprova", gateway_responde_em as "gatewayRespondeEm", criado_em as "criadoEm"`;

const TENTATIVAS_DO_CODIGO = 3;

export async function comprar(pool: pg.Pool, pedido: PedidoDeCompra, opcoes: OpcoesDaCompra): Promise<ResultadoDaCompra> {
  const cartao = pedido.cartao.trim();
  if (!cartaoValido(cartao)) return { ok: false, motivo: "cartao_invalido" };
  const resposta = decidir(cartao, opcoes.agora, opcoes);

  return emTransacao<ResultadoDaCompra>(pool, async (cliente) => {
    const reserva = await cliente.query<{ preco: number }>(
      `update eventos set vagas_ocupadas = vagas_ocupadas + 1
        where id = $1 and status = 'publicado' and vagas_ocupadas < lotacao
        returning preco`,
      [pedido.eventoId],
    );
    const preco = reserva.rows[0]?.preco;
    if (preco === undefined) return { ok: false, motivo: await motivoSemReserva(cliente, pedido.eventoId) };
    return { ok: true, ingresso: await inserirComCodigoUnico(cliente, pedido, preco, resposta) };
  });
}

async function motivoSemReserva(cliente: pg.PoolClient, eventoId: number): Promise<MotivoDaRecusa> {
  const { rows } = await cliente.query<{ status: string }>("select status from eventos where id = $1", [eventoId]);
  const status = rows[0]?.status;
  if (status === "publicado") return "esgotado";
  if (status === "cancelado") return "indisponivel";
  return "inexistente";
}

async function inserirComCodigoUnico(
  cliente: pg.PoolClient,
  pedido: PedidoDeCompra,
  preco: number,
  resposta: RespostaDoGateway,
): Promise<Ingresso> {
  for (let tentativa = 0; tentativa < TENTATIVAS_DO_CODIGO; tentativa++) {
    const { rows } = await cliente.query<Ingresso>(
      `insert into ingressos (codigo, evento_id, preco_pago, canal, conta_id, email_comprador,
         gateway_aprova, gateway_responde_em)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (codigo) do nothing
       returning ${COLUNAS}`,
      [
        sortearCodigo(),
        pedido.eventoId,
        preco,
        pedido.canal,
        pedido.contaId,
        pedido.email,
        resposta.aprova,
        resposta.respondeEm,
      ],
    );
    const ingresso = rows[0];
    if (ingresso) return ingresso;
  }
  throw new Error(`nenhum código de ingresso livre em ${TENTATIVAS_DO_CODIGO} sorteios`);
}
