import { expect, it } from "vitest";
import { lerPedidoDeCompra } from "../../src/parceiros/corpo.ts";

const PEDIDO = { buyerEmail: "ana@example.com", cardNumber: "4000000000000001" };
const JSON_VALIDO = JSON.stringify(PEDIDO);

it.each(["application/json", "application/json; charset=utf-8", "Application/JSON"])("lê o pedido com %j", (tipo) => {
  expect(lerPedidoDeCompra(tipo, JSON_VALIDO)).toEqual(PEDIDO);
});

it("ignora campos a mais", () => {
  expect(lerPedidoDeCompra("application/json", JSON.stringify({ ...PEDIDO, extra: 1 }))).toEqual(PEDIDO);
});

it.each([
  "text/plain",
  "application/x-www-form-urlencoded",
  undefined,
  "",
  "foo/bar",
  "application/jsonx",
])("recusa o tipo %j mesmo com JSON válido", (tipo) => {
  expect(lerPedidoDeCompra(tipo, JSON_VALIDO)).toBeNull();
});

it.each(["{x", "", "[]", "1", '"x"', "null"])("recusa o corpo %j", (texto) => {
  expect(lerPedidoDeCompra("application/json", texto)).toBeNull();
});

it("recusa corpo ausente", () => {
  expect(lerPedidoDeCompra("application/json", undefined)).toBeNull();
});

it.each([
  ["sem buyerEmail", { cardNumber: "4000000000000001" }],
  ["sem cardNumber", { buyerEmail: "ana@example.com" }],
  ["cardNumber número", { ...PEDIDO, cardNumber: 4000000000000001 }],
  ["cardNumber null", { ...PEDIDO, cardNumber: null }],
  ["cardNumber lista", { ...PEDIDO, cardNumber: ["4000000000000001"] }],
  ["buyerEmail número", { ...PEDIDO, buyerEmail: 1 }],
])("recusa %s", (_caso, corpo) => {
  expect(lerPedidoDeCompra("application/json", JSON.stringify(corpo))).toBeNull();
});

// A regra completa do e-mail está em email.test.ts; aqui basta provar que ela é aplicada.
it("recusa e-mail mal formado", () => {
  expect(lerPedidoDeCompra("application/json", JSON.stringify({ ...PEDIDO, buyerEmail: "ana@" }))).toBeNull();
});

it.each([
  "123",
  "400000000000001",
  "40000000000000011",
  "400000000000000a",
  " 4000000000000001",
  "4000000000000001 ",
  "4000 0000 0000 0001",
])("recusa o cartão %j", (cartao) => {
  expect(lerPedidoDeCompra("application/json", JSON.stringify({ ...PEDIDO, cardNumber: cartao }))).toBeNull();
});
