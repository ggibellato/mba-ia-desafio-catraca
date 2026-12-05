import { expect, it } from "vitest";
import { lerConfig } from "../../src/config.ts";

const banco = { DATABASE_URL: "postgres://usuario:senha@banco:5432/catraca" };

it("sem GATEWAY_MODO, o gateway é o simulado e a porta é 3000", () => {
  expect(lerConfig(banco)).toEqual({ porta: 3000, databaseUrl: banco.DATABASE_URL, gatewayModo: "simulado" });
});

it("recusa qualquer outro modo de gateway", () => {
  expect(() => lerConfig({ ...banco, GATEWAY_MODO: "real" })).toThrow(/único modo disponível é "simulado"/);
});
