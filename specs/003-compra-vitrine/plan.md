# Plano de implementação: Compra na vitrine

**Branch**: `003-compra-vitrine` | **Data**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Entrada**: especificação da feature em `/specs/003-compra-vitrine/spec.md`

## Resumo (Summary)

A F03 cria o ingresso e o núcleo de compra que a API de parceiros vai reutilizar. A compra ocupa a vaga com um único `UPDATE` condicional no contador `eventos.vagas_ocupadas` e cria o ingresso `pending` na mesma transação, com o preço vigente devolvido por esse `UPDATE`. A resposta do gateway simulado é decidida na compra, gravada no ingresso com a hora em que deve valer e aplicada por um laço no processo, que trava o evento antes do ingresso e descarta a resposta de evento cancelado. A vitrine ganha as vagas disponíveis, a área de compra e "Meus ingressos"; a edição do evento passa a recusar lotação menor que as vagas ocupadas. Sem dependência nova. As escolhas e o porquê estão em [research.md](research.md).

## Contexto técnico (Technical Context)

**Linguagem/Versão**: TypeScript 7.0.2 sobre Node.js 26.14.0, sem build.

**Dependências principais**: as da F01 (Fastify 5.12.8, Eta 4.6.1 com `@fastify/view`, `@fastify/formbody`, `@fastify/cookie`, `pg` 8.23.1) e `node:crypto` (`randomInt`) para o código do ingresso. Nenhuma nova.

**Armazenamento**: PostgreSQL 18.7; migração nova `003_ingressos.sql`: coluna `eventos.vagas_ocupadas` e tabela `ingressos` ([data-model.md](data-model.md)). O preço do evento (`Evento.preco`) e o preço pago (`ingressos.preco_pago`) estão **em centavos**.

**Testes**: Vitest 5.1.2: unidade (gateway simulado, cartão, código, rótulos), integração contra o Postgres real (compra, concorrência, laço, reinício) e ponta a ponta por HTTP (uma suíte por história e os quatro critérios cross-feature consumidos).

**Plataforma**: a da F01 (containers da aplicação e do banco, Docker Compose v2).

**Tipo de projeto**: serviço web único, páginas renderizadas no servidor, com um laço de fundo no mesmo processo.

**Metas de desempenho**: do brief: confirmado em até 5 s com `0001` (F03-AC2); pendente por 30 s e decidido em até 40 s com `0003` e `0004` (F03-AC8); compra respondida sem esperar o gateway (SC-001: menos de 2 s com `0003`). O laço passa a cada 250 ms.

**Restrições**: R07 sob compras simultâneas e com mais de um processo (princípio II); resposta do gateway durável e aplicada só a ingresso `pending` de evento não cancelado (princípio III); ordem de travas evento → ingresso.

**Escala/Escopo**: rotas `GET /`, `GET /eventos/:id`, `POST /eventos/:id/comprar`, `GET /meus-ingressos` e a edição do evento ([contracts/paginas.md](contracts/paginas.md)).

## Verificação da constitution (Constitution Check)

| Princípio | Como este plano o atende | Situação |
|---|---|---|
| I. O brief é a fonte | Mensagens literais do PRD ("O número do cartão precisa ter 16 dígitos", `Ingressos esgotados`, "Entrar para comprar", "A lotação não pode ser menor que as vagas ocupadas (N)"); status com os valores da API; spec e contrato citam F03-AC1 a AC9, X-F01-F03-1, X-F02-F03-1 a 3 e R03, R05 a R09, R11. O que o brief deixa aberto (organizador na vitrine, código, faixas de sorteio) está decidido com o porquê na spec e no research. | Passa |
| II. Lotação garantida pelo banco | `update eventos set vagas_ocupadas = vagas_ocupadas + 1 where … and vagas_ocupadas < lotacao` na mesma transação do `insert` do ingresso; nenhuma contagem antes de inserir, nenhuma trava em memória; `check` no banco como segunda barreira; a recusa do gateway devolve a vaga na mesma transação que muda o status. | Passa |
| III. Trabalho depois da resposta é durável | A decisão e a hora da resposta ficam no ingresso; o laço no processo as aplica a partir do banco, inclusive depois de um reinício; só muda ingresso `pending` de evento não cancelado. | Passa |
| IV. Testes contra o real | Integração e ponta a ponta contra o Postgres real em container; teste de concorrência com 30 compras simultâneas, lotação 5, repetido em eventos novos, pelo núcleo de compra (o mesmo teste pela API é da F04); ponta a ponta da vitrine com login, compra pelo formulário e "Meus ingressos" recarregado; atraso do gateway encurtado só nos testes, por opção de `criarApp`. | Passa |
| V. Simples e no escopo | Um processo serve páginas e laço; sem fila nem serviço novo; sem dependência nova; sem tabela de tarefas (a resposta mora no ingresso). | Passa |
| Stack e restrições | Sem mudança de versão. | Passa |
| Fluxo de trabalho | Spec, plano e contrato entram na `main` por PR antes da implementação; avaliação por agente separado; o modo padrão usa o gateway simulado sem chave (fator de atraso 1, sem variável para mudá-lo). | Passa |

Conferida de novo depois do desenho da Fase 1: sem violação, a tabela de complexidade fica vazia.

## Consome e Provê (Consumes / Provides)

| Item (da spec) | Direção | Feature | Onde no código / interface |
|---|---|---|---|
| Conta de participante e sessão | consome | F01 | `request.conta` (`src/sessao/sessao.ts`), com `papel` e `email`; `CONTAS_SEED` e cadastro nos testes |
| Evento (id, nome, lotação, preço vigente em centavos, status) | consome | F02 | tabela `eventos`; `buscarPorId`, `listarAVenda` em `src/eventos/repositorio.ts` (ganham `vagasOcupadas`) |
| Vitrine e página do evento | consome | F02 | `GET /` e `GET /eventos/:id` (`src/eventos/rotas-vitrine.ts`, `views/inicio.eta`, `views/evento.eta`) |
| Edição com validação de lotação | consome | F02 | `editar` em `src/eventos/repositorio.ts` e `POST /organizador/eventos/:id/editar` |
| Núcleo de compra | provê | F04 | `comprar(pool, pedido, opcoes)` em `src/ingressos/compra.ts`, com `canal: "vitrine" \| "api"` e o resultado `{ ok: true, ingresso } \| { ok: false, motivo: "cartao_invalido" \| "esgotado" \| "indisponivel" \| "inexistente" }` |
| Ingressos (id, código, evento, status, `checkedIn`, preço pago, canal, e-mail) | provê | F04, F05, F06, F07 | tabela `ingressos`; leituras em `src/ingressos/repositorio.ts` |
| Vagas ocupadas e disponíveis | provê | F04, F07 | `eventos.vagas_ocupadas`; `vagasDisponiveis(evento)` em `src/ingressos/vagas.ts` |
| Transição que só altera ingresso pendente de evento não cancelado | provê | F06 | laço em `src/ingressos/laco-gateway.ts` (trava evento → ingresso; pula evento cancelado); a F06 segue a mesma ordem de travas |

## Critérios cross-feature (Cross-Feature Criteria)

Os quatro em que a F03 consome são cobrados no contrato e nos testes desta feature. Os seis em que ela provê são cobrados nos contratos de F04 a F07; aqui os testes cobrem o que eles precisam da F03.

| ID | Teste (arquivo) | O que o teste monta e observa |
|---|---|---|
| X-F01-F03-1 | `tests/ponta-a-ponta/compra-vitrine.test.ts` | conta criada em `/criar-conta` compra e vê o ingresso em "Meus ingressos"; deslogado vê "Entrar para comprar" e o `POST` direto vai para `/entrar` sem ingresso |
| X-F02-F03-1 | `tests/ponta-a-ponta/compra-a-venda.test.ts` | compra num publicado; `POST` direto num rascunho → `404` sem ingresso; preço mudado de 100,00 para 150,00 → `preco_pago` 15000, o ingresso anterior continua 10000 |
| X-F02-F03-2 | `tests/ponta-a-ponta/compra-lotacao.test.ts` | 2 compras `0003` num evento de lotação 3; editar para 1 → `422` com "(2)" e lotação 3 no banco; editar para 5 → vitrine com "Vagas disponíveis: 3" |
| X-F02-F03-3 | `tests/ponta-a-ponta/compra-a-venda.test.ts` | cancelar pela gestão; `GET /eventos/:id` sem "Comprar" e sem "Entrar para comprar"; `POST` direto → `409` sem ingresso |
| X-F03-F04-1 a 3 | `tests/integracao/compra.test.ts`, `tests/integracao/laco-gateway.test.ts` | `comprar` com `canal: "api"` ocupa a mesma vaga; 30 compras simultâneas dão 5 ingressos; recusa devolve a vaga |
| X-F03-F05-1 | `tests/integracao/compra.test.ts` | ingresso criado com `codigo` único e `checked_in` falso |
| X-F03-F06-1 | `tests/integracao/laco-gateway.test.ts` | evento cancelado com ingresso `pending` vencido: o laço não muda o ingresso nem as vagas |
| X-F03-F07-1 | `tests/integracao/compra.test.ts` | invariante `vagas_ocupadas` = pendentes + confirmados e `preco_pago` gravado |

## Estrutura do projeto (Project Structure)

### Documentação (desta feature)

```text
specs/003-compra-vitrine/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/paginas.md
├── checklists/requirements.md
├── contrato.md          # contrato de avaliação (pré-requisitos, itens, mapeamento)
└── tasks.md             # /speckit-tasks
```

### Código-fonte (raiz do repositório)

```text
db/migracoes/
└── 003_ingressos.sql           # eventos.vagas_ocupadas + check; tabela ingressos, checks e índices
src/
├── ingressos/
│   ├── cartao.ts               # validar o número do cartão (16 dígitos)
│   ├── codigo.ts               # sortear o código de 8 caracteres
│   ├── gateway-simulado.ts     # decidir(cartao, agora, { sortear, fatorAtraso }) → { aprova, respondeEm }
│   ├── compra.ts               # comprar(): UPDATE condicional + INSERT na mesma transação
│   ├── laco-gateway.ts         # iniciarLacoDoGateway(pool, { intervaloMs }) → parar()
│   ├── vagas.ts                # vagasDisponiveis(evento)
│   ├── status.ts               # valores da API → rótulos da interface
│   ├── repositorio.ts          # ingressos da conta
│   └── rotas.ts                # POST /eventos/:id/comprar, GET /meus-ingressos
├── eventos/
│   ├── repositorio.ts          # (muda) Evento ganha vagasOcupadas; editar com "vagas_ocupadas <= lotação"
│   ├── rotas-vitrine.ts        # (muda) vagas e área de compra
│   └── rotas-organizador.ts    # (muda) mensagem de lotação abaixo das vagas ocupadas
├── app.ts                      # (muda) registra as rotas de ingressos; opção fatorAtraso
└── servidor.ts                 # (muda) inicia o laço depois de migrar e da seed; para no SIGTERM
views/
├── layout.eta                  # (muda) link "Meus ingressos" para o participante
├── inicio.eta                  # (muda) "Vagas disponíveis: N" no cartão
├── evento.eta                  # (muda) vagas e área de compra
└── meus-ingressos.eta          # nova
tests/
├── unidade/{gateway-simulado,cartao,codigo,status-ingresso}.test.ts
├── integracao/
│   ├── compra.test.ts          # comprar por resultado, concorrência, invariante, preço pago
│   └── laco-gateway.test.ts    # aprova, recusa e devolve vaga, evento cancelado, dois laços, reinício
└── ponta-a-ponta/
    ├── apoio-compra.ts         # comprar e ler "Meus ingressos" por HTTP; esperar status
    ├── compra-vitrine.test.ts  # História 1 e X-F01-F03-1
    ├── compra-vagas.test.ts    # História 2
    ├── compra-gateway.test.ts  # História 3 (fator 0,1 e um teste com fator 1 para F03-AC2)
    ├── compra-a-venda.test.ts  # História 4, X-F02-F03-1 e 3
    ├── compra-cartao.test.ts   # História 5
    └── compra-lotacao.test.ts  # História 6 e X-F02-F03-2
```

`tests/ponta-a-ponta/apoio-http.ts` passa a aceitar `{ fatorAtraso }` em `subirApp` (padrão 0,1) e a iniciar e parar o laço junto com a aplicação. O `AGENTS.md` ganha, no mapa, a linha do módulo `src/ingressos/` e a nota de que o laço do gateway roda no processo da aplicação.

**Decisão de estrutura**: módulo de domínio `ingressos`, irmão de `eventos`. A página do evento continua da F02 (`rotas-vitrine.ts`), que passa a ler as vagas e a montar a área de compra; o `POST` de compra e "Meus ingressos" ficam no módulo `ingressos`, dono do ingresso.

## Fronteiras com as próximas features

| Ponto | Dono | Como as outras usam |
|---|---|---|
| `comprar()` e seus motivos de recusa | F03 | a F04 chama com `canal: "api"` e `email` do `buyerEmail`, e traduz: ok → `202`; `esgotado` → `409` `sold_out`; `inexistente` e `indisponivel` → `404` `event_not_available`; `cartao_invalido` → o erro de validação da F04 |
| `eventos.vagas_ocupadas` e `vagasDisponiveis` | F03 | F04 (`availableSeats`) e F07 leem; F06 ajusta, se precisar, na mesma transação que muda o status |
| Status do ingresso | F03 cria `pending`; o laço faz `confirmed`/`declined` | F06 faz `cancelled`/`refunded`; F05 lê; F07 conta |
| `checked_in` | F03 cria `false` | F05 é quem muda |
| Ordem de travas evento → ingresso | F03 | a F06 trava o evento antes dos ingressos |
| "Meus ingressos" | F03 | a F06 só muda status; os rótulos cancelado e estornado já existem |

## Controle de complexidade (Complexity Tracking)

Sem violações.
