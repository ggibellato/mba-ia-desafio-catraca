const PRECO_EM_REAIS = /^(-?)(\d+)(?:[.,](\d{1,2}))?$/;

export function lerPreco(texto: string): number | null {
  const partes = texto.trim().match(PRECO_EM_REAIS);
  if (!partes) return null;
  const absoluto = Number(partes[2]) * 100 + Number((partes[3] ?? "").padEnd(2, "0"));
  return partes[1] === "-" ? -absoluto : absoluto;
}

export function formatarPreco(centavos: number): string {
  const reais = Math.floor(centavos / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const resto = (centavos % 100).toString().padStart(2, "0");
  return `R$ ${reais},${resto}`;
}

export function paraCampoPreco(centavos: number): string {
  return `${Math.floor(centavos / 100)},${(centavos % 100).toString().padStart(2, "0")}`;
}
