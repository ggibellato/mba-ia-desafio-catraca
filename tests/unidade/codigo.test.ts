import { expect, it } from "vitest";
import { sortearCodigo } from "../../src/ingressos/codigo.ts";

it("sorteia 8 caracteres do alfabeto sem 0, O, 1 e I", () => {
  for (let vez = 0; vez < 1000; vez++) {
    expect(sortearCodigo()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
  }
});
