import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaVitrine, participanteNovo } from "./apoio-compra.ts";
import { entrarComo, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, subirApp } from "./apoio-http.ts";

const [organizadorA, , participanteDaSeed] = CONTAS_SEED;

let app: AppNoAr;
let cookieOrganizador: string;
let cookieParticipante: string;

beforeAll(async () => {
  app = await subirApp();
  cookieOrganizador = await entrarComo(app.base, organizadorA);
  cookieParticipante = await entrarComo(app.base, participanteDaSeed);
});
afterAll(() => app.fechar());

async function contagem(eventoId: number): Promise<{ ingressos: number; vagasOcupadas: number }> {
  const { rows } = await app.pool.query<{ ingressos: number; vagasOcupadas: number }>(
    `select (select count(*)::integer from ingressos where evento_id = e.id) as ingressos,
            vagas_ocupadas as "vagasOcupadas"
       from eventos e where id = $1`,
    [eventoId],
  );
  return rows[0]!;
}

it("a vitrine e a página mostram as vagas disponíveis, e a página diminui a cada compra", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Vagas que diminuem", lotacao: "3" });
  const cartao = (await textoDe(app.base, "/")).texto.split("<li>").find((c) => c.includes(`href="/eventos/${id}"`));
  expect(cartao).toContain("Vagas disponíveis: 3");

  for (const restantes of [2, 1]) {
    await comprarPelaVitrine(app.base, cookieParticipante, id);
    expect((await textoDe(app.base, `/eventos/${id}`)).texto).toContain(`Vagas disponíveis: ${restantes}`);
  }
});

it("com a única vaga ocupada por uma compra pendente, todos veem Ingressos esgotados no lugar da compra", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Esgota com pendente", lotacao: "1" });
  expect((await comprarPelaVitrine(app.base, cookieParticipante, id)).status).toBe(303);

  for (const cookie of [cookieParticipante, undefined, cookieOrganizador]) {
    const pagina = (await textoDe(app.base, `/eventos/${id}`, cookie)).texto;
    expect(pagina).toContain("Ingressos esgotados");
    expect(pagina).not.toContain("Número do cartão");
    expect(pagina).not.toContain("Entrar para comprar");
    expect(pagina).not.toContain("Só participantes compram ingressos");
  }

  const tentativa = await comprarPelaVitrine(app.base, cookieParticipante, id);
  expect(tentativa.status).toBe(409);
  expect(await tentativa.text()).toContain("Ingressos esgotados");
  expect(await contagem(id)).toEqual({ ingressos: 1, vagasOcupadas: 1 });
});

it("10 compras simultâneas pela página numa lotação de 3 vendem exatamente 3", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Corrida na vitrine", lotacao: "3" });
  const participantes = await Promise.all(Array.from({ length: 10 }, () => participanteNovo(app.base)));

  const respostas = await Promise.all(participantes.map((cookie) => comprarPelaVitrine(app.base, cookie, id)));
  const codigos = respostas.map((r) => r.status);

  expect(codigos.filter((c) => c === 303)).toHaveLength(3);
  expect(codigos.filter((c) => c === 409)).toHaveLength(7);
  expect(await contagem(id)).toEqual({ ingressos: 3, vagasOcupadas: 3 });
});
