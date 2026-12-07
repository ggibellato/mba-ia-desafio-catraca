import { criarApp } from "./app.ts";
import { migrar } from "./banco/migrar.ts";
import { criarPool } from "./banco/pool.ts";
import { iniciarLacoDaPropagacao } from "./cancelamento/laco-propagacao.ts";
import { lerConfig } from "./config.ts";
import { iniciarLacoDoGateway } from "./ingressos/laco-gateway.ts";
import { rodarSeed } from "./seed.ts";

const config = lerConfig();
const pool = criarPool(config.databaseUrl);
await migrar(pool);
await rodarSeed(pool);

const app = await criarApp({ pool });
app.log.info(`Gateway: ${config.gatewayModo}`);
const aoFalhar = (erro: unknown) => app.log.error(erro);
const pararLacos = [iniciarLacoDoGateway(pool, { aoFalhar }), iniciarLacoDaPropagacao(pool, { aoFalhar })];

for (const sinal of ["SIGTERM", "SIGINT"] as const) {
  process.once(sinal, async () => {
    await app.close();
    await Promise.all(pararLacos.map((parar) => parar()));
    await pool.end();
    process.exit(0);
  });
}

await app.listen({ host: "0.0.0.0", port: config.porta });
