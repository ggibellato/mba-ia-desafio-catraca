// Códigos de erro do PostgreSQL (SQLSTATE) que o projeto trata.
export const VIOLACAO_DE_UNICIDADE = "23505";
export const VIOLACAO_DE_CHECK = "23514";

export function violou(erro: unknown, codigo: string): boolean {
  return (erro as { code?: string } | null)?.code === codigo;
}
