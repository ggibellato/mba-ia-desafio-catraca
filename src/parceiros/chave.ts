import type pg from "pg";

// A chave vem da tabela criada pela seed, a mesma documentada no README.
export async function chaveValida(pool: pg.Pool, chave: string | string[] | undefined): Promise<boolean> {
  if (typeof chave !== "string" || chave === "") return false;
  const { rowCount } = await pool.query("select 1 from chaves_parceiro where chave = $1", [chave]);
  return rowCount === 1;
}
