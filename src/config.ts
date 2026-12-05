export type GatewayModo = "simulado";

export interface Config {
  porta: number;
  databaseUrl: string;
  gatewayModo: GatewayModo;
}

export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const modo = env.GATEWAY_MODO ?? "simulado";
  if (modo !== "simulado") {
    throw new Error(`GATEWAY_MODO "${modo}" não existe: o único modo disponível é "simulado"`);
  }
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL não definida");
  }
  return { porta: Number(env.PORTA ?? 3000), databaseUrl, gatewayModo: modo };
}
