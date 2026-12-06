import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { VIOLACAO_DE_CHECK } from "../../src/banco/erros-pg.ts";
import { buscarPorEmail } from "../../src/contas/repositorio.ts";
import {
  buscarDoOrganizador,
  buscarPorId,
  cancelar,
  criar,
  type DadosEvento,
  editar,
  listarAVenda,
  listarDoOrganizador,
  publicar,
} from "../../src/eventos/repositorio.ts";
import { comprar } from "../../src/ingressos/compra.ts";
import { CONTAS_SEED, rodarSeed } from "../../src/seed.ts";
import { poolMigrado } from "../apoio.ts";
import { contasDaSeed, eventoPublicado, pedidoDaVitrine, vagasOcupadas } from "./apoio-ingressos.ts";

let pool: pg.Pool;
let organizadorA: number;
let organizadorB: number;

beforeAll(async () => {
  pool = await poolMigrado();
  await rodarSeed(pool);
  organizadorA = (await buscarPorEmail(pool, CONTAS_SEED[0]!.email))!.id;
  organizadorB = (await buscarPorEmail(pool, CONTAS_SEED[1]!.email))!.id;
});
afterAll(() => pool.end());

function dados(nome = "Show de teste"): DadosEvento {
  return { nome, inicio: new Date(Date.now() + 86_400_000), local: "Bar de teste", lotacao: 2, preco: 10000 };
}

describe("a migração 002 recusa evento inválido no próprio banco", () => {
  const valido = { nome: "Show", local: "Bar", lotacao: 2, preco: 10000, status: "rascunho", cancelado: false };

  it.each([
    ["nome em branco", { nome: "  " }],
    ["local vazio", { local: "" }],
    ["lotação 0", { lotacao: 0 }],
    ["preço 0", { preco: 0 }],
    ["status fora da lista", { status: "arquivado" }],
    ["cancelado sem momento do cancelamento", { status: "cancelado" }],
    ["publicado com momento do cancelamento", { status: "publicado", cancelado: true }],
  ])("%s", async (_caso, mudanca) => {
    const e = { ...valido, ...mudanca };
    const inserir = pool.query(
      `insert into eventos (organizador_id, nome, inicio, local, lotacao, preco, status, cancelado_em)
       values ($1, $2, now() + interval '1 day', $3, $4, $5, $6, case when $7 then now() end)`,
      [organizadorA, e.nome, e.local, e.lotacao, e.preco, e.status, e.cancelado],
    );
    await expect(inserir).rejects.toMatchObject({ code: VIOLACAO_DE_CHECK });
  });
});

it("criar grava um rascunho do organizador, com o preço em centavos", async () => {
  const evento = await criar(pool, organizadorA, dados("Rascunho novo"));

  expect(evento).toMatchObject({
    organizadorId: organizadorA,
    nome: "Rascunho novo",
    status: "rascunho",
    lotacao: 2,
    preco: 10000,
    canceladoEm: null,
  });
  expect(await buscarPorId(pool, evento.id)).toEqual(evento);
});

it("publicar, editar e cancelar só mudam o evento do dono, no status permitido", async () => {
  const evento = await criar(pool, organizadorA, dados("Show protegido"));

  expect(await publicar(pool, evento.id, organizadorB)).toBe(false);
  expect(await editar(pool, evento.id, organizadorB, dados("Invadido"))).toBe(false);
  expect(await cancelar(pool, evento.id, organizadorA)).toBe(false);
  expect(await buscarPorId(pool, evento.id)).toMatchObject({ nome: "Show protegido", status: "rascunho" });

  expect(await publicar(pool, evento.id, organizadorA)).toBe(true);
  expect(await publicar(pool, evento.id, organizadorA)).toBe(false);
  expect(await editar(pool, evento.id, organizadorA, { ...dados("Show protegido"), lotacao: 3, preco: 15000 })).toBe(true);
  expect(await cancelar(pool, evento.id, organizadorB)).toBe(false);
  expect(await cancelar(pool, evento.id, organizadorA)).toBe(true);

  const cancelado = await buscarPorId(pool, evento.id);
  expect(cancelado).toMatchObject({ status: "cancelado", lotacao: 3, preco: 15000 });
  expect(cancelado!.canceladoEm).toBeInstanceOf(Date);

  expect(await editar(pool, evento.id, organizadorA, dados("Depois do cancelamento"))).toBe(false);
  expect(await publicar(pool, evento.id, organizadorA)).toBe(false);
  expect(await cancelar(pool, evento.id, organizadorA)).toBe(false);
  expect(await buscarPorId(pool, evento.id)).toEqual(cancelado);
});

it("cada organizador lista e busca só os próprios eventos; à venda, só os publicados", async () => {
  const rascunho = await criar(pool, organizadorA, dados("Lista rascunho"));
  const publicado = await criar(pool, organizadorA, dados("Lista publicado"));
  await publicar(pool, publicado.id, organizadorA);

  const doA = (await listarDoOrganizador(pool, organizadorA)).map((e) => e.id);
  const doB = (await listarDoOrganizador(pool, organizadorB)).map((e) => e.id);
  const aVenda = (await listarAVenda(pool)).map((e) => e.id);

  expect(doA).toEqual(expect.arrayContaining([rascunho.id, publicado.id]));
  expect(doB).not.toContain(rascunho.id);
  expect(aVenda).toContain(publicado.id);
  expect(aVenda).not.toContain(rascunho.id);
  expect(await buscarDoOrganizador(pool, rascunho.id, organizadorB)).toBeNull();
  expect(await buscarDoOrganizador(pool, rascunho.id, organizadorA)).toMatchObject({ id: rascunho.id });
});

describe("a lotação não fica menor que as vagas ocupadas", () => {
  async function eventoComDuasVagasOcupadas() {
    const contas = await contasDaSeed(pool);
    const id = await eventoPublicado(pool, contas.organizador, 3);
    const compra = () => comprar(pool, pedidoDaVitrine(contas, id), { agora: new Date(), sortear: () => 0, fatorAtraso: 1 });
    await compra();
    await compra();
    return { id, organizador: contas.organizador, compra };
  }

  it("editar para uma lotação menor que as vagas ocupadas não muda nada", async () => {
    const { id, organizador } = await eventoComDuasVagasOcupadas();

    expect(await editar(pool, id, organizador, { ...dados("Lotação 1"), lotacao: 1 })).toBe(false);
    expect((await buscarPorId(pool, id))!.lotacao).toBe(3);
  });

  it.each([1, 2, 3, 4, 5])("rodada %i: editar para 2 e comprar ao mesmo tempo nunca passam da lotação", async () => {
    const { id, organizador, compra } = await eventoComDuasVagasOcupadas();

    await Promise.all([editar(pool, id, organizador, { ...dados("Corrida"), lotacao: 2 }), compra()]);

    const evento = (await buscarPorId(pool, id))!;
    expect(await vagasOcupadas(pool, id)).toBeLessThanOrEqual(evento.lotacao);
  });
});
