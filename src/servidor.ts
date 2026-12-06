import { criarApp } from "./app.ts";
import { migrar } from "./banco/migrar.ts";
import { criarPool } from "./banco/pool.ts";
import { lerConfig } from "./config.ts";
import { iniciarLacoDoGateway } from "./ingressos/laco-gateway.ts";
import { rodarSeed } from "./seed.ts";

const config = lerConfig();
const pool = criarPool(config.databaseUrl);
await migrar(pool);
await rodarSeed(pool);

const app = await criarApp({ pool });
app.log.info(`Gateway: ${config.gatewayModo}`);
const pararLaco = iniciarLacoDoGateway(pool, { aoFalhar: (erro) => app.log.error(erro) });

for (const sinal of ["SIGTERM", "SIGINT"] as const) {
  process.once(sinal, async () => {
    await app.close();
    await pararLaco();
    await pool.end();
    process.exit(0);
  });
}

await app.listen({ host: "0.0.0.0", port: config.porta });
