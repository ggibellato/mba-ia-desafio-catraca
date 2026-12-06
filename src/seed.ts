import type pg from "pg";
import { buscarPorEmail, criarConta, EmailEmUso } from "./contas/repositorio.ts";

export const CONTAS_SEED = [
  { nome: "Organizador A", email: "organizador.a@catraca.local", senha: "catraca-org-a", papel: "organizador" },
  { nome: "Organizador B", email: "organizador.b@catraca.local", senha: "catraca-org-b", papel: "organizador" },
  { nome: "Participante", email: "participante@catraca.local", senha: "catraca-participante", papel: "participante" },
] as const;

export const CHAVE_PARCEIRO_SEED = { chave: "catraca-parceiro-demo", nome: "Parceiro de demonstração" } as const;

export async function rodarSeed(pool: pg.Pool): Promise<void> {
  for (const { papel, ...dados } of CONTAS_SEED) {
    if (await buscarPorEmail(pool, dados.email)) continue;
    // Outra seed rodando ao mesmo tempo pode criar a conta entre a busca e o insert.
    await criarConta(pool, dados, papel).catch((erro: unknown) => {
      if (!(erro instanceof EmailEmUso)) throw erro;
    });
  }
  await pool.query("insert into chaves_parceiro (chave, nome) values ($1, $2) on conflict do nothing", [
    CHAVE_PARCEIRO_SEED.chave,
    CHAVE_PARCEIRO_SEED.nome,
  ]);
}
