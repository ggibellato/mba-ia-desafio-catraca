import type pg from "pg";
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

const VIOLACAO_DE_UNICIDADE = "23505";
const COLUNAS = "id::integer as id, nome, email, papel";

export async function criarParticipante(
  pool: pg.Pool,
  dados: { nome: string; email: string; senha: string },
): Promise<Conta> {
  try {
    const { rows } = await pool.query<Conta>(
      `insert into contas (nome, email, senha_hash, papel) values ($1, $2, $3, 'participante') returning ${COLUNAS}`,
      [dados.nome, dados.email, await gerarHash(dados.senha)],
    );
    const conta = rows[0];
    if (!conta) throw new Error("insert em contas não devolveu a linha criada");
    return conta;
  } catch (erro) {
    if ((erro as { code?: string }).code === VIOLACAO_DE_UNICIDADE) throw new EmailEmUso();
    throw erro;
  }
}

export async function buscarPorEmail(pool: pg.Pool, email: string): Promise<ContaComSenha | null> {
  const { rows } = await pool.query<ContaComSenha>(
    `select ${COLUNAS}, senha_hash as "senhaHash" from contas where lower(email) = lower($1)`,
    [email],
  );
  return rows[0] ?? null;
}

export async function buscarContaPorId(pool: pg.Pool, id: number): Promise<Conta | null> {
  const { rows } = await pool.query<Conta>(`select ${COLUNAS} from contas where id = $1`, [id]);
  return rows[0] ?? null;
}
