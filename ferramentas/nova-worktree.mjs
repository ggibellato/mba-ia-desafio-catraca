import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { ENV_EXEMPLO, envDaWorktree, falhar } from "./ambiente.mjs";

const [branch, base = "HEAD"] = process.argv.slice(2);
if (!branch) falhar("Uso: npm run nova-worktree -- <branch> [base]");
if (!existsSync(ENV_EXEMPLO)) falhar(`${ENV_EXEMPLO} não encontrado: rode na raiz do clone.`);

const nome = branch.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
if (!/^[a-z]/.test(nome)) falhar(`Branch "${branch}" precisa começar por uma letra para virar nome de banco.`);

const pasta = resolve("..", `${basename(process.cwd())}-${nome}`);
const git = (...args) => spawnSync("git", args, { encoding: "utf8" });
const existe = git("rev-parse", "--verify", "--quiet", `refs/heads/${branch}`).status === 0;
const criada = existe ? git("worktree", "add", pasta, branch) : git("worktree", "add", "-b", branch, pasta, base);
if (criada.status !== 0) falhar(criada.stderr.trim());

const env = envDaWorktree(readFileSync(ENV_EXEMPLO, "utf8"), nome);
writeFileSync(resolve(pasta, ".env"), env);
console.log(`Worktree em ${pasta}, branch ${branch}, com o .env:\n${env}Nela: npm run subir`);
