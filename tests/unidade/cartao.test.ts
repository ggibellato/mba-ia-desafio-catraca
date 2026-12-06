import { expect, it } from "vitest";
import { cartaoValido } from "../../src/ingressos/cartao.ts";

it.each(["4000000000000001", "  4000000000000001 "])("aceita %j", (cartao) => {
  expect(cartaoValido(cartao)).toBe(true);
});

it.each(["400000000000001", "40000000000000011", "400000000000000a", "4000 0000 0000 0001", ""])(
  "recusa %j",
  (cartao) => {
    expect(cartaoValido(cartao)).toBe(false);
  },
);
