import type pg from "pg";
import { VIOLACAO_DE_UNICIDADE, violou } from "../banco/erros-pg.ts";
import { gerarHash } from "./senha.ts";

export type Papel = "participante" | "organizador";

export interface Conta {
  id: number;
  nome: string;
  email: string;
  papel: Papel;
}

export interface ContaComSenha extends Conta {
  senhaHash: string;
}

export class EmailEmUso extends Error {
  constructor() {
    super("Este e-mail já está em uso");
  }
}

// Qualificadas pela tabela para servirem também num join (ex.: a sessão).
export const COLUNAS_DA_CONTA = "contas.id::integer as id, contas.nome, contas.email, contas.papel";

export async function criarConta(
  pool: pg.Pool,
  dados: { nome: string; email: string; senha: string },
  papel: Papel,
): Promise<Conta> {
  try {
    const { rows } = await pool.query<Conta>(
      `insert into contas (nome, email, senha_hash, papel) values ($1, $2, $3, $4) returning ${COLUNAS_DA_CONTA}`,
      [dados.nome, dados.email, await gerarHash(dados.senha), papel],
    );
    const conta = rows[0];
    if (!conta) throw new Error("insert em contas não devolveu a linha criada");
    return conta;
  } catch (erro) {
    if (violou(erro, VIOLACAO_DE_UNICIDADE)) throw new EmailEmUso();
    throw erro;
  }
}

export async function buscarPorEmail(pool: pg.Pool, email: string): Promise<ContaComSenha | null> {
  const { rows } = await pool.query<ContaComSenha>(
    `select ${COLUNAS_DA_CONTA}, senha_hash as "senhaHash" from contas where lower(email) = lower($1)`,
    [email],
  );
  return rows[0] ?? null;
}
