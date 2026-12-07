import { expect, it } from "vitest";
import { acoesPermitidas } from "../../src/eventos/acoes.ts";

it("rascunho publica e edita; publicado edita, cancela e faz check-in; cancelado só faz check-in (R02, R10, R11)", () => {
  expect(acoesPermitidas("rascunho")).toEqual({ publicar: true, editar: true, cancelar: false, checkin: false });
  expect(acoesPermitidas("publicado")).toEqual({ publicar: false, editar: true, cancelar: true, checkin: true });
  expect(acoesPermitidas("cancelado")).toEqual({ publicar: false, editar: false, cancelar: false, checkin: true });
});
