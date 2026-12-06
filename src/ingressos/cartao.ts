const DEZESSEIS_DIGITOS = /^\d{16}$/;

export function cartaoValido(cartao: string): boolean {
  return DEZESSEIS_DIGITOS.test(cartao.trim());
}
