import { afterAll, beforeAll, expect, it } from "vitest";
import { CONTAS_SEED } from "../../src/seed.ts";
import { confirmadoPelaApi } from "./apoio-checkin.ts";
import { eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, participanteNovo, subirApp } from "./apoio-http.ts";
import { lerPainel, ROTULOS } from "./apoio-painel.ts";

const [organizadorA, organizadorB] = CONTAS_SEED;

let app: AppNoAr;
let eventoDeA: number;
const cookies: Record<string, string | undefined> = {};

beforeAll(async () => {
  app = await subirApp();
  const cookieA = await entrarComo(app.base, organizadorA!);
  eventoDeA = await eventoAVenda(app.base, cookieA, { nome: "Painel só do A", lotacao: "5" });
  await confirmadoPelaApi(app.base, eventoDeA);
  cookies.organizadorB = await entrarComo(app.base, organizadorB!);
  cookies.participante = await participanteNovo(app.base);
  cookies.visitante = undefined;
});
afterAll(() => app.fechar());

it.each([
  ["organizadorB", 404],
  ["participante", 403],
  ["visitante", 303],
])("%s no endereço da página de gestão de um evento do A → %i, sem nenhum número do painel (F07-AC5, X-F02-F07-1, R13)", async (quem, status) => {
  const { status: recebido, numeros, texto } = await lerPainel(app.base, cookies[quem], eventoDeA);
  expect(recebido).toBe(status);
  expect(numeros).toEqual({});
  expect(texto).not.toContain("Painel");
  for (const rotulo of ROTULOS) expect(texto).not.toContain(`${rotulo}</dt>`);
});
