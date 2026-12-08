import { abrir } from "./apoio-http.ts";

export const ROTULOS = ["Confirmados", "Pendentes", "Check-ins", "Vagas disponíveis", "Receita", "Estornados"] as const;
export type Rotulo = (typeof ROTULOS)[number];
export type NumerosDoPainel = Partial<Record<Rotulo, string>>;

// Os números do bloco "Painel", lidos pelos rótulos exatos de R12 (um par <dt>/<dd> por linha).
export function numerosDoPainel(texto: string): NumerosDoPainel {
  const numeros: NumerosDoPainel = {};
  for (const [, rotulo, valor] of texto.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]*)<\/dd>/g)) {
    if (rotulo && (ROTULOS as readonly string[]).includes(rotulo)) numeros[rotulo as Rotulo] = valor;
  }
  return numeros;
}

export async function lerPainel(
  base: string,
  cookie: string | undefined,
  eventoId: number,
): Promise<{ status: number; numeros: NumerosDoPainel; texto: string }> {
  const resposta = await abrir(base, `/organizador/eventos/${eventoId}`, cookie);
  const texto = await resposta.text();
  return { status: resposta.status, numeros: numerosDoPainel(texto), texto };
}

// Os seis números como o organizador os lê, na ordem do brief: "Confirmados 3;…;Estornados 0".
export function emLinha(numeros: NumerosDoPainel): string {
  return ROTULOS.map((rotulo) => `${rotulo} ${numeros[rotulo] ?? "?"}`).join(";");
}
