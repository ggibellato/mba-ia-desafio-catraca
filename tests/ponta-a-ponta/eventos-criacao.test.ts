import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { camposDoEvento, dataRelativa, entrarComo, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, enviar, subirApp } from "./apoio-http.ts";

const [organizadorA] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;
beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

async function contarEventos(nome: string): Promise<number> {
  const { rows } = await app.pool.query<{ n: number }>("select count(*)::int as n from eventos where nome = $1", [nome]);
  return rows[0]!.n;
}

it("o organizador cria um evento, que nasce rascunho e aparece em Meus eventos", async () => {
  const formulario = await textoDe(app.base, "/organizador/eventos/novo", cookieA);
  expect(formulario.status).toBe(200);
  for (const campo of ["nome", "inicio", "local", "lotacao", "preco"]) expect(formulario.texto).toContain(`name="${campo}"`);

  const resposta = await enviar(app.base, "/organizador/eventos", camposDoEvento({ nome: "Criação AC1" }), cookieA);
  expect(resposta.status).toBe(303);
  const destino = resposta.headers.get("location")!;
  expect(destino).toMatch(/^\/organizador\/eventos\/\d+$/);

  const { rows } = await app.pool.query("select status, lotacao, preco from eventos where id = $1", [destino.split("/").pop()]);
  expect(rows[0]).toEqual({ status: "rascunho", lotacao: 2, preco: 10000 });

  const lista = await textoDe(app.base, "/organizador", cookieA);
  expect(lista.texto).toContain("Meus eventos");
  expect(lista.texto).toContain("Criar evento");
  expect(lista.texto).toContain("Criação AC1");
  expect(lista.texto).toContain("rascunho");
  expect(lista.texto).toContain(`href="${destino}"`);
});

describe("dados inválidos voltam com o erro no campo e nada é gravado", () => {
  it.each<[string, Record<string, string>, string, string]>([
    ["data de ontem", { inicio: dataRelativa(-1) }, "inicio", "A data de início precisa estar no futuro"],
    ["lotação 0", { lotacao: "0" }, "lotacao", "A lotação precisa ser um número inteiro maior ou igual a 1"],
    ["preço 0", { preco: "0" }, "preco", "O preço precisa ser maior que zero"],
    ["nome vazio", { nome: "" }, "nome", "Campo obrigatório"],
  ])("%s", async (caso, mudanca, campo, mensagem) => {
    const nome = mudanca.nome ?? `Inválido ${caso}`;
    const resposta = await enviar(app.base, "/organizador/eventos", camposDoEvento({ ...mudanca, nome }), cookieA);
    const pagina = await resposta.text();

    expect(resposta.status).toBe(422);
    expect(pagina).toContain(`id="erro-${campo}"`);
    expect(pagina).toContain(mensagem);
    expect(pagina).toContain('value="Bar de teste"');
    if (nome) expect(await contarEventos(nome)).toBe(0);
  });
});
