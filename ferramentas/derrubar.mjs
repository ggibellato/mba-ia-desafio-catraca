import { derrubarBanco, docker, outrosNaRede } from "./ambiente.mjs";

const app = docker(["compose", "down", "--remove-orphans"], { stdio: "inherit" });
if (outrosNaRede().length === 0) derrubarBanco();
process.exit(app.status ?? 1);
