# Plano de implementação: Fundação e contas

**Branch**: `001-fundacao-contas` | **Data**: 2026-12-04 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/001-fundacao-contas/spec.md`

## Resumo (Summary)

A F01 monta a base que todas as outras features usam: o projeto TypeScript com Fastify e Eta, o PostgreSQL em container, a estrutura do banco aplicada na subida, a seed idempotente (dois organizadores, um participante, uma chave de parceiro), os três comandos do harness (`npm run subir`, `npm run derrubar`, `npm run gates`), o `AGENTS.md` com esses comandos, e as contas: cadastro de participante, login e logout por sessão em cookie, papéis e a barreira da área de organizador (R13). As páginas base (cabeçalho, página inicial e página inicial da área de organizador) ficam prontas para a F02 preencher. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, executado direto pelo Node (remoção de tipos nativa), sem etapa de build; o `tsc` só checa tipos nos gates.

**Dependências principais**: Fastify 5.12.8, Eta 4.6.1, `pg` 8.23.1 (da constitution) e três plugins oficiais do Fastify, com o motivo em research.md: `@fastify/view` 12.0.1 (renderiza Eta), `@fastify/formbody` 9.0.2 (lê formulários HTML) e `@fastify/cookie` 11.1.5 (cookie da sessão). Senhas com `scrypt` do próprio `node:crypto`, sem dependência.

**Armazenamento**: PostgreSQL 18.7 (imagem `postgres:18.7`), volume nomeado mantido entre subidas. Tabelas criadas aqui: `migracoes`, `contas`, `sessoes`, `chaves_parceiro`.

**Testes**: Vitest 5.1.2 — unidade (senha), integração contra o Postgres real (migrações, seed, contas, sessões) e ponta a ponta por HTTP (cadastro, login, logout, barreira R13), com o servidor ouvindo numa porta e chamado por `fetch`.

**Plataforma**: containers da aplicação (`node:26.14.0-slim`) e uma única instância de banco (`postgres:18.7`, projeto `catraca-banco`) compartilhada por todas as cópias do produto na máquina (research.md §11), orquestrados por Docker Compose v2.

**Tipo de projeto**: serviço web único: páginas renderizadas no servidor e, a partir da F04, a API de parceiros no mesmo processo.

**Metas de desempenho**: o comando de subida só devolve o terminal com o produto respondendo (`docker compose up --wait` + healthcheck).

**Restrições**: a máquina de quem avalia tem só Docker, Git e Node.js LTS; nenhuma chave de pagamento; nenhum passo manual entre o clone e o produto no ar.

**Escala/Escopo**: rotas `/`, `/entrar`, `/criar-conta`, `/sair`, `/organizador`, `/saude` ([contracts/paginas.md](contracts/paginas.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | Mensagens copiadas ao pé da letra ("Este e-mail já está em uso", "E-mail ou senha incorretos"); spec e contrato citam F01-AC1 a AC9 e R13; nada fora do brief (sem recuperação de senha, sem cadastro de organizador). | Passa |
| II. Lotação garantida pelo banco | Não se aplica: a F01 não cria vagas nem ingressos. | N/A |
| III. Trabalho depois da resposta é durável | Não se aplica ainda; a sessão fica no banco, não na memória do processo, no mesmo espírito. | N/A |
| IV. Testes contra o real | Integração e ponta a ponta contra o PostgreSQL real em container, dentro dos gates. | Passa |
| V. Simples e no escopo | Um processo da aplicação + o banco; três plugins oficiais com motivo; migrações e seed sem biblioteca extra. | Passa |
| Stack e restrições | Versões exatas no `package.json` e nas imagens do compose. | Passa |
| Fluxo de trabalho, regra 5 | Gateway padrão = simulado; a aplicação recusa subir com outro modo, pois nenhum outro existe. | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Contas de organizador A e B da seed, com papel | provê | F02 | tabela `contas` (`papel = 'organizador'`), criadas por `src/seed.ts`; credenciais no README |
| Conta de participante (seed e cadastro) | provê | F02, F03 | tabela `contas`; `buscarContaPorId()` em `src/contas/repositorio.ts`; `request.conta` com `{ id, nome, email, papel }` |
| Chave de parceiro da seed | provê | F04 | tabela `chaves_parceiro`; valor no README; a F04 consulta a tabela |
| Barreira da área de organizador | provê | F02 | `exigirOrganizador` (preHandler) em `src/sessao/sessao.ts`; toda rota sob `/organizador` o usa |
| Páginas base | provê | F02 | `views/layout.eta` (cabeçalho), `views/inicio.eta` (`GET /`), `views/organizador/inicio.eta` (`GET /organizador`) |
| Comandos de subir, derrubar e gates; seed; `AGENTS.md` | provê | todas | `package.json` (scripts), `compose.yaml`, `compose.banco.yaml`, `compose.gates.yaml`, `ferramentas/*.mjs`, `AGENTS.md` |
| Desenvolvimento em paralelo por worktree | provê | todas (wave paralela) | `.env` da worktree, `ferramentas/nova-worktree.mjs`, `ferramentas/ambiente.mjs` (research.md §11, §12) |

## Critérios cross-feature (Cross-Feature Criteria)

Os três são cobrados no contrato e nos testes da feature consumidora (spec, Esclarecimentos). Nesta feature, os testes cobrem o que eles precisam da F01:

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F01-F02-1 | `tests/ponta-a-ponta/area-organizador.test.ts` | organizador A e B da seed entram e alcançam `/organizador`; participante e visitante não |
| X-F01-F03-1 | `tests/ponta-a-ponta/contas.test.ts` | conta criada pelo formulário entra e vê o próprio nome; visitante não tem sessão |
| X-F01-F04-1 | `tests/integracao/seed.test.ts` | a chave de parceiro do README existe na tabela depois da seed, uma vez só |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/001-fundacao-contas/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/paginas.md
├── contrato.md          # contrato de avaliação (pré-requisitos, itens, mapeamento)
└── tasks.md             # /speckit-tasks
```

### Código-fonte (raiz do repositório)

```text
package.json             # versões exatas; scripts subir, derrubar, gates, typecheck, test
tsconfig.json            # noEmit, erasableSyntaxOnly, allowImportingTsExtensions
Dockerfile               # estágios base, dependencias, app (produção) e teste
compose.yaml             # name: catraca; só a aplicação (porta ${CATRACA_PORTA_APP:-3000}), na rede catraca-rede
compose.banco.yaml       # name: catraca-banco; a instância única de PostgreSQL (volume dados, rede catraca-rede)
compose.gates.yaml       # serviço gates, na rede catraca-rede; projeto catraca-gates-<sufixo> por execução
ferramentas/ambiente.mjs # lê o .env, valida nomes e faixa, garante a instância e o banco, escolhe a porta
ferramentas/subir.mjs    # instância + banco da cópia + porta (3000 ou faixa) e docker compose up --wait app
ferramentas/derrubar.mjs # encerra a aplicação da cópia e, se ninguém mais a usa, a instância
ferramentas/gates.mjs    # banco descartável com sufixo, gates, e sempre limpa (scripts do produto ficam em ferramentas/)
ferramentas/nova-worktree.mjs # cria a worktree e o .env dela
db/migracoes/
└── 001_contas.sql       # migracoes, contas, sessoes, chaves_parceiro
src/
├── servidor.ts          # entrada: migra, roda a seed, ouve na porta
├── app.ts               # monta o Fastify (plugins, sessão, rotas)
├── config.ts            # porta, DATABASE_URL, modo do gateway (padrão simulado)
├── banco/
│   ├── pool.ts
│   └── migrar.ts        # aplica db/migracoes em ordem, sob advisory lock
├── seed.ts              # idempotente (ON CONFLICT DO NOTHING)
├── contas/
│   ├── senha.ts         # scrypt: gerar e conferir
│   ├── repositorio.ts
│   └── rotas.ts         # /entrar, /criar-conta, /sair
├── sessao/
│   └── sessao.ts        # cookie, request.conta, exigirOrganizador
└── paginas/
    └── rotas.ts         # /, /organizador, /saude
views/
├── layout.eta
├── inicio.eta
├── entrar.eta
├── criar-conta.eta
├── acesso-negado.eta
└── organizador/inicio.eta
tests/
├── unidade/senha.test.ts
├── integracao/{migrar,seed,contas}.test.ts
└── ponta-a-ponta/{contas,area-organizador}.test.ts
README.md                # Como rodar, Endereços, Credenciais
AGENTS.md                # seção Comandos preenchida
```

**Decisão de estrutura**: um projeto só, por módulo de domínio (`contas`, `sessao`, `paginas`), como a constitution fixa. As features seguintes acrescentam módulos irmãos (`eventos`, `ingressos`, `parceiros`) e migrações `002_…` em diante.

## Controle de complexidade (Complexity Tracking)

Sem violações.
