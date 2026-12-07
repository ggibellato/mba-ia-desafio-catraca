# Especificação da feature: Painel do evento

**Feature no PRD**: F07 — Painel do evento, como em `docs/PRD.md`

**Branch**: `007-painel-evento`

**Criada em**: 2026-12-07

**Situação**: Rascunho

**Entrada**: descrição: "F07 Painel do evento: as Seções 5, 6 e 9 da F07 no `docs/PRD.md` (bloco "Painel" na página de gestão com seis números rotulados exatamente Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados, conforme R12; Confirmados inclui os que já fizeram check-in; recusados, cancelados e estornados fora da receita; receita com o preço vigente em cada compra (R03), em reais com duas casas, ex. "R$ 350,00"; vagas disponíveis conforme R05, zero em evento cancelado; vendas da vitrine e da API nos mesmos números; números do estado atual ao carregar a página; só o organizador dono vê (R13)) e os critérios cross-feature em que a F07 consome (X-F02-F07-1, X-F03-F07-1, X-F04-F07-1 e 2, X-F05-F07-1, X-F06-F07-1)"

## Esclarecimentos (Clarifications)

### Sessão 2026-12-07

- P: O painel aparece na página de gestão de um evento em rascunho? → R: Sim, em qualquer status. No rascunho: Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis igual à lotação, Receita R$ 0,00 e Estornados 0.
- P: Como a receita aparece quando passa de mil reais? → R: Com ponto separando milhar e vírgula nos centavos: R$ 1.500,00.

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - Organizador acompanha o evento pelos seis números (Prioridade: P1)

Ao abrir a página de gestão do próprio evento, o organizador vê um bloco "Painel" com seis números, rotulados exatamente Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados. Cada número vem do status atual dos ingressos do evento, somando as vendas da vitrine e da API. Recarregar a página atualiza os números.

**Por que esta prioridade**: é a razão de existir da feature e um requisito do brief (R12); o fluxo do avaliador confere os seis números em vários passos.

**Teste independente**: num evento publicado do organizador A, com ingressos em cada status, abrir a página de gestão e conferir cada número contra a contagem dos ingressos do evento por status.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** a página de gestão de um evento do organizador, **quando** ela é aberta, **então** aparece o bloco "Painel" com os seis números e os rótulos Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados (F07-AC1, X-F02-F07-1, R04, R12)
2. **Dado** ingressos confirmados, alguns já com check-in, e ingressos pendentes, **então** Confirmados conta todos os confirmados, inclusive os que já entraram, e Pendentes conta só os pendentes (F07-AC2, R12)
3. **Dado** ingressos recusados no evento, **então** eles não entram em nenhum número nem na receita e não ocupam vaga: Vagas disponíveis é a lotação menos pendentes e confirmados (F07-AC3, R05, R12)
4. **Dado** compras da vitrine com os finais `0001` (confirmado), `0002` (recusado) e `0003` (pendente), **então** Confirmados, Pendentes, Vagas disponíveis e Receita batem com a contagem desses ingressos por status (X-F03-F07-1, R05, R12)
5. **Dado** um painel aberto, **quando** um ingresso muda de status (o gateway responde, por exemplo) e a página é recarregada, **então** os números mostram o estado novo

---

### História 2 - Receita com o preço vigente em cada compra (Prioridade: P1)

A receita é a soma do que foi pago em cada ingresso confirmado, com o preço que valia no momento daquela compra. Mudar o preço depois não muda o que já foi vendido. A receita aparece em reais com duas casas decimais, como "R$ 350,00".

**Por que esta prioridade**: o brief conta que o primeiro produto "somava estorno como receita"; o passo 9 do fluxo do avaliador confere exatamente esta conta (R03, R12).

**Teste independente**: num evento de R$ 100,00 com dois confirmados, mudar o preço para R$ 150,00 e a lotação para 3, confirmar uma terceira compra e ver Receita R$ 350,00.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento de R$ 100,00 com dois ingressos confirmados, **quando** o preço muda para R$ 150,00, a lotação para 3 e uma terceira compra é confirmada, **então** o painel mostra Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 350,00 e Estornados 0 (F07-AC4, R03, R12)
2. **Dado** um evento de R$ 100,00 com um confirmado da vitrine e um confirmado da API, **quando** o preço muda para R$ 150,00 e um terceiro ingresso é confirmado pela API, **então** o painel mostra Confirmados 3 e Receita R$ 350,00 (X-F04-F07-2, R03, R12)
3. **Dado** ingressos pendentes, recusados, cancelados ou estornados, **então** nenhum deles entra na receita (R12)

---

### História 3 - Vendas da API nos mesmos números (Prioridade: P1)

Os ingressos vendidos pela API de parceiros contam no painel exatamente como os da vitrine, inclusive num pico de compras simultâneas.

**Por que esta prioridade**: o brief exige que as compras da API valham para lotação e painel como as da vitrine; o passo 15 do fluxo do avaliador confere o painel depois de 30 compras simultâneas.

**Teste independente**: num evento de lotação 5, disparar 30 compras simultâneas pela API com o final `0001` e, em até 10 segundos, ver Confirmados 5 e Vagas disponíveis 0.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento de lotação 5, **quando** chegam 30 compras simultâneas pela API com o final `0001`, **então** em até 10 segundos o painel mostra Confirmados 5 e Vagas disponíveis 0 (X-F04-F07-1, R07, R12)
2. **Dado** ingressos da vitrine e da API no mesmo evento, **então** cada número soma os dois canais, sem distinção

---

### História 4 - Check-ins e cancelamento refletidos no painel (Prioridade: P1)

O painel acompanha o que acontece na porta e no cancelamento: cada `Entrada liberada` soma um em Check-ins sem tirar o ingresso de Confirmados; depois que o evento é cancelado e a propagação termina, os confirmados aparecem como estornados, a receita vai a zero e não há vaga disponível.

**Por que esta prioridade**: é onde as outras features se encontram; o brief conta que o primeiro produto "somava estorno como receita", e os passos 10 e 14 do fluxo do avaliador conferem esses números.

**Teste independente**: fazer um check-in e ver Check-ins 1 com o ingresso ainda em Confirmados; num evento com um confirmado e um pendente, cancelar o evento e, depois da propagação, ver Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados 1.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso confirmado, **quando** o check-in dele resulta em `Entrada liberada`, **então** o painel mostra Check-ins 1 e o ingresso continua contado em Confirmados (X-F05-F07-1, R10, R12)
2. **Dado** um evento com um ingresso confirmado e um pendente, **quando** o evento é cancelado e a propagação termina, **então** o painel mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados 1 (X-F06-F07-1, R05, R11, R12)
3. **Dado** um evento cancelado, **então** Vagas disponíveis é 0, mesmo antes de a propagação terminar (R05)

---

### História 5 - Só o organizador dono vê o painel (Prioridade: P1)

O painel fica na página de gestão do evento, na área de organizador. O organizador B não vê nenhum número do painel de um evento do organizador A, nem pelo endereço direto; participante e visitante não alcançam a área.

**Por que esta prioridade**: R13; a receita e as vendas de um organizador não podem aparecer para outro.

**Teste independente**: como organizador B, abrir o endereço da página de gestão de um evento do organizador A e não ver nenhum dos seis números.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento do organizador A, **quando** o organizador B abre o endereço da página de gestão dele, **então** recebe a mesma resposta de um evento inexistente e não vê nenhum número do painel (F07-AC5, X-F02-F07-1, R13)
2. **Dado** um visitante ou um participante, **quando** abre o endereço da página de gestão, **então** é levado para "Entrar" (visitante) ou recebe "Acesso negado" (participante), sem ver o painel (R13)

---

### Casos de borda (Edge Cases)

- Evento sem ingressos, inclusive em rascunho: Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis igual à lotação, Receita R$ 0,00 e Estornados 0.
- Evento cancelado com propagação ainda em andamento: Vagas disponíveis já é 0 (R05); os demais números mostram o status atual dos ingressos, e convergem para o resultado de X-F06-F07-1 em até 10 segundos (prazo da F06).
- Ingresso pendente cujo evento foi cancelado vira `cancelled`: não entra em nenhum número (nem em Estornados, que conta só os estornados).
- Ingresso estornado que tinha check-in: conta em Estornados e não conta em Check-ins, que só conta confirmados (R12).
- Receita com milhares: cinco ingressos de R$ 300,00 somam R$ 1.500,00 (separador de milhar com ponto, decimais com vírgula).
- Preço com centavos: um ingresso de R$ 50,50 soma R$ 50,50, sem arredondamento.
- Aumento de lotação depois de esgotar: Vagas disponíveis passa a ser a nova lotação menos pendentes e confirmados.

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| F02 | Evento (lotação, status) e a página de gestão do evento, com a barreira da área de organizador (R13) | X-F02-F07-1 |
| F03 | Ingressos da vitrine (status, preço pago) e as vagas disponíveis de R05 | X-F03-F07-1 |
| F04 | Ingressos vendidos pela API | X-F04-F07-1, X-F04-F07-2 |
| F05 | Marcação de check-in (`checkedIn`) do ingresso | X-F05-F07-1 |
| F06 | Ingressos com status `refunded` e `cancelled` depois do cancelamento | X-F06-F07-1 |

### Provê

Nada: a F07 é a última feature do grafo. Ela só lê dados das outras.

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: A página de gestão do evento, em qualquer status (rascunho, publicado ou cancelado), DEVE mostrar um bloco "Painel" com seis números rotulados exatamente Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados (F07-AC1, X-F02-F07-1, R04, R12)
- **FR-002**: Confirmados DEVE contar os ingressos `confirmed` do evento, inclusive os que já passaram pelo check-in (F07-AC2, R12)
- **FR-003**: Pendentes DEVE contar os ingressos `pending` do evento (F07-AC2, R12)
- **FR-004**: Check-ins DEVE contar os ingressos `confirmed` do evento que já passaram pelo check-in (X-F05-F07-1, R12)
- **FR-005**: Vagas disponíveis DEVE ser a lotação menos os ingressos pendentes e confirmados; em evento cancelado, 0 (F07-AC3, R05)
- **FR-006**: Receita DEVE ser a soma do preço pago por cada ingresso `confirmed`, o preço vigente no momento da compra; recusados, cancelados, estornados e pendentes não entram (F07-AC4, X-F04-F07-2, R03, R12)
- **FR-007**: Estornados DEVE contar os ingressos `refunded` do evento (X-F06-F07-1, R12)
- **FR-008**: A receita DEVE aparecer em reais com duas casas decimais, no formato "R$ 350,00" (vírgula nos decimais e ponto como separador de milhar)
- **FR-009**: Os números DEVEM somar os ingressos da vitrine e da API, sem distinção de canal (X-F03-F07-1, X-F04-F07-1, X-F04-F07-2)
- **FR-010**: Os números DEVEM refletir o status atual dos ingressos no momento em que a página é carregada; recarregar a página atualiza os números
- **FR-011**: Só o organizador dono do evento DEVE ver o painel; outro organizador recebe a mesma resposta de evento inexistente da página de gestão, e participante e visitante não alcançam a área de organizador (F07-AC5, X-F02-F07-1, R13)
- **FR-012**: Os seis números DEVEM ser calculados juntos, a partir de um mesmo estado dos ingressos, para que não se contradigam (por exemplo, Confirmados e Vagas disponíveis lidos em momentos diferentes)

### Entidades principais (Key Entities)

- **Evento** (da F02): dono, lotação, status (rascunho, publicado, cancelado) e a página de gestão, onde o painel aparece.
- **Ingresso** (da F03): evento, status (`pending`, `confirmed`, `declined`, `cancelled`, `refunded`), preço pago no momento da compra e a marca de check-in (da F05). A F07 só lê.
- **Painel**: os seis números de um evento num instante. Não é guardado: é calculado a partir dos ingressos e do evento a cada carregamento da página.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

A F07 é a consumidora de todos os seus critérios cross-feature; todos são cobrados no contrato da F07, que os executa de ponta a ponta.

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F02-F07-1 | O painel (F07) aparece na página de gestão do evento (F02), e o organizador B, abrindo o endereço da página de gestão de um evento do organizador A, não vê nenhum número do painel (F02 → F07) (R04, R13) | consome | No contrato da F07: abrir a página de gestão como A e como B |
| X-F03-F07-1 | Compras da vitrine (F03) contam no painel (F07): Confirmados, Pendentes, Vagas disponíveis e Receita batem com a contagem dos ingressos da vitrine por status (F03 → F07) (R05, R12) | consome | No contrato da F07: comprar na vitrine com `0001`, `0002` e `0003` e comparar com a contagem por status |
| X-F04-F07-1 | Depois de 30 compras simultâneas pela API (F04) num evento de lotação 5 com o cartão final `0001`, o painel (F07) mostra Confirmados 5 e Vagas disponíveis 0 em até 10 segundos (F04 → F07) (R07, R12) | consome | No contrato da F07: 30 compras simultâneas pela API e o painel em até 10 s |
| X-F04-F07-2 | Num evento de R$ 100,00 com um ingresso confirmado da vitrine e um confirmado pela API (F04), o preço muda para R$ 150,00 e um terceiro ingresso é confirmado pela API; o painel (F07) mostra Confirmados 3 e Receita R$ 350,00 (F04 → F07) (R03, R12) | consome | No contrato da F07: as três compras com a mudança de preço no meio |
| X-F05-F07-1 | Depois de um `Entrada liberada` no check-in (F05), o painel (F07) mostra Check-ins 1 e mantém o ingresso em Confirmados (F05 → F07) (R10, R12) | consome | No contrato da F07: check-in de um confirmado e o painel |
| X-F06-F07-1 | Depois de cancelar um evento com um ingresso confirmado e um pendente (F06), o painel (F07) mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados 1: o estorno sai da receita (F06 → F07) (R11, R12) | consome | No contrato da F07: cancelar o evento e ler o painel depois da propagação |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: Em 100% das conferências do contrato, cada um dos seis números bate com a contagem dos ingressos do evento por status, feita direto nos dados.
- **SC-002**: A receita exibida bate ao centavo com a soma dos preços pagos pelos ingressos confirmados, em todos os cenários do contrato.
- **SC-003**: Zero números do painel aparecem para quem não é o dono do evento.
- **SC-004**: Depois de 30 compras simultâneas pela API num evento de lotação 5, o painel mostra Confirmados 5 e Vagas disponíveis 0 em até 10 segundos.
- **SC-005**: O organizador lê os seis números na própria página de gestão, sem abrir outra página.

## Premissas (Assumptions)

- F01 a F06 estão na `main`: página de gestão com a barreira de R13, ingressos da vitrine e da API com status e preço pago, marca de check-in e a propagação do cancelamento.
- Não há atualização em tempo real: recarregar a página atualiza os números (brief, "Fora de escopo").
- Recusados (`declined`) e cancelados (`cancelled`) não têm número próprio no painel; o brief define só os seis.
- Qualidade visual não é avaliada (brief, "Fora de escopo"): o bloco só precisa dos rótulos exatos e dos números legíveis.
