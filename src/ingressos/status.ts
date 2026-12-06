export type StatusDoIngresso = "pending" | "confirmed" | "declined" | "cancelled" | "refunded";

const ROTULOS: Record<StatusDoIngresso, string> = {
  pending: "pendente",
  confirmed: "confirmado",
  declined: "recusado",
  cancelled: "cancelado",
  refunded: "estornado",
};

export function rotuloDoStatus(status: StatusDoIngresso): string {
  return ROTULOS[status];
}
