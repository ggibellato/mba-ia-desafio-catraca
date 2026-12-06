import type pg from "pg";
import { buscarPorEmail } from "../../src/contas/repositorio.ts";
import { criar, publicar } from "../../src/eventos/repositorio.ts";
import { comprar, type PedidoDeCompra } from "../../src/ingressos/compra.ts";
import { CONTAS_SEED, rodarSeed } from "../../src/seed.ts";
import { poolMigrado } from "../apoio.ts";

export interface Contas {
  organizador: number;
  organizadorB: number;
  participante: number;
  emailDoParticipante: string;
}

export async function contasDaSeed(pool: pg.Pool): Promise<Contas> {
  const [organizador, organizadorB, participante] = CONTAS_SEED;
  return {
    organizador: (await buscarPorEmail(pool, organizador.email))!.id,
    organizadorB: (await buscarPorEmail(pool, organizadorB.email))!.id,
    participante: (await buscarPorEmail(pool, participante.email))!.id,
    emailDoParticipante: participante.email,
  };
}

// Preparação comum dos testes de integração: banco migrado, seed e ids das contas.
export async function bancoComSeed(): Promise<{ pool: pg.Pool; contas: Contas }> {
  const pool = await poolMigrado();
  await rodarSeed(pool);
  return { pool, contas: await contasDaSeed(pool) };
}

export async function eventoCriado(pool: pg.Pool, organizador: number, lotacao: number, preco = 10000): Promise<number> {
  const evento = await criar(pool, organizador, {
    nome: "Show da compra",
    inicio: new Date(Date.now() + 86_400_000),
    local: "Bar de teste",
    lotacao,
    preco,
  });
  return evento.id;
}

export async function eventoPublicado(pool: pg.Pool, organizador: number, lotacao: number, preco = 10000): Promise<number> {
  const id = await eventoCriado(pool, organizador, lotacao, preco);
  await publicar(pool, id, organizador);
  return id;
}

export function pedidoDaVitrine(contas: Contas, eventoId: number, cartao = "4000000000000001"): PedidoDeCompra {
  return { eventoId, canal: "vitrine", contaId: contas.participante, email: contas.emailDoParticipante, cartao };
}

export function compraVencida(pool: pg.Pool, pedido: PedidoDeCompra, haMs = 60_000) {
  return comprar(pool, pedido, { agora: new Date(Date.now() - haMs), sortear: () => 0, fatorAtraso: 1 });
}

export async function ingressosDoEvento(pool: pg.Pool, eventoId: number): Promise<{ id: number; status: string }[]> {
  const { rows } = await pool.query<{ id: number; status: string }>(
    "select id::integer as id, status from ingressos where evento_id = $1 order by id",
    [eventoId],
  );
  return rows;
}

export async function statusDoIngresso(pool: pg.Pool, id: number): Promise<string> {
  const { rows } = await pool.query<{ status: string }>("select status from ingressos where id = $1", [id]);
  return rows[0]!.status;
}
