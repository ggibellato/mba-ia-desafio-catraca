import type pg from "pg";

export async function emTransacao<T>(pool: pg.Pool, trabalho: (cliente: pg.PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  try {
    await cliente.query("begin");
    const resultado = await trabalho(cliente);
    await cliente.query("commit");
    cliente.release();
    return resultado;
  } catch (erro) {
    const desfeita = await cliente.query("rollback").then(
      () => true,
      () => false,
    );
    cliente.release(!desfeita);
    throw erro;
  }
}
