import { randomBytes } from "node:crypto";
import {
  apagarBanco,
  bancoNoAr,
  criarBancoSeFaltar,
  derrubarBanco,
  docker,
  lerAmbiente,
  outrosNaRede,
  subirBanco,
} from "./ambiente.mjs";

const sufixo = randomBytes(3).toString("hex");
const bancoDosTestes = `${lerAmbiente().banco}_${sufixo}`;
const projeto = ["compose", "-p", `catraca-gates-${sufixo}`, "-f", "compose.gates.yaml"];
const env = { ...process.env, CATRACA_BANCO_GATES: bancoDosTestes };

const subiuOBanco = !bancoNoAr();
if (subiuOBanco) subirBanco();

let codigo = 1;
try {
  criarBancoSeFaltar(bancoDosTestes);
  codigo = docker([...projeto, "run", "--rm", "--build", "gates"], { stdio: "inherit", env }).status ?? 1;
} finally {
  docker([...projeto, "down", "--remove-orphans", "--rmi", "local"], { stdio: "inherit", env });
  apagarBanco(bancoDosTestes);
  if (subiuOBanco && outrosNaRede().length === 0) derrubarBanco();
}
process.exit(codigo);
