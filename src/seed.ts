import type pg from "pg";
import { gerarHash } from "./contas/senha.ts";

export const CONTAS_SEED = [
  { nome: "Organizador A", email: "organizador.a@catraca.local", senha: "catraca-org-a", papel: "organizador" },
  { nome: "Organizador B", email: "organizador.b@catraca.local", senha: "catraca-org-b", papel: "organizador" },
  { nome: "Participante", email: "participante@catraca.local", senha: "catraca-participante", papel: "participante" },
] as const;

export const CHAVE_PARCEIRO_SEED = { chave: "catraca-parceiro-demo", nome: "Parceiro de demonstração" } as const;

export async function rodarSeed(pool: pg.Pool): Promise<void> {
  for (const conta of CONTAS_SEED) {
    const existente = await pool.query("select 1 from contas where lower(email) = lower($1)", [conta.email]);
    if (existente.rowCount) continue;
    await pool.query(
      "insert into contas (nome, email, senha_hash, papel) values ($1, $2, $3, $4) on conflict do nothing",
      [conta.nome, conta.email, await gerarHash(conta.senha), conta.papel],
    );
  }
  await pool.query("insert into chaves_parceiro (chave, nome) values ($1, $2) on conflict do nothing", [
    CHAVE_PARCEIRO_SEED.chave,
    CHAVE_PARCEIRO_SEED.nome,
  ]);
}
