# Especificação da feature: Compra na vitrine

**Feature no PRD**: F03 — Compra na vitrine, como em `docs/PRD.md`

**Branch**: `003-compra-vitrine`

**Criada em**: 2026-12-05

**Situação**: Rascunho

**Entrada**: descrição: "F03 Compra na vitrine: as Seções 5, 6 e 9 da F03 no `docs/PRD.md` (compra de um ingresso na página do evento com o número do cartão, resposta imediata como pendente, gateway simulado pelo final do cartão, vagas ocupadas e disponíveis, `Ingressos esgotados`, garantia de lotação sob concorrência, "Meus ingressos" com evento, status e código, e a regra de que a lotação não fica menor que as vagas ocupadas) e os critérios cross-feature em que a F03 é a consumidora (X-F01-F03-1, X-F02-F03-1 a 3)"

## Esclarecimentos (Clarifications)

### Sessão 2026-12-05

- P: O que um organizador logado vê na página de um evento na vitrine? → R: Os dados e as vagas disponíveis, com o aviso "Só participantes compram ingressos" e sem formulário; um envio direto de compra por organizador responde "Acesso negado" (403) sem criar ingresso.

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - Participante compra e acompanha o ingresso em "Meus ingressos" (Prioridade: P1)

O participante logado abre a página de um evento à venda, digita o número do cartão e clica em "Comprar". A compra responde na hora, sem esperar o pagamento, e o leva para "Meus ingressos", onde o ingresso novo aparece como pendente, com o evento e o código. Recarregando a página alguns segundos depois, ele vê o status que o gateway decidiu. O visitante deslogado vê "Entrar para comprar" no lugar da compra.

**Por que esta prioridade**: é a razão de existir do produto e o núcleo que a API de parceiros, o check-in, o estorno e o painel reutilizam.

**Teste independente**: entrar como o participante da seed, comprar um ingresso de um evento publicado com o cartão `4000000000000001`, ver o ingresso pendente em "Meus ingressos" e, recarregando, vê-lo confirmado em até 5 segundos.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** o participante logado na página de um evento publicado com vaga, **quando** ele compra com o cartão `4000000000000001`, **então** a resposta chega sem esperar o gateway e "Meus ingressos" mostra o ingresso como pendente, com o evento, o status e o código (F03-AC1, R06, R09)
2. **Dado** esse ingresso pendente, **quando** o participante recarrega "Meus ingressos", **então** o mesmo ingresso aparece como confirmado em até 5 segundos (F03-AC2, R08, R09)
3. **Dado** o produto subido no modo padrão, sem nenhuma chave de pagamento configurada, **quando** o participante compra com o cartão `4000000000000001`, **então** o ingresso fica confirmado (F03-AC9)
4. **Dado** o participante logado, **quando** ele faz 10 compras seguidas em dois eventos diferentes, **então** os 10 códigos exibidos em "Meus ingressos" são diferentes entre si (F03-AC7, R09)
5. **Dado** uma conta de participante criada pela interface, **quando** ela compra na vitrine, **então** vê o ingresso em "Meus ingressos"; **dado** um visitante deslogado, **quando** ele abre a página do evento, **então** vê "Entrar para comprar", e uma tentativa direta de compra não cria ingresso (X-F01-F03-1, R06, R09)
6. **Dado** um organizador logado, **quando** ele abre a página de um evento à venda, **então** vê os dados, as vagas disponíveis e o aviso "Só participantes compram ingressos", sem formulário; **quando** envia uma compra direto, **então** recebe "Acesso negado" e nenhum ingresso é criado (R06)

---

### História 2 - A vaga é ocupada pela compra pendente e a lotação nunca estoura (Prioridade: P1)

Cada compra ocupa uma vaga desde o primeiro instante, ainda pendente. A vitrine e a página do evento mostram as vagas disponíveis; quando elas acabam, a página exibe `Ingressos esgotados` no lugar da compra. Se a última vaga acabar entre abrir a página e comprar, inclusive por compras simultâneas, a tentativa responde `Ingressos esgotados` e nenhum ingresso é criado.

**Por que esta prioridade**: vender além da lotação é o problema que o produto existe para resolver (R07), e as features seguintes contam as vagas por esta regra.

**Teste independente**: num evento de lotação 1, comprar com o cartão final `0003` (fica pendente por mais de 30 segundos) e ver `Ingressos esgotados` na página do evento; tentar outra compra e conferir que nenhum ingresso foi criado.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento de lotação 1 com uma compra pendente de final `0003`, **quando** alguém abre a página do evento, **então** ela exibe `Ingressos esgotados` (F03-AC3, R05, R06, R07)
2. **Dado** um evento sem vaga disponível, **quando** a página é aberta, **então** `Ingressos esgotados` aparece no lugar da compra; **quando** uma compra é tentada mesmo assim, **então** a resposta é `Ingressos esgotados` e nenhum ingresso é criado (F03-AC5, R07)
3. **Dado** um evento com poucas vagas, **quando** várias compras chegam ao mesmo tempo, **então** as vagas ocupadas nunca passam da lotação e as compras que sobram respondem `Ingressos esgotados` sem criar ingresso (R07)
4. **Dado** um evento publicado, **quando** a vitrine e a página do evento são abertas, **então** mostram as vagas disponíveis (lotação menos pendentes e confirmados) (R05)

---

### História 3 - O gateway decide e a recusa devolve a vaga (Prioridade: P1)

O gateway simulado responde conforme o final do cartão, rápido (2 a 5 segundos) ou lento (30 a 40 segundos). Aprovado, o ingresso fica confirmado; recusado, fica recusado e a vaga volta a ficar disponível. A resposta do gateway só muda um ingresso que ainda está pendente e cujo evento não foi cancelado.

**Por que esta prioridade**: sem a resposta do gateway os ingressos ficam pendentes para sempre e as vagas recusadas nunca voltam.

**Teste independente**: comprar com o cartão final `0002` num evento de lotação 1 e ver, em até 5 segundos, o ingresso recusado e a vaga de volta na vitrine.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** uma compra com o cartão final `0002`, **quando** o gateway responde, **então** o ingresso fica recusado e a vaga volta a ficar disponível (F03-AC4, R05, R08)
2. **Dado** uma compra com o cartão final `0003`, **então** o ingresso continua pendente por pelo menos 30 segundos e fica confirmado em até 40 segundos; com o final `0004`, fica recusado no mesmo intervalo (F03-AC8, R08)
3. **Dado** uma compra com um final fora de `0001` a `0004`, **quando** o gateway responde, **então** o ingresso fica recusado em até 5 segundos (R08)
4. **Dado** um ingresso pendente cujo evento foi cancelado antes de o gateway responder, **quando** a resposta chega, **então** ela é descartada e o ingresso não passa a confirmado nem a recusado (R11)
5. **Dado** compras pendentes quando a aplicação reinicia, **quando** ela volta, **então** as respostas do gateway continuam chegando e nenhum ingresso fica pendente para sempre (R06, R08)

---

### História 4 - Só evento à venda aceita compra, pelo preço vigente (Prioridade: P1)

A compra só é aceita em evento publicado e não cancelado. Rascunho, evento cancelado e evento inexistente recusam a compra sem criar ingresso, inclusive por envio direto. Cada ingresso guarda o preço vigente no momento da compra.

**Por que esta prioridade**: R02 e R11 dizem o que está à venda, e R03 decide quanto cada ingresso custou, o que a receita do painel usa depois.

**Teste independente**: tentar comprar por envio direto num rascunho e num evento cancelado e conferir que nenhum ingresso foi criado; mudar o preço de um evento publicado, comprar e conferir que o ingresso guardou o preço novo.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento publicado, **quando** o participante compra, **então** a compra é aceita; **dado** um rascunho, **quando** uma compra é enviada direto, **então** ela é recusada e nenhum ingresso é criado (X-F02-F03-1, R02)
2. **Dado** um evento publicado cujo preço mudou de R$ 100,00 para R$ 150,00, **quando** o participante compra, **então** o ingresso guarda R$ 150,00, e um ingresso comprado antes da mudança continua com R$ 100,00 (X-F02-F03-1, R03)
3. **Dado** um evento cancelado, **quando** a página dele na vitrine é aberta pelo endereço direto, **então** não oferece compra; **quando** uma compra é enviada direto, **então** é recusada sem criar ingresso (X-F02-F03-3, R02, R11)
4. **Dado** um evento inexistente, **quando** uma compra é enviada para ele, **então** a resposta é "não encontrado" e nenhum ingresso é criado

---

### História 5 - Cartão inválido é rejeitado antes de criar o ingresso (Prioridade: P2)

O número do cartão tem 16 dígitos. Com menos ou mais, a página mostra "O número do cartão precisa ter 16 dígitos", nenhum ingresso é criado e as vagas disponíveis não mudam.

**Por que esta prioridade**: evita ingresso e vaga ocupada por erro de digitação, mas não bloqueia o fluxo principal.

**Teste independente**: comprar com 15 e com 17 dígitos e conferir a mensagem, a ausência de ingresso e as vagas disponíveis iguais às de antes.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** o participante na página do evento, **quando** ele compra com um cartão de 15 ou 17 dígitos, **então** aparece "O número do cartão precisa ter 16 dígitos", nenhum ingresso é criado e as vagas disponíveis não mudam (F03-AC6)
2. **Dado** o mesmo formulário, **quando** o número tem letras ou fica vazio, **então** a mesma mensagem aparece e nada é criado

---

### História 6 - A lotação não fica menor que as vagas ocupadas (Prioridade: P2)

Na edição do evento, o organizador pode aumentar a lotação, e as vagas novas aparecem na vitrine. Reduzir para menos que as vagas ocupadas é rejeitado com "A lotação não pode ser menor que as vagas ocupadas (N)", e a lotação anterior é mantida.

**Por que esta prioridade**: completa a regra R03 que a gestão de eventos deixou para quem conta as vagas; sem ela, a edição poderia estourar a lotação por outro caminho.

**Teste independente**: num evento de lotação 3 com 2 ingressos pendentes, editar a lotação para 1 e ver a mensagem com N = 2; editar para 5 e ver 3 vagas disponíveis na vitrine.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento com 2 vagas ocupadas, **quando** o organizador edita a lotação para 1, **então** aparece "A lotação não pode ser menor que as vagas ocupadas (2)" e a lotação anterior é mantida (X-F02-F03-2, R03, R05)
2. **Dado** o mesmo evento, **quando** o organizador aumenta a lotação, **então** a edição é aceita e as vagas disponíveis na vitrine aumentam na mesma medida (X-F02-F03-2, R03, R05)
3. **Dado** um evento com 2 vagas ocupadas, **quando** o organizador edita a lotação para exatamente 2, **então** a edição é aceita e a página do evento exibe `Ingressos esgotados` (R03, R05, R07)

---

### Casos de borda (Edge Cases)

- Duas compras chegam ao mesmo tempo para a última vaga: uma cria o ingresso e a outra responde `Ingressos esgotados`, sem ingresso.
- O organizador reduz a lotação ao mesmo tempo em que uma compra ocupa uma vaga: as vagas ocupadas continuam sem passar da lotação.
- O gateway responde depois que o evento foi cancelado: a resposta é descartada (R11); a transição do ingresso para estornado ou cancelado é da F06.
- A aplicação reinicia com respostas do gateway ainda por vir: elas são processadas quando a aplicação volta, na hora marcada ou logo depois, se a hora já passou.
- O número do cartão vem com espaços (`4000 0000 0000 0001`): é tratado como inválido, porque o brief pede 16 dígitos; a mensagem diz o que corrigir.
- A sessão expira entre abrir a página e comprar: o envio leva para "Entrar" e nenhum ingresso é criado.
- Um organizador abre a página de um evento na vitrine, inclusive de um evento dele: vê os dados, as vagas disponíveis e o aviso "Só participantes compram ingressos"; um envio direto de compra responde "Acesso negado" sem criar ingresso.
- O participante abre "Meus ingressos" sem ter comprado nada: a página diz que ele ainda não tem ingressos.

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| F01 | Conta de participante (nome, e-mail), da seed ou criada pelo cadastro, e a sessão que a identifica | X-F01-F03-1 |
| F02 | Evento: id, nome, lotação, preço vigente (em centavos), status do evento | X-F02-F03-1, X-F02-F03-3 |
| F02 | Vitrine com a página de cada evento à venda | X-F02-F03-1, X-F02-F03-3 |
| F02 | Edição de evento com a validação de lotação | X-F02-F03-2 |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| Núcleo de compra: validação do cartão, reserva de vaga com garantia de lotação sob concorrência, criação do ingresso pendente com código único, envio ao gateway e transição para `confirmed` ou `declined` | F04 | F03-AC1, F03-AC3, F03-AC4, F03-AC5, F03-AC6, F03-AC8, X-F03-F04-1, X-F03-F04-2, X-F03-F04-3 |
| Ingressos: id, código, evento, status, `checkedIn`, preço pago, canal de venda e e-mail do comprador | F04, F05, F06, F07 | F03-AC1, F03-AC7, X-F03-F05-1, X-F03-F06-1, X-F03-F07-1 |
| Vagas ocupadas e vagas disponíveis por evento, conforme R05 | F04, F07 | F03-AC3, F03-AC4, X-F03-F04-1, X-F03-F07-1 |
| Transição de status do ingresso que só altera ingresso ainda pendente de evento não cancelado | F06 | X-F03-F06-1 |

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: A página do evento na vitrine DEVE mostrar, para o participante logado e com vaga disponível, o campo do número do cartão e o botão "Comprar"; para o visitante, "Entrar para comprar" no lugar da compra; para o organizador, os dados e as vagas com o aviso "Só participantes compram ingressos", sem formulário (R06)
- **FR-002**: Cada compra DEVE ser de um ingresso; o ingresso DEVE nascer pendente, já ocupando vaga, e a compra DEVE ser respondida sem esperar o gateway (F03-AC1, R06)
- **FR-003**: Depois de comprar, o participante DEVE ir para "Meus ingressos", onde o ingresso novo aparece como pendente com o código (F03-AC1, R09)
- **FR-004**: O número do cartão DEVE ter exatamente 16 dígitos; fora disso, a compra DEVE ser rejeitada com "O número do cartão precisa ter 16 dígitos", sem criar ingresso e sem ocupar vaga (F03-AC6)
- **FR-005**: Vagas ocupadas DEVEM ser os ingressos pendentes mais os confirmados; vagas disponíveis, a lotação menos as vagas ocupadas; em evento cancelado, zero (R05)
- **FR-006**: A vitrine e a página do evento DEVEM mostrar as vagas disponíveis de cada evento à venda (R05)
- **FR-007**: Sem vaga disponível, a página do evento DEVE exibir `Ingressos esgotados` no lugar da compra, e uma tentativa de compra DEVE responder `Ingressos esgotados` sem criar ingresso (F03-AC3, F03-AC5, R07)
- **FR-008**: As vagas ocupadas NÃO DEVEM passar da lotação em nenhuma circunstância, inclusive com compras simultâneas de qualquer canal e com mais de um processo da aplicação (R07)
- **FR-009**: O gateway simulado do modo padrão DEVE responder conforme o final do cartão: `0001` aprovado e `0002` recusado em 2 a 5 segundos; `0003` aprovado e `0004` recusado em 30 a 40 segundos; qualquer outro final recusado em 2 a 5 segundos (F03-AC2, F03-AC4, F03-AC8)
- **FR-010**: O modo padrão DEVE usar o gateway simulado sem nenhuma chave de pagamento configurada (F03-AC9)
- **FR-011**: Quando o gateway aprova, o ingresso DEVE passar a confirmado; quando recusa, a recusado, com a vaga liberada no mesmo passo (F03-AC4, R08)
- **FR-012**: A resposta do gateway DEVE mudar só um ingresso que ainda está pendente e cujo evento não está cancelado; caso contrário, é descartada (R11)
- **FR-013**: As respostas do gateway que ainda vão acontecer DEVEM sobreviver a um reinício da aplicação; nenhum ingresso fica pendente para sempre
- **FR-014**: Cada ingresso DEVE ter um código único em todo o produto, que não se repete entre eventos (F03-AC7, R09)
- **FR-015**: Cada ingresso DEVE guardar o preço vigente no momento da compra; mudar o preço depois não altera ingressos já comprados (X-F02-F03-1, R03)
- **FR-016**: A compra DEVE ser recusada sem criar ingresso quando o evento está em rascunho, cancelado ou não existe, inclusive por envio direto; a página de um evento cancelado não oferece compra (X-F02-F03-1, X-F02-F03-3, R02, R11)
- **FR-017**: Só o participante logado DEVE conseguir comprar; o envio de compra por um visitante ou por uma sessão expirada DEVE levar para "Entrar", e o de um organizador DEVE responder "Acesso negado", sempre sem criar ingresso (X-F01-F03-1, R06)
- **FR-018**: "Meus ingressos" DEVE listar, para o participante logado, cada ingresso que ele comprou, com o evento, o status (pendente, confirmado, recusado, cancelado, estornado) e o código, e só os dele (F03-AC1, R09)
- **FR-019**: A edição do evento DEVE rejeitar lotação menor que as vagas ocupadas com "A lotação não pode ser menor que as vagas ocupadas (N)", mantendo a lotação anterior; aumentar continua aceito e abre vagas na vitrine (X-F02-F03-2, R03)
- **FR-020**: Todo ingresso DEVE nascer com `checkedIn` falso e registrar o canal de venda (vitrine) e o e-mail do comprador, para as features que o leem depois

### Entidades principais (Key Entities)

- **Ingresso**: uma vaga vendida num evento. Código único em todo o produto, evento, status (pendente, confirmado, recusado, cancelado, estornado; na API, `pending`, `confirmed`, `declined`, `cancelled`, `refunded`), `checkedIn` (nasce falso; não é status), preço pago (o preço vigente do evento no momento da compra, em centavos), canal de venda (vitrine ou API), e-mail do comprador e, quando vem da vitrine, a conta do participante.
- **Vagas do evento**: as vagas ocupadas do evento (pendentes mais confirmados), que nunca passam da lotação; as vagas disponíveis derivam delas.
- **Resposta do gateway por vir**: a decisão do gateway simulado (aprovar ou recusar) para um ingresso e a hora em que ela deve ser aplicada; registrada no momento da compra e aplicada depois, mesmo que a aplicação reinicie no meio.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

Os quatro critérios em que a F03 é a consumidora (X-F01-F03-1 e X-F02-F03-1 a 3) são cobrados no contrato da F03, que os executa de ponta a ponta. Os demais têm a F03 como provedora e são cobrados no contrato da feature consumidora (F04, F05, F06, F07), que só existe depois; o contrato da F03 cobra o que ela entrega para eles: o núcleo de compra, os ingressos com os seus campos, as vagas por evento e a transição que só altera ingresso pendente de evento não cancelado.

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F01-F03-1 | Uma conta de participante criada pela interface (F01) compra na vitrine e vê o ingresso em "Meus ingressos" (F03); visitante deslogado não consegue comprar (F01 → F03) (R06, R09) | consome | No contrato da F03: criar conta em "Criar conta", comprar e ver o ingresso em "Meus ingressos"; deslogado, a página mostra "Entrar para comprar" e o envio direto leva para "Entrar" sem criar ingresso |
| X-F02-F03-1 | Evento publicado (F02) aceita compra na vitrine (F03), e rascunho não aceita; a compra feita depois de uma mudança de preço guarda o preço novo (F02 → F03) (R02, R03) | consome | No contrato da F03: comprar num publicado; enviar compra direto para um rascunho e conferir que nada foi criado; mudar o preço, comprar e conferir o preço pago no banco |
| X-F02-F03-2 | Reduzir a lotação de um evento (F02) para menos que as vagas ocupadas pelas compras (F03) é rejeitado; aumentar é aceito e abre vagas na vitrine (F02 → F03) (R03, R05) | consome | No contrato da F03: com 2 compras pendentes de final `0003`, editar a lotação para 1 (mensagem com N = 2, lotação mantida) e depois aumentar (vagas novas na vitrine) |
| X-F02-F03-3 | Depois de cancelado (F02), a página do evento na vitrine, aberta pelo endereço direto, não oferece compra (F03), e uma tentativa direta de compra é recusada sem criar ingresso (F02 → F03) (R02, R11) | consome | No contrato da F03: cancelar pela página de gestão, abrir o endereço direto da página do evento e enviar uma compra direto |
| X-F03-F04-1 | Compra pela API (F04) ocupa vaga no mesmo núcleo de compra da vitrine (F03): num evento de lotação 2 com uma compra confirmada pela vitrine e uma pendente pela API, `availableSeats` é 0, outra compra pela API responde `409` `sold_out` e a vitrine exibe `Ingressos esgotados` (F03 → F04) (R05, R07) | provê | No contrato da F04 |
| X-F03-F04-2 | Em duas rodadas, cada uma num evento novo com lotação 5, 30 compras simultâneas pela API (F04) resultam em exatamente 5 respostas `202` e 25 respostas `409`, e o núcleo de compra (F03) registra 5 ingressos (F03 → F04) (R07) | provê | No contrato da F04 |
| X-F03-F04-3 | Ingresso recusado pelo gateway (F03) aparece como `declined` na consulta da API (F04) e devolve a vaga a `availableSeats` (F03 → F04) (R08, R05) | provê | No contrato da F04 |
| X-F03-F05-1 | Ingresso confirmado comprado na vitrine (F03) resulta em `Entrada liberada` no check-in (F05), e ingresso pendente da vitrine resulta em `Ingresso não confirmado` (F03 → F05) (R09, R10) | provê | No contrato da F05 |
| X-F03-F06-1 | Com um ingresso da vitrine pendente de final `0003` e outro confirmado de final `0001` (F03), cancelar o evento leva o confirmado a estornado e o pendente a cancelado (F06), e a resposta tardia do gateway não muda nenhum dos dois (F03 → F06) (R08, R11) | provê | No contrato da F06 |
| X-F03-F07-1 | Compras da vitrine (F03) contam no painel (F07): Confirmados, Pendentes, Vagas disponíveis e Receita batem com a contagem dos ingressos da vitrine por status (F03 → F07) (R05, R12) | provê | No contrato da F07 |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: A compra responde ao participante sem esperar o gateway: com o cartão final `0003`, que leva mais de 30 segundos, a resposta chega em menos de 2 segundos.
- **SC-002**: Com o cartão final `0001`, o ingresso aparece confirmado em "Meus ingressos" em até 5 segundos depois da compra.
- **SC-003**: Com os finais `0003` e `0004`, o ingresso continua pendente por pelo menos 30 segundos e tem o status final em até 40 segundos.
- **SC-004**: Em qualquer quantidade de compras simultâneas, as vagas ocupadas de um evento nunca passam da lotação, e cada compra recusada por falta de vaga não deixa ingresso.
- **SC-005**: Em 10 compras seguidas, em dois eventos, os 10 códigos são distintos.
- **SC-006**: Zero ingressos criados por cartão inválido, por evento fora de venda ou por quem não está logado como participante.
- **SC-007**: Depois de um reinício da aplicação, 100% das compras pendentes recebem a resposta do gateway.

## Premissas (Assumptions)

- F01 e F02 estão na `main`: contas e sessão, eventos com status e preço vigente em centavos, vitrine, página do evento e edição.
- O atraso do gateway simulado pode ser encurtado no ambiente de testes; o modo padrão, o de quem avalia, segue a tabela do brief.
- A compra na vitrine é feita só pelo participante (R06); o comportamento para o organizador está nos Esclarecimentos.
- "Meus ingressos" é aberto pelo cabeçalho, para o participante logado; a compra pela API (F04) não aparece lá, porque não tem conta de participante.
- Recarregar a página basta para ver o status novo; não há atualização em tempo real.
- A transição para cancelado e estornado é da F06; a F03 só garante que a resposta do gateway não muda ingresso de evento cancelado e prevê os rótulos desses status em "Meus ingressos".
- O check-in é da F05; a F03 só cria o ingresso com `checkedIn` falso.
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante estão fora de escopo (brief, "Fora de escopo").
