import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sortearCodigo } from "../../src/ingressos/codigo.ts";
import { CONTAS_SEED } from "../../src/seed.ts";
import { fazerCheckinPelaPagina } from "./apoio-checkin.ts";
import { criarEvento, eventoAVenda } from "./apoio-eventos.ts";
import { type AppNoAr, entrarComo, subirApp } from "./apoio-http.ts";

const [organizadorA, organizadorB, participante] = CONTAS_SEED;

let app: AppNoAr;
let cookieA: string;

beforeAll(async () => {
  app = await subirApp();
  cookieA = await entrarComo(app.base, organizadorA!);
});
afterAll(() => app.fechar());

// Um ingresso confirmed direto no banco: num rascunho não há compra pela vitrine nem pela API.
async function confirmadoNoBanco(eventoId: number): Promise<{ id: number; codigo: string }> {
  const codigo = sortearCodigo();
  const { rows } = await app.pool.query<{ id: number }>(
    `insert into ingressos (codigo, evento_id, status, preco_pago, canal, email_comprador, gateway_aprova, gateway_responde_em)
     values ($1, $2, 'confirmed', 10000, 'api', 'porta@exemplo.com', true, now()) returning id::integer as id`,
    [codigo, eventoId],
  );
  return { id: rows[0]!.id, codigo };
}

async function checkedIn(id: number): Promise<boolean> {
  const { rows } = await app.pool.query<{ checked_in: boolean }>("select checked_in from ingressos where id = $1", [id]);
  return rows[0]!.checked_in;
}

describe("só o organizador dono faz check-in (R13)", () => {
  let eventoId: number;
  let ingresso: { id: number; codigo: string };

  beforeAll(async () => {
    eventoId = await eventoAVenda(app.base, cookieA, { nome: "Check-in do A", lotacao: "10" });
    ingresso = await confirmadoNoBanco(eventoId);
  });

  it("organizador B → 404 Página não encontrada", async () => {
    const cookieB = await entrarComo(app.base, organizadorB!);
    const resposta = await fazerCheckinPelaPagina(app.base, cookieB, eventoId, ingresso.codigo);
    expect(resposta.status).toBe(404);
    expect(resposta.texto).toContain("Página não encontrada");
    expect(resposta.texto).not.toContain("Check-in do A");
    expect(await checkedIn(ingresso.id)).toBe(false);
  });

  it("participante → 403 Acesso negado", async () => {
    const cookieParticipante = await entrarComo(app.base, participante!);
    const resposta = await fazerCheckinPelaPagina(app.base, cookieParticipante, eventoId, ingresso.codigo);
    expect(resposta.status).toBe(403);
    expect(resposta.texto).toContain("Acesso negado");
    expect(await checkedIn(ingresso.id)).toBe(false);
  });

  it("visitante → 303 para /entrar", async () => {
    const resposta = await fetch(`${app.base}/organizador/eventos/${eventoId}/checkin`, {
      method: "POST",
      redirect: "manual",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ codigo: ingresso.codigo }),
    });
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("/entrar");
    expect(await checkedIn(ingresso.id)).toBe(false);
  });

  it("id inexistente ou ilegível → 404", async () => {
    for (const id of ["999999999", "abc"]) {
      const resposta = await fetch(`${app.base}/organizador/eventos/${id}/checkin`, {
        method: "POST",
        redirect: "manual",
        headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookieA },
        body: new URLSearchParams({ codigo: ingresso.codigo }),
      });
      expect(resposta.status).toBe(404);
    }
    expect(await checkedIn(ingresso.id)).toBe(false);
  });

  it("rascunho do próprio organizador → 409 com a página, nada muda", async () => {
    const rascunho = await criarEvento(app.base, cookieA, { nome: "Check-in rascunho do A" });
    const doRascunho = await confirmadoNoBanco(rascunho);
    const resposta = await fazerCheckinPelaPagina(app.base, cookieA, rascunho, doRascunho.codigo);
    expect(resposta.status).toBe(409);
    expect(resposta.texto).toContain("Esta ação não está disponível para um evento rascunho.");
    expect(resposta.mensagem).toBeUndefined();
    expect(await checkedIn(doRascunho.id)).toBe(false);
  });
});
