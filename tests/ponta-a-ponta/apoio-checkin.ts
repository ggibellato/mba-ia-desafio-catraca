import { enviar } from "./apoio-http.ts";

export interface RespostaDoCheckin {
  status: number;
  mensagem: string | undefined;
  campoVazio: boolean;
  texto: string;
}

const MENSAGEM = /<p class="checkin" role="status">([^<]*)<\/p>/;
const CAMPO = /<input[^>]*\bname="codigo"[^>]*>/;

// Envia o formulário de check-in da página de gestão e lê a mensagem e o campo da resposta.
export async function fazerCheckinPelaPagina(
  base: string,
  cookie: string | undefined,
  eventoId: number,
  codigo: string,
): Promise<RespostaDoCheckin> {
  const resposta = await enviar(base, `/organizador/eventos/${eventoId}/checkin`, { codigo }, cookie);
  const texto = await resposta.text();
  const campo = texto.match(CAMPO)?.[0];
  return {
    status: resposta.status,
    mensagem: texto.match(MENSAGEM)?.[1],
    campoVazio: campo !== undefined && !/\bvalue="[^"]+"/.test(campo),
    texto,
  };
}
