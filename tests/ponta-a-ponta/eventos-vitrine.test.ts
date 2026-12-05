import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { criarEvento, entrarComo, publicarEvento, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;
beforeAll(async () => {
  app = await subirApp();
  await app.pool.query("update eventos set status = 'cancelado', cancelado_em = now() where status = 'publicado'");
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

it("sem evento à venda, a vitrine avisa", async () => {
  const vitrine = await textoDe(app.base, "/");
  expect(vitrine.status).toBe(200);
  expect(vitrine.texto).toContain("Nenhum evento à venda no momento.");
});

it("rascunho fica fora da vitrine; depois de publicado, aparece com os dados e o link", async () => {
  const id = await criarEvento(app.base, cookieA, { nome: "Vitrine AC4", local: "Bar da Vitrine" });

  expect((await textoDe(app.base, "/")).texto).not.toContain("Vitrine AC4");
  expect((await textoDe(app.base, `/eventos/${id}`)).status).toBe(404);

  const publicacao = await publicarEvento(app.base, cookieA, id);
  expect(publicacao.status).toBe(303);
  expect(publicacao.headers.get("location")).toBe(`/organizador/eventos/${id}`);

  const vitrine = (await textoDe(app.base, "/")).texto;
  expect(vitrine).toContain("Vitrine AC4");
  expect(vitrine).toContain("Bar da Vitrine");
  expect(vitrine).toContain("R$ 100,00");
  expect(vitrine).toMatch(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);
  expect(vitrine).toContain(`href="/eventos/${id}"`);
  expect(vitrine).not.toContain("Nenhum evento à venda no momento.");

  const pagina = await textoDe(app.base, `/eventos/${id}`);
  expect(pagina.status).toBe(200);
  expect(pagina.texto).toContain("Vitrine AC4");
  expect(pagina.texto).toContain("Bar da Vitrine");
  expect(pagina.texto).toContain("R$ 100,00");
});

it("um segundo Publicar do mesmo evento é recusado e não muda nada", async () => {
  const id = await criarEvento(app.base, cookieA, { nome: "Publicar duas vezes" });
  await publicarEvento(app.base, cookieA, id);

  const segunda = await publicarEvento(app.base, cookieA, id);
  expect(segunda.status).toBe(409);
  expect(await segunda.text()).toContain("Esta ação não está disponível para um evento publicado.");
  const { rows } = await app.pool.query("select status from eventos where id = $1", [id]);
  expect(rows[0].status).toBe("publicado");
});

it("endereço de evento inexistente ou mal formado responde não encontrado", async () => {
  for (const caminho of ["/eventos/999999999", "/eventos/abc"]) {
    const pagina = await textoDe(app.base, caminho);
    expect(pagina.status).toBe(404);
    expect(pagina.texto).toContain("Página não encontrada");
  }
});
