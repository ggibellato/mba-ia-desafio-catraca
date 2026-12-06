import { expect, it } from "vitest";
import { acoesPermitidas } from "../../src/eventos/acoes.ts";

it("rascunho publica e edita; publicado edita e cancela; cancelado não permite nada (R02, R11)", () => {
  expect(acoesPermitidas("rascunho")).toEqual({ publicar: true, editar: true, cancelar: false });
  expect(acoesPermitidas("publicado")).toEqual({ publicar: false, editar: true, cancelar: true });
  expect(acoesPermitidas("cancelado")).toEqual({ publicar: false, editar: false, cancelar: false });
});
