import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { falhar } from "./ambiente.mjs";

const FAIXA_PADRAO = "3001-3010";
const [branch, base = "HEAD"] = process.argv.slice(2);
if (!branch) falhar("Uso: npm run nova-worktree -- <branch> [base]");

const nome = branch.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
if (!/^[a-z]/.test(nome)) falhar(`Branch "${branch}" precisa começar por uma letra para virar nome de banco.`);

const pasta = resolve("..", `${basename(process.cwd())}-${nome}`);
const git = (...args) => spawnSync("git", args, { encoding: "utf8" });
const existe = git("rev-parse", "--verify", "--quiet", `refs/heads/${branch}`).status === 0;
const criada = existe ? git("worktree", "add", pasta, branch) : git("worktree", "add", "-b", branch, pasta, base);
if (criada.status !== 0) falhar(criada.stderr.trim());

const env = [
  `COMPOSE_PROJECT_NAME=catraca-${nome}`,
  `CATRACA_BANCO=catraca_${nome.replace(/-/g, "_")}`,
  `CATRACA_PORTAS_APP=${FAIXA_PADRAO}`,
];
writeFileSync(resolve(pasta, ".env"), `${env.join("\n")}\n`);
console.log(`Worktree em ${pasta}, branch ${branch}:\n${env.join("\n")}\nNela: npm run subir`);
