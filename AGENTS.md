# AGENTS.md — Catraca

Porta de entrada dos agentes deste repositório: comandos, regras do projeto e mapa dos artefatos.

## Comandos

Rode da raiz do repositório. Pré-requisitos: Docker (Compose v2), Git e Node.js LTS; nenhum `npm install` antes.

| Comando | O que faz |
|---|---|
| `npm run subir` | Garante a instância única de PostgreSQL (`compose.banco.yaml`) e o banco da cópia, escolhe a porta (3000 sem `.env`; a primeira livre de `CATRACA_PORTAS_APP` numa worktree), constrói e sobe a aplicação, que aplica as migrações e a seed; termina com `Produto no ar em http://localhost:<porta>`. |
| `npm run derrubar` | Encerra a aplicação da cópia e, se nenhuma outra cópia usa a instância de PostgreSQL, também a instância; o volume do banco fica. |
| `npm run gates` | Checagem de tipos, lint (Biome) e testes (unidade, integração e ponta a ponta) num container à parte, num banco descartável `<banco>_<sufixo>` criado e apagado na instância única; sai com o código dos testes. Pode rodar ao mesmo tempo em cópias diferentes. |
| `npm run lint` | Só o lint (Biome, avisos reprovam); roda também dentro dos gates e no CI. |
| `npm run nova-worktree -- <branch> [base]` | Cria a worktree `../<pasta do clone>-<branch>` com o `.env` dela (projeto de containers, banco e faixa de portas `3001-3010`). |

Credenciais da seed e endereços: [`README.md`](README.md). Para consultar o banco: `docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d <banco>` (`catraca` no clone principal; o `CATRACA_BANCO` do `.env` numa worktree).

## Regras do projeto

As regras completas e a stack estão na constitution: [`.specify/memory/constitution.md`](.specify/memory/constitution.md). As de trabalho, em uma linha cada:

1. Quem implementa uma feature não a avalia: a avaliação é do subagente `avaliador`, com contexto vazio.
2. O relatório de avaliação não se altera depois de commitado.
3. Tudo entra na `main` por PR.
4. Os gates passam antes do merge; o CI do GitHub (lint, build e gates) roda em todo PR para a `main`.
5. O modo padrão usa o gateway simulado, sem nenhuma chave real.

## Avaliação

- Protocolo do avaliador: [`.claude/agents/avaliador.md`](.claude/agents/avaliador.md). Ele recebe só o contrato, a pasta de relatórios e o commit a avaliar.
- Modelo de contrato: [`.specify/templates/contrato-template.md`](.specify/templates/contrato-template.md). Cada feature tem o seu `contrato.md`.
- Modelo de relatório: [`.specify/templates/relatorio-template.md`](.specify/templates/relatorio-template.md).
- Cada avaliação gera um arquivo novo em `specs/NNN-nome/avaliacoes/AAAA-MM-DD-HHMM.md`; uma reavaliação é outro arquivo novo.
- O relatório não se altera depois de commitado: nenhum formatador, renomeação ou correção de texto toca em `specs/*/avaliacoes/`.
- O estado é atualizado a cada avaliação, no mesmo commit do relatório, e o relatório entra num commit só dele e do estado.

## Mapa dos artefatos

| Artefato | Onde |
|---|---|
| PRD (features, grafo, waves, critérios) | [`docs/PRD.md`](docs/PRD.md) |
| Constitution (stack e regras) | [`.specify/memory/constitution.md`](.specify/memory/constitution.md) |
| Templates de spec, plano, contrato e relatório | [`.specify/templates/`](.specify/templates/) |
| Spec, plano, tarefas, contrato e relatórios de cada feature | `specs/NNN-nome/` (`spec.md`, `plan.md`, `tasks.md`, `contrato.md`, `avaliacoes/`) |
| Estado do projeto (status e relatório mais recente de cada feature) | [`docs/estado.json`](docs/estado.json) |
| Como rodar, endereços e credenciais | [`README.md`](README.md) |
| Containers do produto, da instância de PostgreSQL e dos gates | [`compose.yaml`](compose.yaml), [`compose.banco.yaml`](compose.banco.yaml), [`compose.gates.yaml`](compose.gates.yaml), [`Dockerfile`](Dockerfile) |
| Migrações do banco (aplicadas na subida, em ordem) | [`db/migracoes/`](db/migracoes/) (`001_contas.sql`, `002_eventos.sql`, `003_ingressos.sql`) |
| Código da aplicação e testes | `src/` (um módulo por domínio: `contas/`, `sessao/`, `eventos/`, `ingressos/`, `parceiros/`, `checkin/`, `cancelamento/`, `painel/`, `paginas/`), `views/` (Eta), `tests/` (`unidade/`, `integracao/`, `ponta-a-ponta/`) |
| Laço do gateway simulado (aplica as respostas vencidas dos ingressos pendentes a cada 250 ms, dentro do processo da aplicação) | [`src/ingressos/laco-gateway.ts`](src/ingressos/laco-gateway.ts), iniciado por [`src/servidor.ts`](src/servidor.ts) |
| Laço da propagação do cancelamento (a cada 1 s, leva os confirmados de evento cancelado a `refunded` e os pendentes a `cancelled` e devolve as vagas; o que falta é derivado do banco) | [`src/cancelamento/propagacao.ts`](src/cancelamento/propagacao.ts), [`src/cancelamento/laco-propagacao.ts`](src/cancelamento/laco-propagacao.ts), iniciado por [`src/servidor.ts`](src/servidor.ts); a repetição dos dois laços mora em [`src/banco/laco-periodico.ts`](src/banco/laco-periodico.ts) |
| API de parceiros (contrato fixo do brief, prefixo `/api/partner`, chave no `onRequest`, corpo lido pela própria API) | [`src/parceiros/rotas.ts`](src/parceiros/rotas.ts); contrato de interface em [`specs/004-api-parceiros/contracts/api-parceiros.md`](specs/004-api-parceiros/contracts/api-parceiros.md) |
| CI (lint, build e gates em todo PR e push na `main`) e configuração do lint | [`.github/workflows/ci.yml`](.github/workflows/ci.yml), [`biome.json`](biome.json) |
| Scripts do produto (subida, derrubada, gates e worktrees) | [`ferramentas/`](ferramentas/) — nunca em `scripts/`, que não é versionada |
| Ensaio do protocolo de avaliação | [`docs/avaliacao/ensaio/`](docs/avaliacao/ensaio/) |
| Skill de PRD do desafio e os testes dela | [`.claude/skills/prd-writer/`](.claude/skills/prd-writer/), [`docs/prd-writer-evals/`](docs/prd-writer-evals/) |

## Spec Kit

- Fluxo por feature: `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze`, e o `contrato.md` a partir do modelo.
- A extensão `git` está instalada: cada `/speckit-specify` cria a branch `NNN-nome` e muda para ela. Volte à `main` antes de especificar a próxima feature.
