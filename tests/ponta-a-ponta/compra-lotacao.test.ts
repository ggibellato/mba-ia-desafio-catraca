import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { comprarPelaVitrine } from "./apoio-compra.ts";
import { camposDoEvento, entrarComo, eventoAVenda, textoDe } from "./apoio-eventos.ts";
import { type AppNoAr, enviar, subirApp } from "./apoio-http.ts";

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

function editarLotacao(id: number, lotacao: string) {
  return enviar(
    app.base,
    `/organizador/eventos/${id}/editar`,
    camposDoEvento({ nome: "Lotação editada", lotacao }),
    cookieOrganizador,
  );
}

async function lotacaoNoBanco(id: number): Promise<number> {
  const { rows } = await app.pool.query<{ lotacao: number }>("select lotacao from eventos where id = $1", [id]);
  return rows[0]!.lotacao;
}

it("a lotação não desce abaixo das vagas ocupadas, mas pode chegar a elas ou subir", async () => {
  const id = await eventoAVenda(app.base, cookieOrganizador, { nome: "Lotação com compras", lotacao: "3" });
  for (let compra = 0; compra < 2; compra++) {
    expect((await comprarPelaVitrine(app.base, cookieParticipante, id)).status).toBe(303);
  }

  const abaixo = await editarLotacao(id, "1");
  const formulario = await abaixo.text();
  expect(abaixo.status).toBe(422);
  expect(formulario).toContain('<span id="erro-lotacao" class="erro">A lotação não pode ser menor que as vagas ocupadas (2)</span>');
  expect(formulario).toContain('value="Lotação editada"');
  expect(formulario).toMatch(/id="lotacao"[^>]*value="1"/);
  expect(await lotacaoNoBanco(id)).toBe(3);

  expect((await editarLotacao(id, "2")).status).toBe(303);
  expect((await textoDe(app.base, `/eventos/${id}`)).texto).toContain("Ingressos esgotados");

  expect((await editarLotacao(id, "5")).status).toBe(303);
  const cartao = (await textoDe(app.base, "/")).texto.split("<li>").find((c) => c.includes(`href="/eventos/${id}"`));
  expect(cartao).toContain("Vagas disponíveis: 3");
});
