import { expect, it } from "vitest";
import { rotuloDoStatus } from "../../src/ingressos/status.ts";

it.each([
  ["pending", "pendente"],
  ["confirmed", "confirmado"],
  ["declined", "recusado"],
  ["cancelled", "cancelado"],
  ["refunded", "estornado"],
] as const)("%s aparece como %s", (status, rotulo) => {
  expect(rotuloDoStatus(status)).toBe(rotulo);
});
