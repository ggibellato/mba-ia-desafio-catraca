import type pg from "pg";

// Desfaz a transação aberta no cliente sem esconder o erro que levou a ela;
// devolve false se o rollback falhou, e aí a conexão não deve voltar ao pool.
export function desfazer(cliente: pg.PoolClient): Promise<boolean> {
  return cliente.query("rollback").then(
    () => true,
    () => false,
  );
}

export async function emTransacao<T>(pool: pg.Pool, trabalho: (cliente: pg.PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  try {
    await cliente.query("begin");
    const resultado = await trabalho(cliente);
    await cliente.query("commit");
    cliente.release();
    return resultado;
  } catch (erro) {
    cliente.release(!(await desfazer(cliente)));
    throw erro;
  }
}
