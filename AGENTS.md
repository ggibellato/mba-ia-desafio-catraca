# AGENTS.md — Catraca

Porta de entrada dos agentes deste repositório: comandos, regras do projeto e mapa dos artefatos.

## Comandos

Rode da raiz do repositório. Pré-requisitos: Docker (Compose v2), Git e Node.js LTS; nenhum `npm install` antes.

| Comando | O que faz |
|---|---|
| `npm run subir` | Confere a porta 3000, constrói e sobe a aplicação e o banco, aplica as migrações e a seed; devolve o terminal com o produto respondendo em `http://localhost:3000`. |
| `npm run derrubar` | Encerra os containers e libera a porta; o volume do banco fica. |
| `npm run gates` | Checagem de tipos e testes (unidade, integração e ponta a ponta) num projeto Compose à parte (`catraca-gates`), com banco descartável; sai com o código dos testes. |

Credenciais da seed e endereços: [`README.md`](README.md). Para consultar o banco com o produto no ar: `docker compose exec -T banco psql -U catraca -d catraca`.

## Regras do projeto

As regras completas e a stack estão na constitution: [`.specify/memory/constitution.md`](.specify/memory/constitution.md). As de trabalho, em uma linha cada:

1. Quem implementa uma feature não a avalia: a avaliação é do subagente `avaliador`, com contexto vazio.
2. O relatório de avaliação não se altera depois de commitado.
3. Tudo entra na `main` por PR.
4. Os gates passam antes do merge.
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
| Containers do produto e dos gates | [`compose.yaml`](compose.yaml), [`compose.gates.yaml`](compose.gates.yaml), [`Dockerfile`](Dockerfile) |
| Migrações do banco (aplicadas na subida, em ordem) | [`db/migracoes/`](db/migracoes/) |
| Código da aplicação e testes | `src/` (um módulo por domínio), `views/` (Eta), `tests/` (`unidade/`, `integracao/`, `ponta-a-ponta/`) |
| Scripts do produto (subida e gates) | [`ferramentas/`](ferramentas/) — nunca em `scripts/`, que não é versionada |
| Ensaio do protocolo de avaliação | [`docs/avaliacao/ensaio/`](docs/avaliacao/ensaio/) |
| Skill de PRD do desafio e os testes dela | [`.claude/skills/prd-writer/`](.claude/skills/prd-writer/), [`docs/prd-writer-evals/`](docs/prd-writer-evals/) |

## Spec Kit

- Fluxo por feature: `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze`, e o `contrato.md` a partir do modelo.
- A extensão `git` está instalada: cada `/speckit-specify` cria a branch `NNN-nome` e muda para ela. Volte à `main` antes de especificar a próxima feature.
