export interface OpcoesDoGateway {
  sortear: () => number;
  fatorAtraso: number;
}

export interface RespostaDoGateway {
  aprova: boolean;
  respondeEm: Date;
}

interface Faixa {
  minimoMs: number;
  maximoMs: number;
}

const RAPIDA: Faixa = { minimoMs: 2000, maximoMs: 4500 };
const LENTA: Faixa = { minimoMs: 30_000, maximoMs: 39_500 };

const POR_FINAL: Record<string, { aprova: boolean; faixa: Faixa }> = {
  "0001": { aprova: true, faixa: RAPIDA },
  "0002": { aprova: false, faixa: RAPIDA },
  "0003": { aprova: true, faixa: LENTA },
  "0004": { aprova: false, faixa: LENTA },
};
const OUTRO_FINAL = { aprova: false, faixa: RAPIDA };

export function decidir(cartao: string, agora: Date, { sortear, fatorAtraso }: OpcoesDoGateway): RespostaDoGateway {
  const { aprova, faixa } = POR_FINAL[cartao.slice(-4)] ?? OUTRO_FINAL;
  const atrasoMs = (faixa.minimoMs + sortear() * (faixa.maximoMs - faixa.minimoMs)) * fatorAtraso;
  return { aprova, respondeEm: new Date(agora.getTime() + Math.round(atrasoMs)) };
}
