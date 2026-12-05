import { spawnSync } from "node:child_process";
import { createServer } from "node:net";

const PORTA = 3000;

function portaLivre(porta) {
  return new Promise((resolver) => {
    const servidor = createServer();
    servidor.once("error", () => resolver(false));
    servidor.listen(porta, () => servidor.close(() => resolver(true)));
  });
}

const appNoAr = spawnSync("docker", ["compose", "ps", "--status", "running", "-q", "app"], { encoding: "utf8" })
  .stdout?.trim();

if (!appNoAr && !(await portaLivre(PORTA))) {
  console.error(`A porta ${PORTA} está ocupada por outro processo. Libere a porta ${PORTA} e rode npm run subir de novo.`);
  process.exit(1);
}

const subida = spawnSync("docker", ["compose", "up", "-d", "--build", "--wait"], { stdio: "inherit" });
process.exit(subida.status ?? 1);
