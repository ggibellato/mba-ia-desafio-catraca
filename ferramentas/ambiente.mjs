import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";

export const PORTA_PADRAO = 3000;
export const ENV_EXEMPLO = ".env.example";
export const REDE = "catraca-rede";
const PROJETO_BANCO = ["compose", "-p", "catraca-banco", "-f", "compose.banco.yaml"];

export function lerEnv(caminho = ".env") {
  if (!existsSync(caminho)) return {};
  const valores = {};
  for (const linha of readFileSync(caminho, "utf8").split(/\r?\n/)) {
    const par = linha.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!par) continue;
    const entreAspas = par[2].match(/^(["'])(.*)\1$/);
    valores[par[1]] = entreAspas ? entreAspas[2] : par[2].replace(/\s+#.*$/, "");
  }
  return valores;
}

export function envDaWorktree(exemplo, nome) {
  const dinamicas = [`COMPOSE_PROJECT_NAME=catraca-${nome}`, `CATRACA_BANCO=catraca_${nome.replace(/-/g, "_")}`];
  return `${[exemplo.trimEnd(), "", "# Derivadas da branch", ...dinamicas].join("\n")}\n`;
}

export function falhar(mensagem) {
  console.error(mensagem);
  process.exit(1);
}

export function lerAmbiente() {
  const env = { ...lerEnv(), ...apenas(process.env, ["CATRACA_BANCO", "CATRACA_PORTAS_APP"]) };
  const banco = env.CATRACA_BANCO ?? "catraca";
  if (!/^[a-z][a-z0-9_]{0,55}$/.test(banco)) {
    falhar(`CATRACA_BANCO "${banco}" inválido: use letras minúsculas, números e _, começando por letra.`);
  }
  let faixa = null;
  if (env.CATRACA_PORTAS_APP !== undefined) {
    const partes = env.CATRACA_PORTAS_APP.match(/^(\d{2,5})-(\d{2,5})$/);
    if (!partes || Number(partes[1]) > Number(partes[2]) || Number(partes[2]) > 65535) {
      falhar(`CATRACA_PORTAS_APP "${env.CATRACA_PORTAS_APP}" inválida: use uma faixa como 3001-3010.`);
    }
    faixa = { inicio: Number(partes[1]), fim: Number(partes[2]), texto: env.CATRACA_PORTAS_APP };
  }
  return { banco, faixa };
}

function apenas(origem, chaves) {
  return Object.fromEntries(chaves.filter((chave) => origem[chave] !== undefined).map((chave) => [chave, origem[chave]]));
}

export function docker(args, opcoes = {}) {
  return spawnSync("docker", args, { encoding: "utf8", ...opcoes });
}

export function bancoNoAr() {
  return docker([...PROJETO_BANCO, "ps", "--status", "running", "-q", "banco"]).stdout?.trim() !== "";
}

export function subirBanco() {
  const r = docker([...PROJETO_BANCO, "up", "-d", "--wait"], { stdio: "inherit" });
  if (r.status !== 0) falhar("A instância de PostgreSQL (compose.banco.yaml) não subiu.");
}

export function derrubarBanco() {
  docker([...PROJETO_BANCO, "down"], { stdio: "inherit" });
}

function psql(sql) {
  return docker([...PROJETO_BANCO, "exec", "-T", "banco", "psql", "-U", "catraca", "-d", "postgres", "-tAc", sql]);
}

export function criarBancoSeFaltar(nome) {
  if (psql(`select 1 from pg_database where datname = '${nome}'`).stdout.trim() === "1") return;
  const r = psql(`create database ${nome}`);
  if (r.status !== 0 && !/already exists/.test(r.stderr)) falhar(`Não consegui criar o banco ${nome}: ${r.stderr}`);
}

export function apagarBanco(nome) {
  psql(`drop database if exists ${nome} with (force)`);
}

export function outrosNaRede() {
  const r = docker(["network", "inspect", REDE, "--format", "{{range .Containers}}{{.Name}} {{end}}"]);
  if (r.status !== 0) return [];
  return r.stdout.split(/\s+/).filter((nome) => nome && !nome.startsWith("catraca-banco-"));
}

export function portaLivre(porta) {
  return new Promise((resolver) => {
    const servidor = createServer();
    servidor.once("error", () => resolver(false));
    servidor.listen(porta, () => servidor.close(() => resolver(true)));
  });
}
