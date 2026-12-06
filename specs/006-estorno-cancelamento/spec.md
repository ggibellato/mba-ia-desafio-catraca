# Especificação da feature: Estorno e cancelamento de ingressos

**Feature no PRD**: F06 — Estorno e cancelamento de ingressos, como em `docs/PRD.md`

**Branch**: `006-estorno-cancelamento`

**Criada em**: 2026-12-06

**Situação**: Rascunho

**Entrada**: descrição: "F06 Estorno e cancelamento de ingressos: as Seções 5, 6 e 9 da F06 no `docs/PRD.md` (em até 10 segundos depois que um evento passa a cancelado, os ingressos confirmed passam a refunded e os pending a cancelled; resposta tardia do gateway não muda nada; declined continua declined; checkedIn não muda; vale para vitrine e API; retoma depois de reinício) e os critérios cross-feature em que a F06 consome (X-F02-F06-1, X-F03-F06-1, X-F04-F06-1 e 2), mais as decisões da wave paralela sobre a fronteira com a F05"

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - O cancelamento do evento estorna os confirmados e cancela os pendentes (Prioridade: P1)

Quando o organizador cancela um evento publicado na página de gestão (F02), o sistema, em até 10 segundos, leva cada ingresso confirmado desse evento a estornado e cada ingresso pendente a cancelado. Vale para os ingressos da vitrine e da API. O participante vê os rótulos "estornado" e "cancelado" em "Meus ingressos", recarregando a página; o parceiro vê `refunded` e `cancelled` na consulta da API.

**Por que esta prioridade**: R11 exige que ninguém fique com ingresso válido de um evento cancelado; o painel (F07) conta os estornos a partir daqui.

**Teste independente**: num evento com um ingresso confirmado (final `0001`) e um pendente (final `0003`), cancelar o evento pela página de gestão e, em até 10 segundos, ver o confirmado estornado e o pendente cancelado em "Meus ingressos" e na consulta da API.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento com ingressos confirmados e pendentes comprados na vitrine, **quando** o organizador o cancela, **então** em até 10 segundos "Meus ingressos" mostra os confirmados como estornado e os pendentes como cancelado (F06-AC1, R11)
2. **Dado** o cancelamento feito na página de gestão, **quando** passam 10 segundos, **então** nenhum ingresso do evento continua confirmado nem pendente (X-F02-F06-1, R11)
3. **Dado** um ingresso da vitrine pendente de final `0003` e outro confirmado de final `0001`, **quando** o evento é cancelado, **então** o confirmado fica estornado e o pendente cancelado (X-F03-F06-1, R08, R11)
4. **Dado** T5 (final `0003`, pendente) e T6 (final `0001`, confirmado) comprados pela API, com a página de gestão aberta antes das compras, **quando** o evento é cancelado por essa página antes de 30 segundos da compra de T5, **então** em até 10 segundos a consulta da API mostra T6 `refunded` e T5 `cancelled` (X-F04-F06-1, R11)
5. **Dado** um evento com centenas de ingressos confirmados e pendentes, **quando** é cancelado, **então** todos mudam dentro dos 10 segundos

---

### História 2 - A resposta tardia do gateway não desfaz o cancelamento (Prioridade: P1)

Um ingresso pendente que o cancelamento levou a cancelado continua cancelado depois que o gateway responde, aprovando ou recusando. O mesmo vale para um ingresso comprado logo antes do cancelamento, ainda pendente no momento dele: termina cancelado, nunca confirmado, estornado nem recusado.

**Por que esta prioridade**: R11 diz que a resposta que chega depois não muda nada; sem isso, um ingresso de evento cancelado poderia voltar a ser válido ou ser cobrado.

**Teste independente**: comprar com o cartão final `0003` (o gateway responde em 30 a 40 segundos), cancelar o evento logo em seguida e conferir, passados 45 segundos da compra, que o ingresso continua cancelado.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso pendente de final `0003` cancelado junto com o evento, **quando** passam 45 segundos da compra, **então** ele continua cancelado (F06-AC2, R11)
2. **Dado** T5 (API, final `0003`) cancelado junto com o evento, **quando** passam 45 segundos da compra, **então** a consulta da API continua mostrando `cancelled` (X-F04-F06-1, R11)
3. **Dado** um ingresso da API comprado com o cartão final `0001` logo antes do cancelamento e ainda pendente quando ele acontece, **quando** passam 10 segundos e depois o gateway responde, **então** a consulta mostra `cancelled` e continua `cancelled`: nunca `confirmed`, `refunded` nem `declined` (X-F04-F06-2, R11)
4. **Dado** um ingresso da vitrine pendente cancelado e o outro estornado, **quando** o gateway responde ao pendente, **então** nenhum dos dois muda (X-F03-F06-1, R08, R11)

---

### História 3 - Recusados e check-ins ficam como estavam (Prioridade: P1)

O cancelamento só mexe em confirmados e pendentes. Um ingresso recusado antes do cancelamento continua recusado. Um ingresso que já passou pelo check-in é estornado como os outros confirmados, e a marca de check-in não muda.

**Por que esta prioridade**: o PRD fixa que recusado continua recusado e que `checkedIn` não muda; o painel conta cada um desses estados.

**Teste independente**: num evento com um ingresso recusado (final `0002`) e um confirmado que já passou pelo check-in, cancelar e conferir o recusado ainda recusado e o confirmado estornado com a marca de check-in.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso recusado antes do cancelamento, **quando** o evento é cancelado, **então** ele continua recusado (F06-AC3, R11)
2. **Dado** um ingresso confirmado que já passou pelo check-in, **quando** o evento é cancelado, **então** ele fica estornado e continua com `checkedIn` verdadeiro

---

### História 4 - A propagação termina mesmo se a aplicação reiniciar (Prioridade: P1)

Se a aplicação parar entre o cancelamento e a propagação, ou no meio dela, ao voltar ela conclui a propagação dos eventos cancelados que ficaram com ingressos confirmados ou pendentes.

**Por que esta prioridade**: o PRD pede que uma propagação interrompida termine na volta; sem isso, um reinício deixaria ingressos válidos num evento cancelado.

**Teste independente**: com a aplicação parada, deixar no banco um evento cancelado com ingressos confirmados e pendentes; subir a aplicação e ver os ingressos estornados e cancelados em até 10 segundos.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento cancelado com ingressos ainda confirmados e pendentes quando a aplicação sobe, **quando** ela volta, **então** em até 10 segundos eles ficam estornados e cancelados

---

### Casos de borda (Edge Cases)

- Compra que chega ao mesmo tempo que o cancelamento: ou ela é feita antes (e o ingresso é propagado como os outros), ou é recusada por evento indisponível (F03, F04); nunca fica um ingresso válido num evento cancelado.
- Resposta do gateway e propagação ao mesmo tempo para o mesmo ingresso pendente: uma das duas acontece primeiro; se a propagação vem primeiro, o ingresso fica cancelado e a resposta é descartada; o laço do gateway já não aplica resposta a ingresso de evento cancelado (F03), então o ingresso nunca termina confirmado nem recusado.
- Check-in e propagação ao mesmo tempo: o check-in de um evento já cancelado resulta em `Evento cancelado` (F05) e não marca nada; se o check-in vier antes do cancelamento, o ingresso fica com a marca e depois é estornado.
- Ingressos já cancelados ou estornados: a propagação não os toca de novo (rodar duas vezes não muda nada).
- Dois processos da aplicação propagando o mesmo evento: cada ingresso muda uma vez só, e as vagas são devolvidas uma vez só.
- Evento cancelado sem nenhum ingresso: nada a fazer.
- Evento em rascunho: não pode ser cancelado (F02) e não tem ingressos.

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| F02 | Evento: status do evento e o momento do cancelamento; o cancelamento pela página de gestão | X-F02-F06-1 |
| F03 | Ingressos (status); vagas ocupadas do evento; a regra de que a resposta do gateway só muda ingresso pendente de evento não cancelado | X-F03-F06-1 |
| F04 | Ingressos vendidos pela API e a consulta `GET /api/partner/tickets/{ticketId}` | X-F04-F06-1, X-F04-F06-2 |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| Ingressos com status `refunded` e `cancelled` depois do cancelamento do evento, com as vagas devolvidas | F07 | F06-AC1, X-F06-F07-1 |

### Fronteira com a F05 (wave paralela)

A F05 e a F06 são implementadas ao mesmo tempo. O que as duas compartilham está decidido aqui e na spec da F05:

| Ponto | Decisão |
|---|---|
| Gatilho | A F06 descobre os eventos cancelados lendo o banco, em voltas curtas e contínuas; não muda o código do cancelamento da F02 |
| Registro do ingresso | A F06 escreve só o status (e devolve as vagas do evento); a F05 escreve só a marca de check-in. As duas mudam o ingresso com uma condição na própria escrita e travam o evento antes do ingresso, como a compra e o gateway da F03 |
| "Evento cancelado" no check-in | A F05 decide pelo status do evento, não do ingresso: o check-in não depende de a F06 já ter propagado |
| Páginas e rotas | A F06 não muda páginas nem rotas: os rótulos estornado e cancelado já existem em "Meus ingressos" (F03), e a consulta da API já mostra o status gravado (F04) |
| Código novo | A F06 tem módulo próprio (`cancelamento`); não acrescenta nada ao módulo de ingressos da F03 nem ao de check-in da F05. Só ela registra o seu laço na subida e na parada da aplicação |

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: Em até 10 segundos depois que um evento passa a cancelado, cada ingresso confirmado dele DEVE passar a estornado (`refunded`) e cada pendente a cancelado (`cancelled`) (F06-AC1, X-F02-F06-1, R11)
- **FR-002**: A propagação DEVE valer igualmente para ingressos da vitrine e da API (X-F03-F06-1, X-F04-F06-1, X-F04-F06-2)
- **FR-003**: Ingressos recusados (`declined`) NÃO DEVEM mudar; ingressos já cancelados ou estornados NÃO DEVEM ser tocados de novo (F06-AC3)
- **FR-004**: A marca de check-in (`checkedIn`) NÃO DEVE mudar na propagação
- **FR-005**: Uma resposta do gateway que chegue depois do cancelamento NÃO DEVE mudar o status de nenhum ingresso do evento; um ingresso pendente no momento do cancelamento termina `cancelled`, nunca `confirmed`, `refunded` nem `declined` (F06-AC2, X-F04-F06-1, X-F04-F06-2, R08, R11)
- **FR-006**: Cada ingresso que sai de confirmado ou pendente DEVE devolver a sua vaga ao evento no mesmo passo em que muda de status, mantendo as vagas ocupadas iguais ao número de pendentes e confirmados
- **FR-007**: A propagação DEVE ser retomada depois de um reinício da aplicação: os eventos cancelados com ingressos ainda confirmados ou pendentes são concluídos em até 10 segundos depois da volta
- **FR-008**: Com mais de um processo da aplicação, ou duas voltas da propagação ao mesmo tempo, cada ingresso DEVE mudar uma vez só, e cada vaga ser devolvida uma vez só
- **FR-009**: Um cancelamento com centenas de ingressos DEVE ser concluído dentro dos 10 segundos
- **FR-010**: Os rótulos "estornado" e "cancelado" DEVEM aparecer em "Meus ingressos", e `refunded` e `cancelled` na consulta da API, recarregando a página ou consultando de novo (F06-AC1)

### Entidades principais (Key Entities)

- **Ingresso** (da F03): o status (pendente, confirmado, recusado, cancelado, estornado; na API, `pending`, `confirmed`, `declined`, `cancelled`, `refunded`) e a marca de check-in. A F06 escreve só o status, e só de pendente para cancelado e de confirmado para estornado.
- **Evento** (da F02): o status, o momento do cancelamento e as vagas ocupadas (F03). A F06 lê o status e devolve as vagas.
- **Propagação pendente**: um evento cancelado que ainda tem ingressos confirmados ou pendentes. Não é guardada à parte: é derivada do próprio banco, e por isso sobrevive a um reinício.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

Os quatro critérios em que a F06 é a consumidora (X-F02-F06-1, X-F03-F06-1, X-F04-F06-1 e 2) são cobrados no contrato da F06, que os executa de ponta a ponta. O critério em que ela provê (X-F06-F07-1) é cobrado no contrato da F07; o contrato da F06 cobra o que ela entrega para ele: os status `refunded` e `cancelled` e as vagas devolvidas.

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F02-F06-1 | O cancelamento feito na página de gestão (F02) dispara a propagação (F06): em até 10 segundos nenhum ingresso do evento continua `confirmed` ou `pending` (F02 → F06) (R11) | consome | No contrato da F06: cancelar pela página de gestão e contar, depois de 10 segundos, os ingressos confirmados e pendentes do evento |
| X-F03-F06-1 | Com um ingresso da vitrine pendente de final `0003` e outro confirmado de final `0001` (F03), cancelar o evento leva o confirmado a estornado e o pendente a cancelado (F06), e a resposta tardia do gateway não muda nenhum dos dois (F03 → F06) (R08, R11) | consome | No contrato da F06: comprar na vitrine, cancelar, ver os rótulos em "Meus ingressos" e conferir de novo passados 45 segundos da compra do pendente |
| X-F04-F06-1 | Com a página de gestão do evento aberta antes das compras, T5 (final `0003`, pendente) e T6 (final `0001`, confirmado) comprados pela API (F04), cancelar o evento por essa página antes de 30 segundos da compra de T5 leva T6 a `refunded` e T5 a `cancelled` na consulta da API em até 10 segundos (F06), e T5 continua `cancelled` passados 45 segundos da compra (F04 → F06) (R11) | consome | No contrato da F06: o roteiro do passo 12 a 14 do fluxo do avaliador |
| X-F04-F06-2 | Um ingresso comprado pela API (F04) com o cartão final `0001` logo antes do cancelamento do evento, ainda pendente no momento do cancelamento, termina `cancelled` na consulta da API em até 10 segundos e continua `cancelled` depois que o gateway responde: nunca `confirmed`, `refunded` nem `declined` (F04 → F06) (R11) | consome | No contrato da F06: comprar com `0001` e cancelar no mesmo instante, antes de 2 segundos; consultar em 10 segundos e de novo depois de 6 |
| X-F06-F07-1 | Depois de cancelar um evento com um ingresso confirmado e um pendente (F06), o painel (F07) mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados 1: o estorno sai da receita (F06 → F07) (R11, R12) | provê | No contrato da F07 |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: 10 segundos depois do cancelamento de um evento, 0 ingressos dele estão confirmados ou pendentes.
- **SC-002**: Passados 45 segundos da compra de um ingresso de resposta lenta, cancelado junto com o evento, ele continua cancelado em 100% dos casos.
- **SC-003**: Ingressos recusados e marcas de check-in: 0 mudanças por causa da propagação.
- **SC-004**: Depois de um reinício, 100% dos eventos cancelados com ingressos pendentes ou confirmados são concluídos em até 10 segundos.
- **SC-005**: Um cancelamento com 300 ingressos é concluído em até 10 segundos.
- **SC-006**: Depois da propagação, as vagas ocupadas do evento são iguais ao número de pendentes e confirmados dele (zero).

## Premissas (Assumptions)

- F01 a F04 estão na `main`: o cancelamento irreversível do evento (F02), os ingressos com status e vagas e o laço do gateway que não aplica resposta a ingresso de evento cancelado (F03), a consulta da API (F04).
- A F05 é implementada ao mesmo tempo; a fronteira está na seção "Fronteira com a F05".
- "Estornar" é mudar o status do ingresso para estornado: o gateway simulado não tem operação de estorno, e o brief não pede devolução de dinheiro real (brief, "Fora de escopo": gateway de pagamento real).
- O participante e o parceiro veem o status novo recarregando a página ou consultando de novo (brief, "Fora de escopo": atualização em tempo real); não há aviso por e-mail (brief, "Fora de escopo").
- O painel que conta estornados é da F07.
