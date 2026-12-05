import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const TAMANHO_HASH = 64;

function derivar(senha: string, sal: Buffer, tamanho: number): Promise<Buffer> {
  return new Promise((resolver, rejeitar) => {
    scrypt(senha, sal, tamanho, (erro, chave) => (erro ? rejeitar(erro) : resolver(chave)));
  });
}

export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await derivar(senha, sal, TAMANHO_HASH);
  return `scrypt$${sal.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function conferirSenha(senha: string, guardado: string): Promise<boolean> {
  const [tipo, sal, hash] = guardado.split("$");
  if (tipo !== "scrypt" || !sal || !hash) return false;
  const esperado = Buffer.from(hash, "base64url");
  const obtido = await derivar(senha, Buffer.from(sal, "base64url"), esperado.length);
  return timingSafeEqual(obtido, esperado);
}
