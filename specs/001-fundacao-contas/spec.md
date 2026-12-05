# Especificação da feature: Fundação e contas

**Feature no PRD**: F01 — Fundação e contas, como em `docs/PRD.md`

**Branch**: `001-fundacao-contas`

**Criada em**: 2026-12-04

**Situação**: Rascunho

**Entrada**: descrição: "F01 Fundação e contas: as Seções 5, 6 e 9 da F01 no `docs/PRD.md` (harness de subir, derrubar e gates, seed, `AGENTS.md`, cadastro, login e papéis) e os critérios cross-feature X-F01-F02-1, X-F01-F03-1 e X-F01-F04-1"

## Esclarecimentos (Clarifications)

### Sessão 2026-12-04

- P: Em qual contrato os critérios X-F01-… são cobrados, se a F02, a F03 e a F04 ainda não existem quando a F01 é avaliada? → R: No contrato da feature consumidora (F02, F03, F04), que os executa de ponta a ponta. A F01 os declara como "provê" e entrega o que eles precisam: as contas e a chave da seed no README e a barreira da área de organizador.
- P: Para onde vão o participante e o organizador depois do login, se a vitrine e "Meus eventos" são da F02? → R: A F01 provê as páginas base (cabeçalho, página inicial, que é a vitrine ainda sem eventos, e página inicial da área de organizador, protegida pelo papel), e a F02 as preenche. O PRD passou a citá-las no Provê da F01 e no Consome da F02.

### Sessão 2026-12-05 (emenda: desenvolvimento em paralelo)

- P: Como várias cópias do produto rodam ao mesmo tempo na mesma máquina, uma por worktree, sem disputar banco nem porta? → R: Uma única instância de PostgreSQL, sempre; o que muda entre cópias é o nome do banco dentro dela. O clone principal, sem configuração, usa o banco `catraca` e a porta 3000. Uma worktree tem um `.env` com o nome do banco e uma faixa de portas para cada servidor (hoje só a aplicação, ex.: `3001-3010`); a subida usa a primeira porta livre da faixa, em ordem, e informa o endereço. Os gates criam um banco descartável com um sufixo aleatório e o apagam no fim. Motivo: economizar recursos com várias worktrees no ar, como no curso.
- P: Quem encerra a instância de PostgreSQL, se ela serve mais de uma cópia? → R: O comando de derrubar encerra a aplicação daquela cópia e também a instância, se nenhuma outra aplicação estiver ligada a ela; os gates só encerram a instância se foram eles que a subiram e ninguém mais a usa. Num clone único (o caso de quem avalia), derrubar continua encerrando tudo o que a subida iniciou.

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - Subir, derrubar e rodar os gates com um comando cada (Prioridade: P1)

Quem mantém o projeto (ou quem avalia) clona o repositório numa pasta vazia, roda um único comando e o produto fica acessível com as contas da seed. Outro comando derruba tudo o que a subida iniciou, e um terceiro roda as checagens do projeto, testes automatizados incluídos. Subir de novo depois de derrubar funciona, e a seed não falha nem duplica contas.

**Por que esta prioridade**: sem ela nenhuma outra feature pode ser implementada, avaliada ou corrigida por um agente sem ajuda humana; é também o primeiro passo de quem avalia a entrega.

**Teste independente**: numa pasta vazia, clonar, rodar o comando de subida e abrir o endereço do produto; entrar com o organizador A da seed; rodar o comando de derrubar e conferir que nenhuma porta do produto responde e nenhum container do projeto está rodando; subir de novo e entrar outra vez; rodar o comando de gates.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um clone limpo numa máquina com só Docker, Git e Node.js LTS, **quando** o comando de subida termina, **então** o endereço do produto responde imediatamente e as contas da seed já entram, sem nenhum outro passo (F01-AC1)
2. **Dado** o produto no ar, **quando** o comando de derrubar termina, **então** nenhuma porta do produto responde e nenhum container do projeto aparece em `docker ps` (F01-AC3)
3. **Dado** o produto derrubado depois de uma subida, **quando** o comando de subida roda de novo, **então** ele termina sem erro, inclusive na seed, e as credenciais da seed continuam entrando (F01-AC2)
4. **Dado** um clone na `main`, **quando** o comando de gates roda, **então** ele executa testes automatizados e termina com sucesso (F01-AC4)
5. **Dado** um ambiente sem nenhuma chave de pagamento configurada, **quando** o comando de subida roda, **então** o produto sobe e a configuração padrão aponta para o gateway simulado (F01-AC5)
6. **Dado** o produto no ar, **quando** se leem as credenciais do README, **então** existem dois organizadores, um participante e uma chave de parceiro, e as três contas entram com elas (F01-AC7)

---

### História 2 - Agente começa pelo `AGENTS.md` (Prioridade: P1)

Um agente de código abre uma sessão nova no repositório e, só lendo o `AGENTS.md` da raiz, sabe como subir, derrubar e rodar os gates, quais são as regras do projeto e onde estão o PRD, as specs, os contratos, os relatórios e o estado.

**Por que esta prioridade**: as features seguintes são implementadas e avaliadas por agentes em sessões separadas; sem a porta de entrada, cada sessão precisaria perguntar.

**Teste independente**: ler o `AGENTS.md` e executar os três comandos exatamente como ele os escreve; abrir o arquivo específico da ferramenta de agente e conferir que ele aponta para o `AGENTS.md`.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** o repositório na `main`, **quando** se lê o `AGENTS.md`, **então** ele traz os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos, e cada comando funciona como escrito (F01-AC6)
2. **Dado** o arquivo específico da ferramenta de agente (`CLAUDE.md`), **quando** é lido, **então** ele aponta para o `AGENTS.md` (F01-AC6)

---

### História 3 - Visitante cria conta de participante, sai e entra de novo (Prioridade: P1)

Um visitante clica em "Criar conta", informa nome, e-mail e senha e já entra logado, voltando para a vitrine. Depois sai e entra de novo com o mesmo e-mail e senha. Um e-mail já usado não cria uma segunda conta.

**Por que esta prioridade**: a compra na vitrine exige uma conta de participante criada pela interface (fluxo do avaliador, passo 5).

**Teste independente**: criar uma conta pelo formulário, conferir o nome no cabeçalho, sair, entrar com as mesmas credenciais; tentar criar outra conta com o mesmo e-mail.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um visitante, **quando** ele preenche nome, e-mail e senha válidos em "Criar conta", **então** a conta de participante é criada, ele entra logado e volta para a vitrine com o nome no cabeçalho (F01-AC8)
2. **Dado** um participante logado, **quando** ele clica em "Sair" e entra de novo com o mesmo e-mail e senha, **então** volta a ver o próprio nome no cabeçalho (F01-AC8)
3. **Dado** um e-mail já cadastrado, **quando** alguém tenta criar outra conta com ele, **então** aparece "Este e-mail já está em uso", a conta não é criada e os campos preenchidos continuam no formulário (F01-AC8)
4. **Dado** um e-mail ou senha errados, **quando** alguém tenta entrar, **então** aparece "E-mail ou senha incorretos", sem dizer qual dos dois errou

---

### História 4 - Só organizador entra na área de organizador (Prioridade: P1)

Um organizador da seed entra e vai direto para a área de organizador; o cabeçalho dele mostra o link para ela. Participante logado e visitante que abrem qualquer endereço da área de organizador são levados ao login ou veem acesso negado, sem nenhum dado.

**Por que esta prioridade**: R13 vale para toda a área de organizador que as features seguintes constroem; a barreira por papel nasce aqui.

**Teste independente**: entrar como organizador A e abrir a área de organizador; entrar como o participante da seed e abrir o mesmo endereço; sair e abrir de novo como visitante.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** o organizador A da seed, **quando** ele entra, **então** vai para a área de organizador e o cabeçalho mostra o link para ela (F01-AC9, R13)
2. **Dado** o participante da seed logado, **quando** ele abre um endereço da área de organizador, **então** vê acesso negado ou é levado ao login, sem nenhum dado da área (F01-AC9, R13)
3. **Dado** um visitante, **quando** ele abre um endereço da área de organizador, **então** é levado ao login (F01-AC9, R13)
4. **Dado** um organizador cuja sessão expirou, **quando** ele abre a área de organizador, **então** volta para o login

---

### História 5 - Desenvolvimento em paralelo por worktree (Prioridade: P2)

Quem desenvolve abre uma worktree por feature e roda, em cada uma, uma cópia do produto ao mesmo tempo que o clone principal, cada cópia com o próprio banco e a própria porta, todas sobre uma única instância de PostgreSQL. Os gates de duas cópias rodam ao mesmo tempo sem interferir. O clone principal, sem nenhuma configuração, continua igual: porta 3000 e o banco `catraca`.

**Por que esta prioridade**: a wave paralela é implementada em worktrees ao mesmo tempo (enunciado, requisito 4); sem isso, duas cópias disputam porta, containers e dados. Não muda nada para quem avalia, que usa só o clone principal.

**Teste independente**: com o clone principal no ar, criar uma worktree com o comando do projeto, ocupar a primeira porta da faixa, subir a worktree e conferir o endereço informado; criar uma conta numa cópia e não encontrá-la na outra; rodar os gates nas duas ao mesmo tempo; derrubar a worktree e depois o clone principal.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um clone sem `.env`, **quando** o comando de subida roda, **então** a aplicação usa a porta 3000 e o banco `catraca`, como na História 1
2. **Dado** uma worktree criada pelo comando do projeto, **quando** ela é criada, **então** já tem um `.env` com o nome do banco, o nome do projeto de containers e a faixa de portas da aplicação
3. **Dado** o clone principal no ar e a primeira porta da faixa ocupada, **quando** a subida roda na worktree, **então** a aplicação sobe na primeira porta livre da faixa, o comando informa o endereço, e as duas cópias respondem ao mesmo tempo, com uma única instância de PostgreSQL
4. **Dado** as duas cópias no ar, **quando** uma conta é criada numa delas, **então** ela existe só no banco daquela cópia
5. **Dado** as duas cópias, **quando** os gates rodam nas duas ao mesmo tempo, **então** os dois passam, cada um num banco descartável próprio, e nenhum desses bancos sobra depois
6. **Dado** as duas cópias no ar, **quando** a worktree é derrubada, **então** só a aplicação dela para; o clone principal e a instância de PostgreSQL continuam; derrubando depois o clone principal, nenhum container do projeto continua rodando
7. **Dado** uma faixa de portas toda ocupada, **quando** a subida roda na worktree, **então** ela falha com uma mensagem que cita a faixa

---

### Casos de borda (Edge Cases)

- Porta do produto já ocupada na subida: o comando de subida falha com uma mensagem que diz qual porta está em uso.
- Seed rodando de novo com as contas existentes: não duplica e termina sem erro.
- Comando de derrubar rodado com o produto já derrubado: termina sem erro.
- `.env` com nome de banco ou faixa de portas em formato inválido: a subida falha antes de criar qualquer coisa, citando a variável.
- Subida rodada de novo numa cópia que já está no ar: mantém a mesma porta e termina sem erro.
- Cadastro com campo vazio ou e-mail em formato inválido: erro ao lado do campo, sem perder o que já foi digitado; a conta não é criada.
- E-mail igual a um existente com letras maiúsculas diferentes: tratado como o mesmo e-mail ("Este e-mail já está em uso").
- Participante logado que abre "Criar conta" ou "Entrar": volta para a vitrine.

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| — | Nenhuma dependência: é a feature de fundação | — |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| Contas de organizador A e organizador B da seed, com papel de organizador, e-mail e senha documentados no README | F02 | F01-AC7, X-F01-F02-1 |
| Conta de participante da seed e contas de participante criadas pelo cadastro (nome, e-mail, papel) | F02, F03 | F01-AC8, X-F01-F03-1 |
| Chave de parceiro válida da seed, documentada no README | F04 | F01-AC7, X-F01-F04-1 |
| Barreira da área de organizador: só papel de organizador entra (R13) | F02 | F01-AC9, X-F01-F02-1 |
| Páginas base: cabeçalho, página inicial (a vitrine, ainda sem eventos) e página inicial da área de organizador, protegida pelo papel | F02 | F01-AC8, F01-AC9, X-F01-F02-1 |
| Comandos de subir, derrubar e gates; seed idempotente; `AGENTS.md` | todas | F01-AC1 a F01-AC7 |
| Desenvolvimento em paralelo por worktree: uma instância de PostgreSQL, banco e porta por cópia, gates simultâneos | todas (wave paralela) | — (História 5; enunciado, requisito 4) |

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: O projeto DEVE ter um comando de subida que, a partir de um clone limpo, sobe todos os serviços em containers, aplica a estrutura do banco e carrega a seed, e só devolve o terminal quando o produto já responde (F01-AC1)
- **FR-002**: O único pré-requisito na máquina DEVE ser Linux ou macOS com Docker, Git e Node.js LTS (F01-AC1)
- **FR-003**: O projeto DEVE ter um comando de derrubar que encerra tudo o que a subida iniciou: nenhuma porta do produto responde e nenhum container do projeto continua rodando (F01-AC3)
- **FR-004**: Subir de novo depois de derrubar DEVE funcionar sem erro, e as credenciais da seed DEVEM continuar entrando (F01-AC2)
- **FR-005**: O projeto DEVE ter um comando de gates que roda as checagens do projeto, testes automatizados incluídos, e termina com sucesso na `main` (F01-AC4)
- **FR-006**: A seed DEVE criar o organizador A, o organizador B, um participante e uma chave de parceiro; rodar de novo NÃO DEVE gerar erro nem duplicar contas ou chaves (F01-AC2, F01-AC7)
- **FR-007**: O README DEVE trazer o e-mail e a senha das três contas da seed e a chave de parceiro (F01-AC7)
- **FR-008**: O produto DEVE subir sem nenhuma chave de pagamento configurada, com a configuração padrão apontando para o gateway simulado (F01-AC5)
- **FR-009**: Um `AGENTS.md` na raiz DEVE trazer os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; o `CLAUDE.md` DEVE apontar para ele (F01-AC6)
- **FR-010**: Um visitante DEVE conseguir criar uma conta de participante com nome, e-mail (formato válido, único) e senha, todos obrigatórios; não existe cadastro de organizador (F01-AC8)
- **FR-011**: Um e-mail já cadastrado NÃO DEVE criar outra conta, e o formulário DEVE mostrar "Este e-mail já está em uso" (F01-AC8)
- **FR-012**: Erros de validação do cadastro DEVEM aparecer ao lado de cada campo, sem perder o que já foi digitado
- **FR-013**: Depois do cadastro, o participante DEVE entrar logado e voltar para a vitrine (F01-AC8)
- **FR-014**: Participantes e organizadores DEVEM conseguir entrar e sair com e-mail e senha; cada conta tem um papel, participante ou organizador (F01-AC8)
- **FR-015**: Credenciais erradas DEVEM mostrar "E-mail ou senha incorretos", sem dizer qual dos dois errou
- **FR-016**: Depois de entrar, o organizador DEVE ir para a área de organizador e o participante para a vitrine
- **FR-017**: O cabeçalho DEVE mostrar "Entrar" e "Criar conta" para visitantes; o nome da conta e "Sair" para quem está logado; e, para organizadores, também o link para a área de organizador
- **FR-018**: Todo endereço da área de organizador DEVE exigir uma conta com papel de organizador; visitante é levado ao login e participante vê acesso negado, sem nenhum dado da área (F01-AC9, R13)
- **FR-019**: Sessão expirada ao abrir a área de organizador DEVE levar ao login
- **FR-020**: O comando de subida DEVE falhar com uma mensagem que diz qual porta está em uso quando a porta do produto já estiver ocupada
- **FR-021**: A senha NÃO DEVE ser guardada de forma legível; só se confere se a senha digitada corresponde à guardada
- **FR-022**: O produto DEVE ter uma página inicial (a vitrine, ainda sem eventos até a F02) e uma página inicial da área de organizador, ambas com o cabeçalho, para onde o login leva cada papel (F01-AC8, F01-AC9)
- **FR-023**: Todas as cópias do produto numa máquina DEVEM usar uma única instância de PostgreSQL; cada cópia usa um banco próprio dentro dela, pelo nome
- **FR-024**: Sem configuração, a cópia DEVE usar a porta 3000 e o banco `catraca` (o modo de quem avalia); com um `.env`, DEVE usar o nome de banco, o nome do projeto de containers e a faixa de portas da aplicação definidos nele
- **FR-025**: Com uma faixa de portas, a subida DEVE usar a primeira porta livre da faixa, em ordem, e informar o endereço em que a aplicação ficou; se a cópia já está no ar, mantém a porta que já usa; se a faixa está toda ocupada, falha com uma mensagem que cita a faixa
- **FR-026**: A configuração de portas DEVE ser por servidor (hoje só a aplicação), para que um servidor a mais tenha a própria faixa sem mudar os outros
- **FR-027**: Os gates DEVEM rodar num banco descartável, com sufixo aleatório, criado na mesma instância e apagado no fim, de modo que duas execuções simultâneas não interfiram
- **FR-028**: O comando de derrubar DEVE encerrar a aplicação da cópia e, se nenhuma outra aplicação estiver ligada à instância de PostgreSQL, também a instância; os gates só a encerram se foram eles que a subiram e ninguém mais a usa
- **FR-029**: O projeto DEVE ter um comando que cria uma worktree já com o `.env` dela (nome do banco e do projeto de containers derivados da branch, faixa de portas padrão `3001-3010`)

### Entidades principais (Key Entities)

- **Conta**: quem entra no produto. Nome, e-mail (único, sem diferença entre maiúsculas e minúsculas), senha guardada de forma não legível e papel (participante ou organizador). Organizadores só vêm da seed.
- **Sessão**: o vínculo entre o navegador e uma conta depois do login; termina no "Sair" ou ao expirar.
- **Chave de parceiro**: o valor que autentica um parceiro na API de parceiros; a seed cria uma, documentada no README. A validação nas rotas da API é da F04.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

Os três critérios dependem de uma feature que consome o que a F01 provê e que ainda não existe quando a F01 é avaliada. Cada um é cobrado no contrato da feature consumidora, que o executa de ponta a ponta; o contrato da F01 cobra o que ela entrega para eles (contas e chave da seed documentadas, barreira da área de organizador).

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F01-F02-1 | Só uma conta de organizador da seed (F01) alcança a área de organizador e cria eventos (F02); o organizador A e o organizador B da seed veem cada um só os próprios eventos (F01 → F02) (R13) | provê | No contrato da F02: entrar como organizador A e criar um evento; entrar como B e não vê-lo; como participante e como visitante, não alcançar a área |
| X-F01-F03-1 | Uma conta de participante criada pela interface (F01) compra na vitrine e vê o ingresso em "Meus ingressos" (F03); visitante deslogado não consegue comprar (F01 → F03) (R06, R09) | provê | No contrato da F03: criar conta pela interface, comprar na vitrine e ver o ingresso em "Meus ingressos"; deslogado, a compra é negada |
| X-F01-F04-1 | A chave de parceiro da seed, documentada no README (F01), é aceita pelas três rotas da API (F04); outra chave recebe `401` (F01 → F04) (API de parceiros) | provê | No contrato da F04: `curl` nas três rotas com a chave do README e com outra chave |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: Num clone limpo, depois de um único comando, o endereço do produto responde na primeira tentativa, sem nenhum passo manual.
- **SC-002**: Depois do comando de derrubar, zero containers do projeto rodando e zero portas do produto respondendo.
- **SC-003**: Três ciclos seguidos de subir e derrubar terminam sem erro, e a seed continua com exatamente dois organizadores, um participante e uma chave de parceiro.
- **SC-004**: O comando de gates termina com sucesso e informa quantos testes automatizados rodaram (pelo menos um por história desta feature).
- **SC-005**: Um visitante cria a conta e volta para a vitrine logado em um único envio do formulário.
- **SC-006**: Nenhum endereço da área de organizador mostra dado algum a visitante ou participante.
- **SC-007**: Com o clone principal e uma worktree no ar ao mesmo tempo, as duas respondem, há exatamente uma instância de PostgreSQL, e os gates das duas, rodados ao mesmo tempo, terminam com sucesso sem deixar banco descartável para trás.

## Premissas (Assumptions)

- A F02 preenche as páginas base: a página inicial vira a vitrine com os eventos à venda, e a página inicial da área de organizador vira "Meus eventos".
- O gateway simulado em si (a tabela de finais de cartão) é da F03; a F01 só garante que o modo padrão não exige chave de pagamento.
- A validação da chave de parceiro nas rotas da API é da F04; a F01 cria e documenta a chave.
- A sessão expira depois de um período sem uso definido no plano; recuperação de senha, troca de e-mail e exclusão de conta estão fora de escopo (o brief não os pede).
- Os valores das credenciais da seed, as portas e os nomes dos comandos são decididos no plano e escritos no README e no `AGENTS.md`.
