import { describe, expect, it } from "vitest";
import { ENV_EXEMPLO, envDaWorktree, lerEnv } from "../../ferramentas/ambiente.mjs";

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
