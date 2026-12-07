export type AoFalhar = (erro: unknown) => void;

// Opções de um laço concreto (gateway, propagação), cada um com o seu intervalo padrão.
export interface OpcoesDoLaco {
  intervaloMs?: number;
  aoFalhar?: AoFalhar;
}

// Roda a volta na hora e, depois que cada volta termina, agenda a próxima para dali a intervaloMs;
// as voltas nunca se sobrepõem. Devolve parar(), que espera a volta em andamento e não agenda outra.
export function iniciarLacoPeriodico(
  volta: () => Promise<unknown>,
  { intervaloMs, aoFalhar = console.error }: Required<Pick<OpcoesDoLaco, "intervaloMs">> & OpcoesDoLaco,
): () => Promise<void> {
  let parado = false;
  let proxima: NodeJS.Timeout | undefined;
  let voltaAtual: Promise<void>;

  async function rodar(): Promise<void> {
    try {
      await volta();
    } catch (erro) {
      aoFalhar(erro);
    }
    if (!parado) {
      proxima = setTimeout(() => {
        voltaAtual = rodar();
      }, intervaloMs);
    }
  }

  voltaAtual = rodar();
  return async () => {
    parado = true;
    clearTimeout(proxima);
    await voltaAtual;
  };
}
