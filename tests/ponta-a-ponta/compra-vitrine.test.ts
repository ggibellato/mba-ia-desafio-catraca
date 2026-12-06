import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { CARTAO_APROVA_RAPIDO, comprarPelaVitrine, contarIngressos, esperarStatus, meusIngressos, participanteNovo } from "./apoio-compra.ts";
import { entrarComo, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, subirApp } from "./apoio-http.ts";

const [organizadorA, , participanteDaSeed] = CONTAS_SEED;

describe("com o gateway acelerado", () => {
  let app: AppNoAr;
  let cookieOrganizador: string;
  let cookieParticipante: string;

  beforeAll(async () => {
    app = await subirApp();
    cookieOrganizador = await entrarComo(app.base, organizadorA);
    cookieParticipante = await entrarComo(app.base, participanteDaSeed);
  });
  afterAll(() => app.fechar());

  it("o participante vê o campo do cartão, compra e encontra o ingresso pendente com o código", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra AC1", lotacao: "5" });
    const pagina = (await textoDe(app.base, `/eventos/${id}`, cookieParticipante)).texto;
    expect(pagina).toContain("Número do cartão");
    expect(pagina).toContain("Comprar");

    const compra = await comprarPelaVitrine(app.base, cookieParticipante, id);
    expect(compra.status).toBe(303);
    expect(compra.headers.get("location")).toBe("/meus-ingressos");

    const linha = (await meusIngressos(app.base, cookieParticipante)).find((l) => l.eventoId === id);
    expect(linha).toMatchObject({ evento: "Compra AC1", status: "pendente" });
    expect(linha?.codigo).toMatch(/^[A-Z2-9]{8}$/);
  });

  it("uma conta criada na hora compra 10 ingressos em dois eventos e vê 10 códigos distintos", async () => {
    const cookie = await participanteNovo(app.base);
    const eventos = [await eventoAVenda(app.base, cookieOrganizador, { nome: "Dez A", lotacao: "5" }), await eventoAVenda(app.base, cookieOrganizador, { nome: "Dez B", lotacao: "5" })];
    for (let compra = 0; compra < 10; compra++) {
      expect((await comprarPelaVitrine(app.base, cookie, eventos[compra % 2]!)).status).toBe(303);
    }

    const linhas = await meusIngressos(app.base, cookie);
    expect(linhas).toHaveLength(10);
    expect(new Set(linhas.map((l) => l.codigo)).size).toBe(10);
  });

  it("o visitante vê o convite para entrar e a compra direta o manda entrar sem criar ingresso", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra visitante", lotacao: "5" });
    const pagina = (await textoDe(app.base, `/eventos/${id}`)).texto;
    expect(pagina).toContain('<a href="/entrar">Entrar para comprar</a>');
    expect(pagina).not.toContain("Número do cartão");

    const compra = await comprarPelaVitrine(app.base, undefined, id);
    expect(compra.status).toBe(303);
    expect(compra.headers.get("location")).toBe("/entrar");
    expect(await contarIngressos(app.pool, id)).toBe(0);
  });

  it("com a sessão expirada, a compra manda entrar sem criar ingresso", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra expirada", lotacao: "5" });
    const cookie = await participanteNovo(app.base);
    await app.pool.query("update sessoes set expira_em = now() - interval '1 minute' where token = $1", [
      cookie.replace("sessao=", ""),
    ]);

    const compra = await comprarPelaVitrine(app.base, cookie, id);
    expect(compra.status).toBe(303);
    expect(compra.headers.get("location")).toBe("/entrar");
    expect(await contarIngressos(app.pool, id)).toBe(0);
  });

  it("o organizador vê o aviso e a compra direta é negada sem criar ingresso", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra organizador", lotacao: "5" });
    const pagina = (await textoDe(app.base, `/eventos/${id}`, cookieOrganizador)).texto;
    expect(pagina).toContain("Só participantes compram ingressos");
    expect(pagina).not.toContain("Número do cartão");

    const compra = await comprarPelaVitrine(app.base, cookieOrganizador, id);
    expect(compra.status).toBe(403);
    const negada = await compra.text();
    expect(negada).toContain("Acesso negado");
    expect(negada).toContain("Esta área é só para participantes.");
    expect(await contarIngressos(app.pool, id)).toBe(0);
  });

  it("Meus ingressos: visitante entra, organizador é negado, participante sem compras vê o aviso", async () => {
    const visitante = await textoDe(app.base, "/meus-ingressos");
    expect(visitante.status).toBe(303);

    const organizador = await textoDe(app.base, "/meus-ingressos", cookieOrganizador);
    expect(organizador.status).toBe(403);
    expect(organizador.texto).toContain("Acesso negado");

    const semCompras = await textoDe(app.base, "/meus-ingressos", await participanteNovo(app.base));
    expect(semCompras.status).toBe(200);
    expect(semCompras.texto).toContain("Você ainda não tem ingressos.");
  });

  it("um participante não vê os ingressos de outro", async () => {
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra isolada", lotacao: "5" });
    const primeiro = await participanteNovo(app.base);
    const segundo = await participanteNovo(app.base);
    await comprarPelaVitrine(app.base, primeiro, id);

    expect(await meusIngressos(app.base, primeiro)).toHaveLength(1);
    expect(await meusIngressos(app.base, segundo)).toHaveLength(0);
  });

  it("o cabeçalho do participante tem Meus ingressos; o do organizador não", async () => {
    expect((await textoDe(app.base, "/", cookieParticipante)).texto).toContain('<a href="/meus-ingressos">Meus ingressos</a>');
    expect((await textoDe(app.base, "/", cookieOrganizador)).texto).not.toContain("Meus ingressos");
  });
});

describe("com os tempos reais do gateway", () => {
  let app: AppNoAr;

  beforeAll(async () => {
    app = await subirApp({ fatorAtraso: 1 });
  });
  afterAll(() => app.fechar());

  it("o cartão final 0001 aparece confirmado em até 5 s desde a compra", async () => {
    const cookieOrganizador = await entrarComo(app.base, organizadorA);
    const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Compra AC2" });
    const cookie = await participanteNovo(app.base);

    const inicio = Date.now();
    expect((await comprarPelaVitrine(app.base, cookie, id, CARTAO_APROVA_RAPIDO)).status).toBe(303);
    const [linha] = await meusIngressos(app.base, cookie);
    expect(linha?.status).toBe("pendente");

    await esperarStatus(app.base, cookie, linha!.codigo, "confirmado", 5000 - (Date.now() - inicio));
  });
});
