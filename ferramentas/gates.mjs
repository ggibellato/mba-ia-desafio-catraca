import { spawnSync } from "node:child_process";

const projeto = ["compose", "-p", "catraca-gates", "-f", "compose.gates.yaml"];
const docker = (...args) => spawnSync("docker", [...projeto, ...args], { stdio: "inherit" });

let codigo = 1;
try {
  codigo = docker("run", "--rm", "--build", "gates").status ?? 1;
} finally {
  docker("down", "-v", "--remove-orphans");
}
process.exit(codigo);
