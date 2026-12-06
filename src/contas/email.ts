const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Limite de tamanho de um endereço (RFC 5321). Também protege a expressão, que tem
// backtracking quadrático num texto longo sem um ponto válido depois do @.
const TAMANHO_MAXIMO = 254;

export function emailValido(email: string): boolean {
  return email.length <= TAMANHO_MAXIMO && FORMATO_DE_EMAIL.test(email);
}
