const DEZESSEIS_DIGITOS = /^\d{16}$/;

// Exatamente 16 dígitos, sem espaços: a regra da API de parceiros.
export function temDezesseisDigitos(cartao: string): boolean {
  return DEZESSEIS_DIGITOS.test(cartao);
}

// Na vitrine, espaços nas pontas do campo do formulário são tolerados.
export function cartaoValido(cartao: string): boolean {
  return temDezesseisDigitos(cartao.trim());
}
