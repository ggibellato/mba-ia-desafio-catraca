import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { camposDoEvento, criarEvento, dataRelativa, entrarComo, publicarEvento, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, enviar, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;
beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

it("o endereço da página de gestão, aberto diretamente, reabre o mesmo evento", async () => {
  const id = await criarEvento(app.base, cookieA, { nome: "Gestão AC6", local: "Bar da Gestão" });

  const pagina = await textoDe(app.base, `/organizador/eventos/${id}`, cookieA);
  expect(pagina.status).toBe(200);
  expect(pagina.texto).toContain("Gestão AC6");
  expect(pagina.texto).toContain("Bar da Gestão");
  expect(pagina.texto).toContain("R$ 100,00");
});

it("as ações seguem o status: rascunho publica e edita; publicado edita e cancela", async () => {
  const id = await criarEvento(app.base, cookieA, { nome: "Ações por status" });

  const rascunho = (await textoDe(app.base, `/organizador/eventos/${id}`, cookieA)).texto;
  expect(rascunho).toContain(`action="/organizador/eventos/${id}/publicar"`);
  expect(rascunho).toContain(`href="/organizador/eventos/${id}/editar"`);
  expect(rascunho).not.toContain(`/organizador/eventos/${id}/cancelar`);

  await publicarEvento(app.base, cookieA, id);
  const publicado = (await textoDe(app.base, `/organizador/eventos/${id}`, cookieA)).texto;
  expect(publicado).not.toContain(`/organizador/eventos/${id}/publicar`);
  expect(publicado).toContain(`href="/organizador/eventos/${id}/editar"`);
  expect(publicado).toContain(`href="/organizador/eventos/${id}/cancelar"`);
});

it("evento publicado aceita aumento de lotação e mudança de preço", async () => {
  const id = await criarEvento(app.base, cookieA, { nome: "Edição AC5" });
  await publicarEvento(app.base, cookieA, id);

  const formulario = (await textoDe(app.base, `/organizador/eventos/${id}/editar`, cookieA)).texto;
  expect(formulario).toContain('value="Edição AC5"');
  expect(formulario).toContain('value="2"');
  expect(formulario).toContain('value="100,00"');

  const edicao = await enviar(
    app.base,
    `/organizador/eventos/${id}/editar`,
    camposDoEvento({ nome: "Edição AC5", lotacao: "3", preco: "150,00" }),
    cookieA,
  );
  expect(edicao.status).toBe(303);
  expect(edicao.headers.get("location")).toBe(`/organizador/eventos/${id}`);

  expect((await textoDe(app.base, `/organizador/eventos/${id}`, cookieA)).texto).toContain("R$ 150,00");
  expect((await textoDe(app.base, "/")).texto).toContain("R$ 150,00");
  const { rows } = await app.pool.query("select lotacao, preco, status from eventos where id = $1", [id]);
  expect(rows[0]).toEqual({ lotacao: 3, preco: 15000, status: "publicado" });
});

it("editar com a data de ontem é recusado e nada muda", async () => {
  const id = await criarEvento(app.base, cookieA, { nome: "Edição no passado" });

  const edicao = await enviar(
    app.base,
    `/organizador/eventos/${id}/editar`,
    camposDoEvento({ nome: "Edição no passado", inicio: dataRelativa(-1), lotacao: "5" }),
    cookieA,
  );
  expect(edicao.status).toBe(422);
  expect(await edicao.text()).toContain("A data de início precisa estar no futuro");
  const { rows } = await app.pool.query("select lotacao, inicio > now() as futuro from eventos where id = $1", [id]);
  expect(rows[0]).toEqual({ lotacao: 2, futuro: true });
});
