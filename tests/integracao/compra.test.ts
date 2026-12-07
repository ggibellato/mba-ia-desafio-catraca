import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { VIOLACAO_DE_CHECK, VIOLACAO_DE_UNICIDADE } from "../../src/banco/erros-pg.ts";
import { cancelar } from "../../src/eventos/repositorio.ts";
import { comprar, type OpcoesDaCompra, type PedidoDeCompra } from "../../src/ingressos/compra.ts";
import { vagasOcupadas } from "../apoio.ts";
import {
  bancoComSeed,
  type Contas,
  eventoCriado,
  eventoPublicado,
  ingressosDoEvento,
  pedidoDaVitrine,
} from "./apoio-ingressos.ts";

let pool: pg.Pool;
let contas: Contas;

beforeAll(async () => {
  ({ pool, contas } = await bancoComSeed());
});
afterAll(() => pool.end());

function opcoes(): OpcoesDaCompra {
  return { agora: new Date(), sortear: () => 0, fatorAtraso: 1 };
}

function comprarNaVitrine(eventoId: number, cartao?: string) {
  return comprar(pool, pedidoDaVitrine(contas, eventoId, cartao), opcoes());
}

async function confereInvariante(eventoId: number) {
  const ativos = (await ingressosDoEvento(pool, eventoId)).filter((i) => ["pending", "confirmed"].includes(i.status));
  expect(await vagasOcupadas(pool, eventoId)).toBe(ativos.length);
}

describe("a migração 003 recusa estado inválido no próprio banco", () => {
  it.each([
    ["vagas ocupadas acima da lotação", "lotacao + 1"],
    ["vagas ocupadas negativas", "-1"],
  ])("%s", async (_caso, valor) => {
    const eventoId = await eventoPublicado(pool, contas.organizador, 2);
    const atualizar = pool.query(`update eventos set vagas_ocupadas = ${valor} where id = $1`, [eventoId]);
    await expect(atualizar).rejects.toMatchObject({ code: VIOLACAO_DE_CHECK });
  });

  async function inserirIngresso(mudanca: { codigo?: string; status?: string; canal?: string; semConta?: boolean }) {
    const eventoId = await eventoPublicado(pool, contas.organizador, 2);
    return pool.query(
      `insert into ingressos (codigo, evento_id, status, preco_pago, canal, conta_id, email_comprador,
         gateway_aprova, gateway_responde_em)
       values ($1, $2, $3, 10000, $4, $5, 'x@exemplo.com', true, now())`,
      [
        mudanca.codigo ?? "ABCDEFGH",
        eventoId,
        mudanca.status ?? "pending",
        mudanca.canal ?? "vitrine",
        mudanca.semConta ? null : contas.participante,
      ],
    );
  }

  it("status fora da lista", async () => {
    await expect(inserirIngresso({ codigo: "STATUS22", status: "paid" })).rejects.toMatchObject({
      code: VIOLACAO_DE_CHECK,
    });
  });

  it("canal vitrine sem conta", async () => {
    await expect(inserirIngresso({ codigo: "SEMCNTA2", semConta: true })).rejects.toMatchObject({
      code: VIOLACAO_DE_CHECK,
    });
  });

  it("código repetido", async () => {
    // recusado: não ocupa vaga, então o evento continua coerente para os laços que o lerem depois
    await inserirIngresso({ codigo: "REPETE22", status: "declined" });
    await expect(inserirIngresso({ codigo: "REPETE22" })).rejects.toMatchObject({ code: VIOLACAO_DE_UNICIDADE });
  });
});

it("comprar num evento publicado com vaga cria um ingresso pendente pelo preço vigente e ocupa a vaga", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 2, 12345);
  const agora = new Date();
  const resultado = await comprar(pool, pedidoDaVitrine(contas, eventoId), { agora, sortear: () => 0, fatorAtraso: 1 });

  expect(resultado).toMatchObject({
    ok: true,
    ingresso: {
      eventoId,
      status: "pending",
      checkedIn: false,
      precoPago: 12345,
      canal: "vitrine",
      contaId: contas.participante,
      emailComprador: contas.emailDoParticipante,
      gatewayAprova: true,
      gatewayRespondeEm: new Date(agora.getTime() + 2000),
    },
  });
  expect(await vagasOcupadas(pool, eventoId)).toBe(1);
});

describe("comprar recusa sem criar ingresso e sem mudar as vagas", () => {
  it("cartão inválido, sem nem abrir conexão com o banco", async () => {
    const semBanco = {
      connect: () => {
        throw new Error("a compra com cartão inválido não pode abrir transação");
      },
    } as unknown as pg.Pool;
    const pedido: PedidoDeCompra = { ...pedidoDaVitrine(contas, 1), cartao: "4000 0000 0000 0001" };
    expect(await comprar(semBanco, pedido, opcoes())).toEqual({ ok: false, motivo: "cartao_invalido" });
  });

  it.each([
    ["esgotado", "esgotado"],
    ["cancelado", "indisponivel"],
    ["rascunho", "inexistente"],
  ])("evento %s → %s", async (situacao, motivo) => {
    const eventoId =
      situacao === "rascunho"
        ? await eventoCriado(pool, contas.organizador, 1)
        : await eventoPublicado(pool, contas.organizador, 1);
    if (situacao === "esgotado") await comprarNaVitrine(eventoId);
    if (situacao === "cancelado") await cancelar(pool, eventoId, contas.organizador);
    const antes = await ingressosDoEvento(pool, eventoId);
    const vagasAntes = await vagasOcupadas(pool, eventoId);

    expect(await comprarNaVitrine(eventoId)).toEqual({ ok: false, motivo });
    expect(await ingressosDoEvento(pool, eventoId)).toEqual(antes);
    expect(await vagasOcupadas(pool, eventoId)).toBe(vagasAntes);
  });

  it("evento que não existe → inexistente", async () => {
    expect(await comprarNaVitrine(999_999_999)).toEqual({ ok: false, motivo: "inexistente" });
  });
});

it.each([1, 2])("concorrência, rodada %i: 30 compras simultâneas numa lotação de 5 vendem exatamente 5", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 5);
  const resultados = await Promise.all(Array.from({ length: 30 }, () => comprarNaVitrine(eventoId)));

  expect(resultados.filter((r) => r.ok)).toHaveLength(5);
  expect(resultados.filter((r) => !r.ok && r.motivo === "esgotado")).toHaveLength(25);
  expect(await ingressosDoEvento(pool, eventoId)).toHaveLength(5);
  await confereInvariante(eventoId);
});

it("a compra pela API, sem conta, ocupa a mesma vaga da vitrine", async () => {
  const eventoId = await eventoPublicado(pool, contas.organizador, 1);
  const pelaApi: PedidoDeCompra = {
    eventoId,
    canal: "api",
    contaId: null,
    email: "comprador@parceiro.com",
    cartao: "4000000000000001",
  };

  expect(await comprar(pool, pelaApi, opcoes())).toMatchObject({
    ok: true,
    ingresso: { canal: "api", contaId: null, emailComprador: "comprador@parceiro.com" },
  });
  expect(await comprarNaVitrine(eventoId)).toEqual({ ok: false, motivo: "esgotado" });
  await confereInvariante(eventoId);
});
