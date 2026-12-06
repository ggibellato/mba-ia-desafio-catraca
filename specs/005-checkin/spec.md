# Especificação da feature: Check-in

**Feature no PRD**: F05 — Check-in, como em `docs/PRD.md`

**Branch**: `005-checkin`

**Criada em**: 2026-12-06

**Situação**: Rascunho

**Entrada**: descrição: "F05 Check-in: as Seções 5, 6 e 9 da F05 no `docs/PRD.md` (campo "Código do ingresso" com "Fazer check-in" na página de gestão do evento; a primeira situação verdadeira de R10 define a mensagem: `Ingresso inválido para este evento`, `Evento cancelado`, `Ingresso não confirmado`, `Ingresso já utilizado`, `Entrada liberada`; só a última marca checkedIn; vale para ingressos da vitrine e da API) e os critérios cross-feature em que a F05 consome (X-F02-F05-1 e 2, X-F03-F05-1, X-F04-F05-1), mais as decisões da wave paralela sobre a fronteira com a F06"

## Esclarecimentos (Clarifications)

### Sessão 2026-12-06

- P: Em evento cancelado, a página de gestão mantém o campo de check-in ou mostra `Evento cancelado` no lugar dele? → R: Mantém o campo, e a lista de R10 vale inteira: código do evento → `Evento cancelado`; de outro evento → `Ingresso inválido para este evento`. O aviso "Evento cancelado" do topo da página continua.
- P: O check-in acha o ingresso se o código vier com minúsculas ou espaços em volta? → R: Sim: tira os espaços das pontas e passa para maiúsculas antes de procurar.

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - Organizador libera a entrada de um ingresso confirmado (Prioridade: P1)

Na porta do evento, o organizador abre a página de gestão do evento, digita o código do ingresso no campo "Código do ingresso" e clica em "Fazer check-in". Se o ingresso é daquele evento, está confirmado e ainda não entrou, a página mostra `Entrada liberada` logo abaixo do campo, o ingresso fica marcado como já utilizado e o campo volta vazio para o próximo código. Vale igualmente para ingressos comprados na vitrine e pela API de parceiros.

**Por que esta prioridade**: é a razão de existir da feature; sem ela, o código do ingresso não serve para nada na porta.

**Teste independente**: com um ingresso confirmado de um evento publicado do organizador A, fazer o check-in pelo código e ver `Entrada liberada`; consultar o ingresso pela API e ver `checkedIn` `true`, com o status ainda `confirmed`.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso confirmado e sem check-in de um evento do organizador, **quando** ele informa o código na página de gestão desse evento, **então** aparece `Entrada liberada` (F05-AC1, R10)
2. **Dado** um ingresso confirmado comprado na vitrine, **quando** o organizador faz o check-in, **então** aparece `Entrada liberada` (X-F03-F05-1, R09, R10)
3. **Dado** um ingresso confirmado comprado pela API, **quando** o organizador faz o check-in, **então** aparece `Entrada liberada` e a consulta da API passa a mostrar `checkedIn` `true` (X-F04-F05-1, R10)
4. **Dado** um check-in com `Entrada liberada`, **então** o status do ingresso continua `confirmed`: só a marca de check-in muda (R10)
5. **Dado** a página de gestão de um evento do organizador, **quando** ela é aberta, **então** mostra o campo "Código do ingresso" e o botão "Fazer check-in" (X-F02-F05-1, R04)

---

### História 2 - O mesmo código não entra duas vezes (Prioridade: P1)

Um código que já passou pelo check-in é barrado com `Ingresso já utilizado`, inclusive se duas pessoas tentarem o mesmo código ao mesmo tempo em dois aparelhos: só uma tentativa libera a entrada.

**Por que esta prioridade**: impede que um ingresso copiado ou fotografado sirva para duas pessoas.

**Teste independente**: fazer o check-in de um código confirmado, repetir o mesmo código e ver `Ingresso já utilizado`; num ingresso novo, mandar duas tentativas simultâneas e ver uma `Entrada liberada` e uma `Ingresso já utilizado`.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso que já recebeu `Entrada liberada`, **quando** o mesmo código é informado de novo, **então** aparece `Ingresso já utilizado` (F05-AC2, R10)
2. **Dado** um ingresso confirmado sem check-in, **quando** duas tentativas de check-in desse código chegam ao mesmo tempo, **então** exatamente uma resulta em `Entrada liberada` e a outra em `Ingresso já utilizado`

---

### História 3 - Ingresso que não pode entrar recebe a mensagem certa (Prioridade: P1)

A primeira situação verdadeira, na ordem de R10, define a mensagem: código que não existe ou é de outro evento, evento cancelado, ingresso não confirmado, ingresso já utilizado. Nenhuma dessas tentativas muda dado algum.

**Por que esta prioridade**: o brief fixa as mensagens e a ordem; uma mensagem errada na porta deixa entrar quem não pode ou barra quem pode.

**Teste independente**: informar `ZZZZZZZZ`, o código de um ingresso de outro evento, o de um pendente e o de um recusado, e ver a mensagem de cada caso, sem nenhuma mudança nos ingressos.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um ingresso pendente ou recusado do evento, **quando** o código é informado, **então** aparece `Ingresso não confirmado` (F05-AC3, R10)
2. **Dado** um ingresso pendente comprado na vitrine, **quando** o código é informado, **então** aparece `Ingresso não confirmado` (X-F03-F05-1, R10)
3. **Dado** um ingresso da API com o cartão final `0004` ainda pendente, **quando** o código é informado, **então** aparece `Ingresso não confirmado` (X-F04-F05-1, R10)
4. **Dado** um código que não existe, como `ZZZZZZZZ`, **quando** é informado, **então** aparece `Ingresso inválido para este evento` (F05-AC4, R10)
5. **Dado** o código de um ingresso de outro evento, inclusive de outro organizador, **quando** é informado, **então** aparece `Ingresso inválido para este evento`, sem revelar nada do outro evento (F05-AC5, X-F02-F05-1, R10)
6. **Dado** qualquer tentativa que não resulte em `Entrada liberada`, **então** nenhum ingresso muda

---

### História 4 - Evento cancelado não libera entrada (Prioridade: P1)

Depois que o organizador cancela o evento, o check-in não libera ninguém: o código de um ingresso do evento, mesmo confirmado, resulta em `Evento cancelado`. Isso vale assim que o evento é cancelado, antes mesmo de os ingressos dele serem estornados ou cancelados pela propagação (F06), porque a decisão olha o status do evento. O campo de check-in continua na página de gestão do evento cancelado, e a lista de R10 vale inteira.

**Por que esta prioridade**: um evento cancelado não vai acontecer; liberar a entrada seria um erro visível e o brief cobra a mensagem.

**Teste independente**: com um ingresso confirmado, cancelar o evento pela página de gestão e tentar o check-in do código logo em seguida.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento cancelado pelo organizador, **quando** o código de um ingresso confirmado dele é informado, **então** aparece `Evento cancelado`, ou a mensagem aparece no lugar do campo (F05-AC6, X-F02-F05-2, R10, R11)
2. **Dado** um evento cancelado com o campo de check-in disponível, **quando** o código de um ingresso de outro evento é informado, **então** aparece `Ingresso inválido para este evento` (F05-AC7, R10)
3. **Dado** um evento recém-cancelado cujos ingressos ainda não foram estornados nem cancelados, **quando** o código de um ingresso confirmado é informado, **então** o resultado já é o de evento cancelado (R10, R11)

---

### História 5 - Só o organizador dono alcança o check-in (Prioridade: P1)

O check-in fica na página de gestão do evento, na área de organizador. O organizador B não faz check-in num evento do organizador A, nem pelo endereço direto; participante e visitante não alcançam a área.

**Por que esta prioridade**: R13 vale para todas as operações da página de gestão; sem isso, qualquer conta poderia marcar ingressos de outro organizador como utilizados.

**Teste independente**: como organizador B, enviar um check-in para o endereço do evento do organizador A e ver a mesma resposta de "não encontrado" da página de gestão, sem nenhum ingresso marcado.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento do organizador A, **quando** o organizador B envia um check-in para o endereço dele, **então** a resposta é a mesma de um evento inexistente e nenhum ingresso muda (R13)
2. **Dado** um visitante ou um participante, **quando** envia um check-in para a área de organizador, **então** é levado para "Entrar" (visitante) ou recebe "Acesso negado" (participante), sem nenhum ingresso mudar (R13)

---

### Casos de borda (Edge Cases)

- Código digitado com letras minúsculas ou espaços em volta (`tc97rnpg`, ` TC97RNPG `): o check-in tira os espaços das pontas e passa para maiúsculas antes de procurar, e acha o ingresso.
- Campo vazio: `Ingresso inválido para este evento` (não existe ingresso com código vazio).
- Código de um ingresso cancelado ou estornado (depois da propagação da F06) de um evento cancelado: `Evento cancelado`, porque o evento é verificado antes do ingresso.
- Código de um ingresso estornado ou cancelado de um evento que não está cancelado: não acontece pelo produto (estorno e cancelamento só vêm com o cancelamento do evento); se acontecesse, seria `Ingresso não confirmado`.
- Ingresso que entrou e depois teve o evento cancelado: o check-in de novo mostra `Evento cancelado`; a marca de check-in continua (a F06 não muda `checkedIn`).
- Evento em rascunho: não tem ingressos, porque não vende; o check-in não aparece nele, e um envio direto do check-in responde que a ação não está disponível para um rascunho, sem mudar nada.
- Duas tentativas simultâneas do mesmo código: uma `Entrada liberada`, a outra `Ingresso já utilizado` (História 2).
- Check-in e cancelamento do evento ao mesmo tempo: ou o check-in acontece antes (e o ingresso fica marcado, depois é estornado pela F06), ou depois (e resulta em `Evento cancelado`); nunca `Entrada liberada` num evento já cancelado.

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| F02 | Status do evento e a página de gestão do evento, com a barreira da área de organizador (R13) | X-F02-F05-1, X-F02-F05-2 |
| F03 | Ingressos da vitrine: código, evento, status, `checkedIn` | X-F03-F05-1 |
| F04 | Ingressos vendidos pela API e a consulta `GET /api/partner/tickets/{ticketId}`, que mostra `checkedIn` | X-F04-F05-1 |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| Marcação `checkedIn` do ingresso, feita só no caso `Entrada liberada`, sem mudar o status | F07 | F05-AC1, F05-AC2, X-F05-F07-1 |

### Fronteira com a F06 (wave paralela)

A F05 e a F06 são implementadas ao mesmo tempo. O que as duas compartilham está decidido aqui e na spec da F06:

| Ponto | Decisão |
|---|---|
| Registro do ingresso | A F05 escreve só a marca de check-in; a F06 escreve só o status. As duas mudam o ingresso com uma condição na própria escrita, e travam o evento antes do ingresso, como a compra e o gateway da F03 |
| "Evento cancelado" | A F05 decide pelo status do **evento**, não do ingresso: o resultado não depende de a propagação da F06 já ter rodado |
| Página de gestão do evento | Dona: F05. A F06 não muda páginas |
| Código novo | A F05 tem módulo próprio (`checkin`); não acrescenta nada ao módulo de ingressos da F03 nem ao módulo de cancelamento da F06 |

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: A página de gestão de um evento publicado ou cancelado DEVE ter o campo "Código do ingresso" e o botão "Fazer check-in" (X-F02-F05-1, R04)
- **FR-002**: O check-in DEVE seguir a ordem de R10 e mostrar a mensagem da primeira situação verdadeira, com o texto exato: 1) código que não existe ou é de outro evento → `Ingresso inválido para este evento`; 2) evento cancelado → `Evento cancelado`; 3) ingresso não confirmado → `Ingresso não confirmado`; 4) ingresso que já passou pelo check-in → `Ingresso já utilizado`; 5) nenhuma das anteriores → `Entrada liberada` (F05-AC1 a AC7, R10)
- **FR-003**: Só o caso `Entrada liberada` DEVE alterar dados: marca o ingresso como já utilizado, sem mudar o status, que continua `confirmed` (R10)
- **FR-004**: Um mesmo ingresso NÃO DEVE receber `Entrada liberada` mais de uma vez, inclusive com tentativas simultâneas; as que perdem recebem `Ingresso já utilizado` (F05-AC2)
- **FR-005**: O caso "evento cancelado" DEVE ser decidido pelo status do evento, valendo desde o instante do cancelamento, independentemente do status dos ingressos (X-F02-F05-2, R10, R11)
- **FR-006**: Em evento cancelado, a página de gestão DEVE manter o campo de check-in e aplicar a lista de R10 inteira: código do evento → `Evento cancelado`; código de outro evento ou inexistente → `Ingresso inválido para este evento`; um check-in de evento cancelado NUNCA resulta em `Entrada liberada` (F05-AC6, F05-AC7, R10)
- **FR-012**: Antes de procurar o ingresso, o código informado DEVE ser normalizado: sem espaços nas pontas e em maiúsculas
- **FR-007**: A mensagem DEVE aparecer logo abaixo do campo, e o campo DEVE voltar vazio para o próximo código
- **FR-008**: O check-in DEVE valer igualmente para ingressos da vitrine e da API (X-F03-F05-1, X-F04-F05-1)
- **FR-009**: Código de outro evento DEVE resultar em `Ingresso inválido para este evento` sem revelar nada do outro evento: nem nome, nem status, nem a existência do ingresso (F05-AC5, R10, R13)
- **FR-010**: Só o organizador dono do evento DEVE alcançar o check-in dele; outro organizador recebe a mesma resposta de evento inexistente da página de gestão, e participante e visitante não alcançam a área de organizador; nenhuma dessas tentativas muda ingresso (R13)
- **FR-011**: A marca de check-in feita aqui DEVE aparecer como `checkedIn` `true` na consulta da API de parceiros (X-F04-F05-1)

### Entidades principais (Key Entities)

- **Ingresso** (da F03): código único, evento, status e a marca de check-in (`checkedIn`). A F05 lê o código, o evento e o status e escreve só a marca.
- **Evento** (da F02): o dono, o status (rascunho, publicado, cancelado) e a página de gestão, onde o check-in acontece.
- **Tentativa de check-in**: o código informado e o evento da página; o resultado é uma das cinco mensagens de R10. Não é guardada: só o `Entrada liberada` deixa rastro, na marca do ingresso.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

Os quatro critérios em que a F05 é a consumidora (X-F02-F05-1 e 2, X-F03-F05-1, X-F04-F05-1) são cobrados no contrato da F05, que os executa de ponta a ponta. O critério em que ela provê (X-F05-F07-1) é cobrado no contrato da F07; o contrato da F05 cobra o que ela entrega para ele: a marca de check-in sem mudar o status.

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F02-F05-1 | O check-in (F05) aparece na página de gestão do evento (F02) e só alcança ingressos daquele evento: código de outro evento resulta em `Ingresso inválido para este evento` (F02 → F05) (R04, R10) | consome | No contrato da F05: abrir a página de gestão e ver o campo; fazer o check-in do código de um ingresso de outro evento |
| X-F02-F05-2 | Depois que o organizador cancela o evento (F02), o check-in (F05) de um ingresso confirmado dele resulta em `Evento cancelado`, ou a mensagem aparece no lugar do campo (F02 → F05) (R10, R11) | consome | No contrato da F05: cancelar pela página de gestão e tentar o check-in de um confirmado |
| X-F03-F05-1 | Ingresso confirmado comprado na vitrine (F03) resulta em `Entrada liberada` no check-in (F05), e ingresso pendente da vitrine resulta em `Ingresso não confirmado` (F03 → F05) (R09, R10) | consome | No contrato da F05: comprar na vitrine com `0001` e com `0003`, fazer o check-in dos dois códigos |
| X-F04-F05-1 | Ingresso confirmado comprado pela API (F04) resulta em `Entrada liberada` no check-in (F05) e a consulta da API passa a mostrar `checkedIn` `true`; ingresso da API com final `0004` ainda pendente resulta em `Ingresso não confirmado` (F04 → F05) (R10) | consome | No contrato da F05: comprar pela API com `0001` e `0004`, fazer o check-in e consultar a API |
| X-F05-F07-1 | Depois de um `Entrada liberada` no check-in (F05), o painel (F07) mostra Check-ins 1 e mantém o ingresso em Confirmados (F05 → F07) (R10, R12) | provê | No contrato da F07 |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: Em 100% das tentativas cobradas no contrato, a mensagem exibida é exatamente a da primeira situação verdadeira de R10.
- **SC-002**: Em duas tentativas simultâneas do mesmo código, exatamente uma libera a entrada.
- **SC-003**: Zero ingressos mudam em tentativas que não resultam em `Entrada liberada`, e zero ingressos mudam de status em qualquer check-in.
- **SC-004**: Logo depois do cancelamento de um evento, 100% dos check-ins dos ingressos dele deixam de liberar a entrada, antes mesmo da propagação.
- **SC-005**: O organizador faz um check-in e já tem o campo vazio para o próximo código, sem sair da página de gestão.

## Premissas (Assumptions)

- F01 a F04 estão na `main`: área de organizador com a barreira de R13, página de gestão do evento, ingressos da vitrine e da API com código, status e `checkedIn`, e a consulta da API.
- A F06 é implementada ao mesmo tempo; a fronteira está na seção "Fronteira com a F06".
- O check-in aparece na página de gestão de evento publicado e de evento cancelado; rascunho não tem ingressos, e o campo não aparece nele.
- A página de gestão é recarregada pelo próprio envio do check-in; não há atualização em tempo real (brief, "Fora de escopo"). O código é digitado no campo.
- O check-in não tem desfazer: o brief não pede.
- O painel que conta os check-ins é da F07.
