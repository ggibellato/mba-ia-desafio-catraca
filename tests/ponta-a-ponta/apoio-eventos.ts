import { paraCampoDataHora } from "../../src/eventos/datas.ts";
import { abrir, cookieDaSessao, enviar } from "./apoio-http.ts";

const UM_DIA_MS = 86_400_000;

export function dataRelativa(dias: number): string {
  return paraCampoDataHora(new Date(Date.now() + dias * UM_DIA_MS));
}

export function camposDoEvento(mudancas: Record<string, string> = {}): Record<string, string> {
  return { nome: "Show de teste", inicio: dataRelativa(1), local: "Bar de teste", lotacao: "2", preco: "100,00", ...mudancas };
}

export async function entrarComo(base: string, conta: { email: string; senha: string }): Promise<string> {
  const cookie = cookieDaSessao(await enviar(base, "/entrar", { email: conta.email, senha: conta.senha }));
  if (!cookie) throw new Error(`login de ${conta.email} falhou`);
  return cookie;
}

export async function criarEvento(base: string, cookie: string, mudancas: Record<string, string> = {}): Promise<number> {
  const resposta = await enviar(base, "/organizador/eventos", camposDoEvento(mudancas), cookie);
  const destino = resposta.headers.get("location") ?? "";
  const id = Number(destino.match(/^\/organizador\/eventos\/(\d+)$/)?.[1]);
  if (resposta.status !== 303 || !id) throw new Error(`criar evento respondeu ${resposta.status} ${destino}`);
  return id;
}

export function publicarEvento(base: string, cookie: string, id: number): Promise<Response> {
  return enviar(base, `/organizador/eventos/${id}/publicar`, {}, cookie);
}

export async function eventoAVenda(base: string, cookie: string, mudancas: Record<string, string> = {}): Promise<number> {
  const id = await criarEvento(base, cookie, mudancas);
  await publicarEvento(base, cookie, id);
  return id;
}

export function cancelarEvento(base: string, cookie: string, id: number): Promise<Response> {
  return enviar(base, `/organizador/eventos/${id}/cancelar`, {}, cookie);
}

export async function textoDe(base: string, caminho: string, cookie?: string): Promise<{ status: number; texto: string }> {
  const resposta = await abrir(base, caminho, cookie);
  return { status: resposta.status, texto: await resposta.text() };
}
