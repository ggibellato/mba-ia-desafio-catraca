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
  { intervaloMs, aoFalhar = console.error }: { intervaloMs: number; aoFalhar?: AoFalhar },
): () => Promise<void> {
  let parado = false;
  let proxima: NodeJS.Timeout | undefined;
  let voltaAtual: Promise<void> = Promise.resolve();

  async function rodar(): Promise<void> {
    try {
      await volta();
    } catch (erro) {
      aoFalhar(erro);
    } finally {
      // agenda mesmo se aoFalhar lançar: o laço não pode parar calado
      if (!parado) {
        proxima = setTimeout(comecar, intervaloMs);
      }
    }
  }

  // um aoFalhar que lança não tem a quem avisar; o erro dele é descartado e o laço segue
  function comecar(): void {
    voltaAtual = rodar().catch(() => {});
  }

  comecar();
  return async () => {
    parado = true;
    clearTimeout(proxima);
    await voltaAtual;
  };
}
