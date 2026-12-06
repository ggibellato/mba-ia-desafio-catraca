import { expect, it } from "vitest";
import { idDoEvento, idDoIngresso, lerIdDoEventoDaApi, lerIdDoIngresso } from "../../src/parceiros/ids.ts";

it("formata os ids com o prefixo do tipo", () => {
  expect(idDoEvento(42)).toBe("evt_42");
  expect(idDoIngresso(51)).toBe("tkt_51");
});

it("lê o id do evento", () => {
  expect(lerIdDoEventoDaApi("evt_42")).toBe(42);
  expect(lerIdDoEventoDaApi("evt_999999999999999")).toBe(999999999999999);
});

it("lê o id do ingresso", () => {
  expect(lerIdDoIngresso("tkt_51")).toBe(51);
  expect(lerIdDoIngresso("tkt_999999999999999")).toBe(999999999999999);
});

it.each(["42", "evt_", "evt_042", "evt_0", "evt_abc", "evt_1234567890123456", "tkt_42", "EVT_42", "evt_42 ", ""])(
  "o evento %j é inexistente",
  (texto) => {
    expect(lerIdDoEventoDaApi(texto)).toBeNull();
  },
);

it.each(["51", "tkt_", "tkt_051", "tkt_0", "tkt_abc", "tkt_1234567890123456", "evt_51", "TKT_51", ""])(
  "o ingresso %j é inexistente",
  (texto) => {
    expect(lerIdDoIngresso(texto)).toBeNull();
  },
);
