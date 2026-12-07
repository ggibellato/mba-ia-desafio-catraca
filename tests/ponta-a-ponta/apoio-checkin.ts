import { comprarPelaApi, numeroDoIngresso, statusNaApi, ticketIdDe } from "./apoio-api.ts";
import { CARTAO_APROVA_RAPIDO } from "./apoio-compra.ts";
import { enviar } from "./apoio-http.ts";

export interface RespostaDoCheckin {
  status: number;
  destino: string | null;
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
  eventoId: number | string,
  codigo: string,
): Promise<RespostaDoCheckin> {
  const resposta = await enviar(base, `/organizador/eventos/${eventoId}/checkin`, { codigo }, cookie);
  const texto = await resposta.text();
  const campo = texto.match(CAMPO)?.[0];
  return {
    status: resposta.status,
    destino: resposta.headers.get("location"),
    mensagem: texto.match(MENSAGEM)?.[1],
    campoVazio: campo !== undefined && !/\bvalue="[^"]+"/.test(campo),
    texto,
  };
}

export interface IngressoDaApi {
  ticketId: string;
  codigo: string;
  id: number;
}

// Compra pela API com o cartão que aprova rápido e espera a confirmação. Espera com um laço
// próprio, e não com expect.poll, para poder ser usada também em beforeAll.
export async function confirmadoPelaApi(base: string, eventoId: number): Promise<IngressoDaApi> {
  const compra = await comprarPelaApi(base, eventoId, CARTAO_APROVA_RAPIDO);
  const ticketId = ticketIdDe(compra);
  const limite = Date.now() + 6000;
  while ((await statusNaApi(base, ticketId)) !== "confirmed") {
    if (Date.now() > limite) throw new Error(`${ticketId} não confirmou em 6 s`);
    await new Promise((resolver) => setTimeout(resolver, 100));
  }
  return { ticketId, codigo: (compra.corpo as { code: string }).code, id: numeroDoIngresso(ticketId) };
}
