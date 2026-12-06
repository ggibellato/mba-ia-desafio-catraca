import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ENV_EXEMPLO, envDaWorktree, lerAmbiente, lerEnv } from "../../ferramentas/ambiente.mjs";

describe(".env da worktree", () => {
  it("mantém o exemplo e acrescenta o projeto e o banco derivados do nome da branch", () => {
    const env = envDaWorktree("# faixa\nCATRACA_PORTAS_APP=3001-3010\n\n", "f05-check-in");

    expect(env).toBe(
      "# faixa\nCATRACA_PORTAS_APP=3001-3010\n\n# Derivadas da branch\nCOMPOSE_PROJECT_NAME=catraca-f05-check-in\nCATRACA_BANCO=catraca_f05_check_in\n",
    );
  });

  it("o .env.example versionado traz só a faixa de portas ativa, com o gateway no padrão", () => {
    expect(lerEnv(ENV_EXEMPLO)).toEqual({ CATRACA_PORTAS_APP: "3001-3010" });
  });
});

describe("leitura do ambiente", () => {
  afterEach(() => {
    delete process.env.CATRACA_BANCO;
  });

  it("um comentário no fim da linha do .env não entra no valor", () => {
    const arquivo = join(mkdtempSync(join(tmpdir(), "catraca-env-")), ".env");
    writeFileSync(arquivo, "CATRACA_PORTAS_APP=3001-3010 # faixa das worktrees\nCATRACA_BANCO=\"com # dentro\"\n");

    expect(lerEnv(arquivo)).toEqual({ CATRACA_PORTAS_APP: "3001-3010", CATRACA_BANCO: "com # dentro" });
  });

  it("aceita o banco derivado de uma branch longa do Spec Kit", () => {
    process.env.CATRACA_BANCO = "catraca_006_estorno_cancelamento_ingressos";

    expect(lerAmbiente().banco).toBe("catraca_006_estorno_cancelamento_ingressos");
  });
});
