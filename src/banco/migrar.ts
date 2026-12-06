import { readdir, readFile } from "node:fs/promises";
import type pg from "pg";
import { desfazer } from "./transacao.ts";

const PASTA_MIGRACOES = new URL("../../db/migracoes/", import.meta.url);
const TRAVA_MIGRACOES = 72_001;

export async function migrar(pool: pg.Pool): Promise<string[]> {
  const cliente = await pool.connect();
  let quebrado = false;
  try {
    await cliente.query("select pg_advisory_lock($1)", [TRAVA_MIGRACOES]);
    await cliente.query(
      "create table if not exists migracoes (nome text primary key, aplicada_em timestamptz not null default now())",
    );
    const { rows } = await cliente.query<{ nome: string }>("select nome from migracoes");
    const jaAplicadas = new Set(rows.map((linha) => linha.nome));
    const arquivos = (await readdir(PASTA_MIGRACOES)).filter((nome) => nome.endsWith(".sql")).sort();
    const aplicadasAgora: string[] = [];
    for (const nome of arquivos) {
      if (jaAplicadas.has(nome)) continue;
      const sql = await readFile(new URL(nome, PASTA_MIGRACOES), "utf8");
      await cliente.query("begin");
      try {
        await cliente.query(sql);
        await cliente.query("insert into migracoes (nome) values ($1)", [nome]);
        await cliente.query("commit");
      } catch (erro) {
        await desfazer(cliente);
        throw erro;
      }
      aplicadasAgora.push(nome);
    }
    return aplicadasAgora;
  } catch (erro) {
    // Depois de uma falha, a conexão pode estar quebrada: descartá-la é barato e seguro.
    quebrado = true;
    throw erro;
  } finally {
    await cliente.query("select pg_advisory_unlock($1)", [TRAVA_MIGRACOES]).catch(() => undefined);
    cliente.release(quebrado);
  }
}
