import { estaNoFuturo, lerDataHora } from "./datas.ts";
import { lerPreco } from "./formato.ts";
import type { DadosEvento } from "./repositorio.ts";

export const CAMPOS_DO_EVENTO = ["nome", "inicio", "local", "lotacao", "preco"] as const;
export type CampoDoEvento = (typeof CAMPOS_DO_EVENTO)[number];
export type ValoresDoFormulario = Record<CampoDoEvento, string>;
export type ErrosDoFormulario = Partial<Record<CampoDoEvento, string>>;

export const MENSAGENS = {
  obrigatorio: "Campo obrigatório",
  dataInvalida: "Data e hora inválidas",
  dataNoPassado: "A data de início precisa estar no futuro",
  lotacao: "A lotação precisa ser um número inteiro maior ou igual a 1",
  lotacaoAbaixoDasVagas: (vagasOcupadas: number) =>
    `A lotação não pode ser menor que as vagas ocupadas (${vagasOcupadas})`,
  precoInvalido: "Preço inválido: use reais, como 100,00",
  precoNaoPositivo: "O preço precisa ser maior que zero",
} as const;

const INTEIRO = /^-?\d+$/;
const MAIOR_INTEIRO_DO_BANCO = 2_147_483_647;

export type ResultadoDaValidacao =
  | { ok: true; dados: DadosEvento }
  | { ok: false; erros: ErrosDoFormulario; valores: ValoresDoFormulario };

function valoresDigitados(formulario: Record<string, string | undefined>): ValoresDoFormulario {
  return Object.fromEntries(
    CAMPOS_DO_EVENTO.map((campo) => [campo, (formulario[campo] ?? "").trim()]),
  ) as ValoresDoFormulario;
}

export function validarEvento(
  formulario: Record<string, string | undefined>,
  agora: Date,
  vagasOcupadas = 0,
): ResultadoDaValidacao {
  const valores = valoresDigitados(formulario);
  const erros: ErrosDoFormulario = {};

  for (const campo of CAMPOS_DO_EVENTO) {
    if (!valores[campo]) erros[campo] = MENSAGENS.obrigatorio;
  }

  const inicio = valores.inicio ? lerDataHora(valores.inicio) : null;
  if (valores.inicio && !inicio) erros.inicio = MENSAGENS.dataInvalida;
  else if (inicio && !estaNoFuturo(inicio, agora)) erros.inicio = MENSAGENS.dataNoPassado;

  const lotacao = INTEIRO.test(valores.lotacao) ? Number(valores.lotacao) : null;
  if (valores.lotacao && (lotacao === null || lotacao < 1 || lotacao > MAIOR_INTEIRO_DO_BANCO)) {
    erros.lotacao = MENSAGENS.lotacao;
  } else if (lotacao !== null && lotacao < vagasOcupadas) {
    erros.lotacao = MENSAGENS.lotacaoAbaixoDasVagas(vagasOcupadas);
  }

  const preco = valores.preco ? lerPreco(valores.preco) : null;
  if (valores.preco && (preco === null || preco > MAIOR_INTEIRO_DO_BANCO)) erros.preco = MENSAGENS.precoInvalido;
  else if (preco !== null && preco <= 0) erros.preco = MENSAGENS.precoNaoPositivo;

  if (Object.keys(erros).length > 0 || !inicio || lotacao === null || preco === null) return { ok: false, erros, valores };
  return { ok: true, dados: { nome: valores.nome, inicio, local: valores.local, lotacao, preco } };
}
