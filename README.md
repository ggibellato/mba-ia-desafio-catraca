# Catraca

Plataforma de venda de ingressos e check-in para eventos.

## Como rodar

Pré-requisitos: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS. Nenhuma outra instalação, nenhum arquivo de ambiente e nenhuma chave de pagamento: o modo padrão usa o gateway simulado.

| Comando | O que faz |
|---|---|
| `npm run subir` | Constrói e sobe a aplicação e o banco, aplica a estrutura do banco e carrega a seed. Só devolve o terminal com o produto respondendo e termina com `Produto no ar em http://localhost:3000`. |
| `npm run derrubar` | Encerra os containers e libera a porta. Os dados do banco ficam no volume, e a seed roda de novo sem erro na próxima subida. |
| `npm run gates` | Checagem de tipos, lint e testes automatizados, num container à parte e num banco descartável. Termina com o código de saída dos testes e não deixa container nem banco. |

Nenhum dos três precisa de `npm install` antes.

## Endereços

| O quê | Endereço |
|---|---|
| Web (`$WEB`) | http://localhost:3000 |
| API (`$API`) | http://localhost:3000 |

A porta 3000 precisa estar livre; se estiver ocupada, a subida falha com uma mensagem que cita a porta.

## Credenciais

Criadas pela seed:

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `organizador.a@catraca.local` | `catraca-org-a` |
| Organizador B | `organizador.b@catraca.local` | `catraca-org-b` |
| Participante | `participante@catraca.local` | `catraca-participante` |

Chave de parceiro (cabeçalho `X-Api-Key` da API): `catraca-parceiro-demo`.

## Desenvolvimento em paralelo (worktrees)

Para rodar várias cópias do produto ao mesmo tempo, uma por worktree, todas usam a mesma instância de PostgreSQL, cada uma com o próprio banco e a própria porta. O clone principal, sem nenhuma configuração, continua na porta 3000 com o banco `catraca`.

```bash
npm run nova-worktree -- <branch> [base]   # cria ../<pasta do clone>-<branch> com o .env dela
cd ../<pasta do clone>-<branch> && npm run subir
```

O `.env` da worktree fica fora do Git. O `nova-worktree` copia o `.env.example` versionado, que traz os valores fixos, e acrescenta as variáveis que dependem do nome da branch. Para mudar a faixa de portas de todas as worktrees novas, edite o `.env.example`; para uma worktree só, o `.env` dela.

| Variável | Exemplo | Uso |
|---|---|---|
| `COMPOSE_PROJECT_NAME` | `catraca-f05` | nome dos containers da aplicação da worktree; derivada da branch |
| `CATRACA_BANCO` | `catraca_f05` | banco da worktree na instância única; derivada da branch |
| `CATRACA_PORTAS_APP` | `3001-3010` | faixa de portas da aplicação: a subida usa a primeira livre e informa o endereço; vem do `.env.example` |
| `GATEWAY_MODO` | `simulado` | modo do gateway de pagamento; o único é o simulado, que já é o padrão sem `.env`; fica comentada no `.env.example` |

Na worktree, `npm run derrubar` encerra só a aplicação dela; a instância de PostgreSQL só para quando nenhuma cópia a usa. Os gates de cópias diferentes podem rodar ao mesmo tempo. Para apagar o banco de uma worktree que não existe mais: `docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d postgres -c "drop database <banco> with (force)"`.

## Mapa dos artefatos

| Artefato | Onde |
|---|---|
| PRD: features com provê/consome, grafo de dependências, waves, critérios de aceite e cross-feature | [`docs/PRD.md`](docs/PRD.md) |
| Arquivo de estado: status e relatório mais recente de cada feature | [`docs/estado.json`](docs/estado.json) |
| Porta de entrada dos agentes: comandos, regras e mapa do código | [`AGENTS.md`](AGENTS.md) (o [`CLAUDE.md`](CLAUDE.md) aponta para ele) |
| Constitution do projeto (stack e regras) | [`.specify/memory/constitution.md`](.specify/memory/constitution.md) |
| Protocolo do avaliador e modelos de contrato e relatório | [`.claude/agents/avaliador.md`](.claude/agents/avaliador.md), [`.specify/templates/contrato-template.md`](.specify/templates/contrato-template.md), [`.specify/templates/relatorio-template.md`](.specify/templates/relatorio-template.md) |

Cada feature tem uma pasta com a spec (`spec.md`), o plano (`plan.md`, com `research.md`, `data-model.md` e `contracts/`), as tarefas (`tasks.md`), o contrato de avaliação (`contrato.md`) e os relatórios (`avaliacoes/`):

| Feature | Wave | Pasta | Relatório mais recente | PRs |
|---|---|---|---|---|
| F01 Fundação e contas | 1 | [`specs/001-fundacao-contas/`](specs/001-fundacao-contas/) | [`2026-12-05-1407.md`](specs/001-fundacao-contas/avaliacoes/2026-12-05-1407.md) | [#3](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/3), [#4](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/4), [#5](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/5), [#6](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/6) |
| F02 Gestão de eventos | 2 | [`specs/002-gestao-eventos/`](specs/002-gestao-eventos/) | [`2026-12-05-1513.md`](specs/002-gestao-eventos/avaliacoes/2026-12-05-1513.md) | [#7](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/7), [#8](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/8) |
| F03 Compra na vitrine | 3 | [`specs/003-compra-vitrine/`](specs/003-compra-vitrine/) | [`2026-12-06-1116.md`](specs/003-compra-vitrine/avaliacoes/2026-12-06-1116.md) | [#10](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/10), [#12](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/12) |
| F04 API de parceiros | 4 | [`specs/004-api-parceiros/`](specs/004-api-parceiros/) | [`2026-12-06-1736.md`](specs/004-api-parceiros/avaliacoes/2026-12-06-1736.md) | [#14](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/14), [#15](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/15) |
| F05 Check-in | 5 (paralela) | [`specs/005-checkin/`](specs/005-checkin/) | [`2026-12-07-1905.md`](specs/005-checkin/avaliacoes/2026-12-07-1905.md) | [#16](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/16) (spec da wave), [#17](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/17) |
| F06 Estorno e cancelamento de ingressos | 5 (paralela) | [`specs/006-estorno-cancelamento/`](specs/006-estorno-cancelamento/) | [`2026-12-07-1914.md`](specs/006-estorno-cancelamento/avaliacoes/2026-12-07-1914.md) | [#16](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/16) (spec da wave), [#18](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/18) |
| F07 Painel do evento | 6 | [`specs/007-painel-evento/`](specs/007-painel-evento/) | [`2026-12-08-0618.md`](specs/007-painel-evento/avaliacoes/2026-12-08-0618.md) | [#20](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/20), [#21](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/21) |

**Wave paralela (F05 + F06)**: implementadas ao mesmo tempo, cada uma na sua branch e worktree, por duas sessões de agente lado a lado, e integradas pelos PRs [#17](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/17) (F05) e [#18](https://github.com/ggibellato/mba-ia-desafio-catraca/pull/18) (F06). Na lista de commits dos dois PRs, o primeiro commit de cada um é anterior ao último do outro, e os commits de trabalho se intercalam. Os dois entraram por merge commit, então os commits avaliados estão na história da `main`.

## Decisões

### A stack e por quê

TypeScript sobre Node.js 26.14.0 (o LTS na data), com Fastify 5.12.8 e Eta 4.6.1, PostgreSQL 18.7 em container (driver `pg` 8.23.1) e Vitest 5.1.2. As versões foram conferidas no registro do npm e nas tags oficiais da imagem, não escritas de memória.

- **Node.js**, porque a máquina de quem avalia só tem Node LTS, Docker e Git: os comandos do produto são scripts do npm, sem outro runtime fora de container.
- **Fastify + Eta**, porque um único processo serve as páginas renderizadas no servidor e a API de parceiros, e o `inject()` permite testar as rotas sem rede. Uma SPA traria um build a mais sem ganho para um produto que o enunciado diz não avaliar pelo visual.
- **PostgreSQL** em vez de SQLite ou de um banco em memória, porque a regra de lotação (R07) precisa valer com transações realmente concorrentes: travas de linha e `UPDATE` condicional são do banco, e o teste de concorrência só prova algo se o banco for o mesmo da produção. Usamos a 18.7 e não a 19.0, que ainda é `.0`.
- **Vitest**, porque um único runner cobre unidade, integração contra o PostgreSQL real e ponta a ponta por HTTP; os gates rodam num container à parte, com um banco descartável por execução.

### Como R07 foi garantida sob concorrência

A compra, pela vitrine e pela API (as duas chamam a mesma função), reserva a vaga com um único `UPDATE` condicional, na mesma transação do `INSERT` do ingresso:

```sql
update eventos set vagas_ocupadas = vagas_ocupadas + 1
 where id = $1 and status = 'publicado' and vagas_ocupadas < lotacao
returning preco
```

O PostgreSQL trava a linha do evento: com 30 pedidos simultâneos, cada `UPDATE` espera o anterior e relê a condição, então 5 mudam uma linha e os outros 25 mudam zero e viram `409 sold_out`. Escolhemos isso em vez de "contar e inserir" (que deixa dois pedidos lerem "há vaga" antes de qualquer um gravar) e em vez de uma trava na aplicação (que não vale com mais de um processo). O preço devolvido pela reserva é gravado no ingresso, e é por isso que a receita usa o preço vigente em cada compra (R03). Toda transição que libera vaga devolve na mesma transação: a recusa do gateway e a propagação do cancelamento. Uma regra na tabela (`vagas_ocupadas` entre 0 e a lotação) é a segunda defesa.

A prova: o teste de 30 compras simultâneas pela API está nos gates e reprova quando a garantia é retirada. Com "contar e inserir", saem respostas `500` no lugar de `409`; sem também a regra da tabela, o evento de 5 lugares vende 12 ingressos. Na `main`, a rajada do fluxo do avaliador deu exatamente 5 `202` e 25 `409` em 11 rodadas seguidas, cada uma num evento novo.

### Como a resposta assíncrona do gateway foi implementada

O gateway simulado decide na hora da compra, pelo final do cartão (aprova ou recusa, e em quanto tempo responde, dentro da faixa do enunciado), e a decisão fica gravada no próprio ingresso, na transação da compra. A resposta HTTP sai logo, com o ingresso `pending`. Um laço dentro do processo da aplicação, a cada 250 ms, aplica as respostas vencidas: trava o evento antes do ingresso (a mesma ordem da compra, do check-in e da propagação, para evitar impasse), pula evento cancelado e só muda ingresso que ainda está `pending`; a recusa devolve a vaga na mesma transação.

Escolhemos gravar o trabalho pendente no banco, em vez de um temporizador em memória, porque um reinício da aplicação não pode perder respostas: na volta, o laço só retoma o que está vencido. A resposta tardia de um evento já cancelado não muda nada por duas proteções independentes: o laço do gateway pula evento cancelado, e a propagação do cancelamento já tirou o ingresso de `pending`. Nos testes, o atraso é configurável (os testes rodam com um décimo do tempo); o modo padrão usa os tempos do enunciado.

### Como a avaliação foi isolada do implementador

Cada feature foi avaliada pelo subagente `avaliador` ([`.claude/agents/avaliador.md`](.claude/agents/avaliador.md)), disparado numa sessão nova do Claude Code (`claude -p`), com contexto vazio. Ele recebe só o caminho do contrato, a pasta do relatório e o commit a avaliar: não recebe a conversa de quem implementou, a descrição do PR nem anotações. Trabalha numa cópia do commit avaliado, roda cada item do contrato de verdade e copia a saída como evidência; ler o código não vale como evidência. Tem as ferramentas de ler, rodar comandos e escrever, mas não a de editar, para não conseguir consertar o que avalia, e escreve um único arquivo novo, sem commit.

Quem coordena commita o relatório sozinho, junto com o estado, e o relatório não se altera depois: uma nova avaliação é um arquivo novo. Escolhemos um subagente dedicado, com instruções versionadas, porque atende ao pé da letra "um subagente novo, de contexto vazio" e deixa o protocolo à vista de quem avalia a entrega. O protocolo foi ensaiado antes da primeira feature com um item que deveria reprovar ([`docs/avaliacao/ensaio/`](docs/avaliacao/ensaio/)).
