# Especificação da feature: Gestão de eventos

**Feature no PRD**: F02 — Gestão de eventos, como em `docs/PRD.md`

**Branch**: `002-gestao-eventos`

**Criada em**: 2026-12-05

**Situação**: Rascunho

**Entrada**: descrição: "F02 Gestão de eventos: as Seções 5, 6 e 9 da F02 no `docs/PRD.md` (criar, editar, publicar e cancelar eventos, vitrine, página de gestão e isolamento entre organizadores) e os critérios cross-feature que envolvem a F02"

## Esclarecimentos (Clarifications)

### Sessão 2026-12-05

- P: O que um visitante ou participante vê ao abrir, pelo endereço direto, a página na vitrine de um evento cancelado? → R: A página abre com os dados do evento e o aviso "Evento cancelado", sem área de compra; o evento não aparece na lista da vitrine. Rascunho e evento inexistente continuam "não encontrado".

## Cenários de uso e testes (User Scenarios & Testing) *(obrigatória)*

### História 1 - Organizador cria um evento como rascunho (Prioridade: P1)

O organizador entra, abre "Meus eventos", clica em "Criar evento" e preenche nome, data e hora de início, local, lotação e preço em reais. O evento é salvo como rascunho, aparece na lista dele com o status e um link para a página de gestão. Dados inválidos são recusados com o erro ao lado do campo, sem perder o que já foi digitado.

**Por que esta prioridade**: sem evento não há o que publicar, vender, fazer check-in nem mostrar no painel; é a primeira entrega da wave e a base de todas as outras features.

**Teste independente**: entrar como o organizador A, criar um evento com lotação 2 e preço 100,00 e vê-lo em "Meus eventos" como rascunho; tentar criar outro com data de ontem, com lotação 0 e com preço 0.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** o organizador A logado, **quando** ele cria um evento com nome, data e hora de início no futuro, local, lotação 2 e preço 100,00, **então** o evento é salvo como rascunho e aparece em "Meus eventos" com o status rascunho e o preço exibido como "R$ 100,00" (F02-AC1, R01, R02)
2. **Dado** o formulário de criação, **quando** a data de início é de ontem, **então** aparece "A data de início precisa estar no futuro" e nada é salvo (F02-AC2, R01)
3. **Dado** o formulário de criação, **quando** a lotação é menor que 1 ou o preço é menor ou igual a zero, **então** aparece um erro no campo e nada é salvo (F02-AC3, R01)
4. **Dado** o formulário de criação, **quando** nome ou local ficam vazios, **então** aparece um erro no campo e nada é salvo (R01)

---

### História 2 - Organizador publica e o evento aparece na vitrine (Prioridade: P1)

Na página de gestão de um rascunho, o organizador clica em "Publicar". O evento passa a publicado e aparece na vitrine pública, com nome, data e hora, local e preço; clicar no cartão abre a página do evento. Rascunhos e eventos cancelados nunca aparecem na vitrine.

**Por que esta prioridade**: a vitrine é onde o participante escolhe o que comprar (F03) e de onde a API de parceiros lista os eventos à venda (F04).

**Teste independente**: com um rascunho criado, abrir a vitrine como visitante e não vê-lo; publicá-lo e abrir a vitrine de novo; clicar no cartão e ver a página do evento.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento em rascunho, **quando** um visitante abre a vitrine, **então** o evento não aparece (F02-AC4, R02)
2. **Dado** o mesmo evento, **quando** o organizador clica em "Publicar" e o visitante recarrega a vitrine, **então** o evento aparece com nome, data e hora, local e preço (F02-AC4, R02)
3. **Dado** um evento publicado na vitrine, **quando** o visitante clica no cartão, **então** abre a página do evento com os mesmos dados
4. **Dado** um evento em rascunho, **quando** alguém abre o endereço da página dele na vitrine, **então** vê a página de não encontrado, sem dados do evento (R02)

---

### História 3 - Página de gestão com endereço próprio e edição (Prioridade: P1)

Cada evento tem uma página de gestão com endereço próprio, que reabre o mesmo evento quando acessada diretamente. Nela o organizador vê os dados do evento e as ações conforme o status: "Publicar" enquanto for rascunho, "Editar" enquanto não estiver cancelado e "Cancelar evento" enquanto estiver publicado. Na edição, aumentar a lotação e mudar o preço de um evento publicado são aceitos.

**Por que esta prioridade**: a página de gestão é o lugar onde o check-in (F05) e o painel (F07) vão morar; a edição de preço e lotação é a base de R03, que a F03 e a F07 usam.

**Teste independente**: criar um evento, copiar o endereço da página de gestão, abrir esse endereço numa aba nova e ver o mesmo evento; publicá-lo, editar a lotação de 2 para 3 e o preço de 100,00 para 150,00 e ver os valores novos.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento criado, **quando** o organizador abre diretamente o endereço da página de gestão dele, **então** vê os dados do mesmo evento (F02-AC6, R04)
2. **Dado** um evento publicado de lotação 2 e preço 100,00, **quando** o organizador edita a lotação para 3 e o preço para 150,00, **então** a edição é aceita e a página de gestão e a vitrine mostram os valores novos (F02-AC5, R03)
3. **Dado** um evento em rascunho, **quando** o organizador abre a página de gestão, **então** vê "Publicar" e "Editar", e não vê "Cancelar evento"
4. **Dado** um evento publicado, **quando** o organizador abre a página de gestão, **então** vê "Editar" e "Cancelar evento", e não vê "Publicar"
5. **Dado** a edição de um evento, **quando** a data de início vira ontem, **então** aparece "A data de início precisa estar no futuro" e nada é salvo (F02-AC2, R01)

---

### História 4 - Cada organizador vê só os próprios eventos (Prioridade: P1)

"Meus eventos" lista só os eventos do organizador logado. A página de gestão de um evento não mostra nenhum dado dele (nome, números ou ingressos) a outro organizador, a participante ou a visitante, mesmo pelo endereço direto, e nenhum deles consegue publicar, editar ou cancelar o evento.

**Por que esta prioridade**: R13; as features seguintes (check-in e painel) moram na página de gestão e herdam essa barreira.

**Teste independente**: o organizador A cria um evento e copia o endereço da página de gestão; o organizador B entra, não vê o evento na lista e abre o endereço copiado; o participante da seed abre o mesmo endereço; um visitante abre o mesmo endereço.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento do organizador A, **quando** o organizador B abre "Meus eventos", **então** o evento não aparece (F02-AC7, R13)
2. **Dado** o endereço da página de gestão desse evento, **quando** o organizador B o abre, **então** vê acesso negado ou "não encontrado", sem nenhum dado do evento (F02-AC7, R13)
3. **Dado** o mesmo endereço, **quando** o participante da seed logado o abre, e depois um visitante deslogado, **então** nenhum dos dois vê dado algum do evento (F02-AC8, R13)
4. **Dado** um evento publicado do organizador A, **quando** o organizador B tenta cancelá-lo, editá-lo ou publicá-lo por envio direto, **então** a tentativa é rejeitada e o evento não muda (F02-AC10, R13)

---

### História 5 - Organizador cancela um evento publicado (Prioridade: P1)

Na página de gestão de um evento publicado, o organizador clica em "Cancelar evento" e confirma, depois de ler que a ação é irreversível. O evento passa a cancelado, com o momento do cancelamento registrado, sai da vitrine, não vende mais e não pode ser editado nem republicado. A página passa a mostrar o status cancelado, sem as ações de editar, publicar e cancelar.

**Por que esta prioridade**: R11; a propagação do cancelamento aos ingressos (F06), o check-in de evento cancelado (F05) e a API (F04) partem deste estado.

**Teste independente**: publicar um evento, cancelá-lo pela página de gestão com a confirmação, abrir a vitrine e não vê-lo; voltar à página de gestão e não ver nenhuma ação; tentar editar e publicar por envio direto.

**Cenários de aceite (Acceptance Scenarios)**:

1. **Dado** um evento publicado, **quando** o organizador clica em "Cancelar evento", **então** vê uma confirmação que explica que a ação é irreversível, e o evento só muda depois de confirmar (R11)
2. **Dado** a confirmação, **quando** o organizador confirma, **então** o evento passa a cancelado, sai da vitrine e a página de gestão mostra o status cancelado, sem "Editar", "Publicar" nem "Cancelar evento" (F02-AC9, R11, R02)
3. **Dado** um evento cancelado, **quando** alguém abre pelo endereço direto a página dele na vitrine, **então** vê os dados do evento e o aviso "Evento cancelado", sem área de compra (R11)
4. **Dado** um evento cancelado, **quando** alguém tenta editá-lo, publicá-lo ou cancelá-lo de novo por envio direto, **então** a tentativa é rejeitada e o evento não muda (F02-AC9, R11)
5. **Dado** um evento em rascunho, **quando** o organizador abre a página de gestão, **então** a ação de cancelar não é oferecida, e uma tentativa direta é rejeitada sem alterar o evento

---

### Casos de borda (Edge Cases)

- Preço digitado com vírgula ou ponto e até duas casas (100,00; 100.5; 100): aceito e guardado com precisão de centavos; mais de duas casas ou texto não numérico: erro no campo.
- Lotação com casas decimais ou texto: erro no campo, como lotação menor que 1.
- Endereço de página de gestão de um evento que não existe: "não encontrado", igual ao de um evento de outro organizador, para não revelar quais eventos existem.
- Evento publicado cuja data de início já passou: continua na vitrine (o brief não pede que saia); editá-lo exige uma data no futuro.
- Dois envios de "Publicar" ou de "Cancelar evento" para o mesmo evento: o segundo não muda nada e não gera erro de servidor.
- Sessão expirada ao enviar um formulário da área de organizador: volta para o login, e nada é salvo.
- Vitrine sem nenhum evento à venda: mensagem de que não há eventos à venda, no lugar dos cartões.

## Consome e Provê (Consumes / Provides) *(obrigatória)*

### Consome

| De | O quê | Critério do PRD que o verifica |
|---|---|---|
| F01 | Contas de organizador da seed (organizador A, organizador B, papel) | X-F01-F02-1 |
| F01 | Páginas base: cabeçalho, página inicial e página inicial da área de organizador, protegida pelo papel | X-F01-F02-1 |

### Provê

| O quê | Usado por | Critério do PRD que o verifica |
|---|---|---|
| Evento: id, nome, data e hora de início, local, lotação, preço vigente, status do evento (rascunho, publicado, cancelado), momento do cancelamento e organizador dono | F03, F04, F05, F06, F07 | F02-AC1, F02-AC9, X-F02-F03-1, X-F02-F04-1, X-F02-F06-1 |
| Vitrine com a página de cada evento à venda | F03 | F02-AC4, X-F02-F03-1, X-F02-F03-3 |
| Edição de evento com a validação de lotação (a F03 acrescenta a regra das vagas ocupadas) | F03 | F02-AC5, X-F02-F03-2 |
| Página de gestão do evento, com endereço próprio e acesso restrito ao organizador dono | F05, F07 | F02-AC6, F02-AC7, F02-AC8, X-F02-F05-1, X-F02-F07-1 |

## Requisitos (Requirements) *(obrigatória)*

### Requisitos funcionais (Functional Requirements)

- **FR-001**: O organizador DEVE conseguir criar um evento com nome, data e hora de início, local, lotação e preço (F02-AC1, R01)
- **FR-002**: Nome e local DEVEM ser obrigatórios; a data e hora de início DEVE ser obrigatória e estar no futuro ao criar e ao editar, com a mensagem "A data de início precisa estar no futuro" (F02-AC2, R01)
- **FR-003**: A lotação DEVE ser um inteiro maior ou igual a 1 e o preço, em reais, maior que zero; fora disso, erro no campo e nada é salvo (F02-AC3, R01)
- **FR-004**: Erros de validação DEVEM aparecer ao lado de cada campo, sem perder o que já foi digitado
- **FR-005**: Todo evento DEVE nascer como rascunho, e a ação "Publicar" DEVE torná-lo publicado (F02-AC1, R02)
- **FR-006**: O preço DEVE ser digitado em reais (ex.: 100,00) e exibido como "R$ 100,00" em toda página que o mostra
- **FR-007**: A vitrine pública DEVE listar só os eventos publicados e não cancelados, com nome, data e hora, local e preço, um cartão por evento (F02-AC4, R02)
- **FR-008**: Cada evento à venda DEVE ter uma página na vitrine, aberta pelo cartão; a página de um rascunho ou de um evento inexistente DEVE responder "não encontrado", sem dados do evento; a de um evento cancelado DEVE mostrar os dados do evento e o aviso "Evento cancelado", sem área de compra (R02, R11)
- **FR-009**: A edição de um evento não cancelado DEVE aceitar os cinco campos com as mesmas validações da criação; aumentar a lotação e mudar o preço de um evento publicado DEVEM ser aceitos, e o preço novo passa a ser o preço vigente (F02-AC5, R03)
- **FR-010**: Cada evento DEVE ter uma página de gestão com endereço próprio, que reabre o mesmo evento quando acessada diretamente (F02-AC6, R04)
- **FR-011**: A página de gestão DEVE mostrar os dados do evento e oferecer "Publicar" só enquanto for rascunho, "Editar" só enquanto não estiver cancelado e "Cancelar evento" só enquanto estiver publicado
- **FR-012**: "Cancelar evento" DEVE pedir uma confirmação que explica que a ação é irreversível; confirmado, o evento passa a cancelado, com o momento do cancelamento registrado (F02-AC9, R11)
- **FR-013**: Evento cancelado DEVE sair da vitrine e NÃO DEVE poder ser editado, publicado nem cancelado de novo; a página de gestão mostra o status cancelado, sem essas ações (F02-AC9, R11, R02)
- **FR-014**: Rascunho NÃO DEVE poder ser cancelado: a ação não é oferecida e uma tentativa direta é rejeitada sem alterar o evento
- **FR-015**: Toda ação rejeitada por status (editar, publicar ou cancelar fora do status permitido), inclusive por envio direto, NÃO DEVE alterar o evento
- **FR-016**: "Meus eventos" DEVE listar só os eventos do organizador logado, com nome, data, status (rascunho, publicado, cancelado) e link para a página de gestão, e o botão "Criar evento" (F02-AC7, R13)
- **FR-017**: A página de gestão e as ações de um evento DEVEM ser restritas ao organizador dono: outro organizador, participante e visitante veem acesso negado ou "não encontrado", sem nenhum dado do evento, e não conseguem publicar, editar nem cancelar (F02-AC7, F02-AC8, F02-AC10, R13)
- **FR-018**: A página inicial DEVE passar a ser a vitrine com os eventos à venda, e a página inicial da área de organizador DEVE passar a ser "Meus eventos" (preenchendo as páginas base da F01)

### Entidades principais (Key Entities)

- **Evento**: o que o organizador vende. Nome, data e hora de início, local, lotação, preço vigente (em centavos, exibido em reais), status (rascunho, publicado ou cancelado), momento do cancelamento (vazio até cancelar) e organizador dono (uma conta de papel organizador). O status só anda rascunho → publicado → cancelado.

## Critérios cross-feature (Cross-Feature Criteria) *(obrigatória)*

O X-F01-F02-1 tem a F02 como consumidora e é cobrado no contrato da F02. Os demais têm a F02 como provedora: dependem de uma feature que ainda não existe quando a F02 é avaliada e são cobrados no contrato da feature consumidora, que os executa de ponta a ponta. O contrato da F02 cobra o que ela entrega para eles: o evento com status, preço vigente e momento do cancelamento, a vitrine e a página de gestão restrita ao dono.

| ID | Critério (como no PRD) | Papel desta feature | Como verificar |
|---|---|---|---|
| X-F01-F02-1 | Só uma conta de organizador da seed (F01) alcança a área de organizador e cria eventos (F02); o organizador A e o organizador B da seed veem cada um só os próprios eventos (F01 → F02) (R13) | consome | No contrato da F02: o organizador A cria um evento e o B não o vê; participante e visitante não alcançam "Criar evento" |
| X-F02-F03-1 | Evento publicado (F02) aceita compra na vitrine (F03), e rascunho não aceita; a compra feita depois de uma mudança de preço guarda o preço novo (F02 → F03) (R02, R03) | provê | No contrato da F03 |
| X-F02-F03-2 | Reduzir a lotação de um evento (F02) para menos que as vagas ocupadas pelas compras (F03) é rejeitado; aumentar é aceito e abre vagas na vitrine (F02 → F03) (R03, R05) | provê | No contrato da F03 |
| X-F02-F03-3 | Depois de cancelado (F02), a página do evento na vitrine, aberta pelo endereço direto, não oferece compra (F03), e uma tentativa direta de compra é recusada sem criar ingresso (F02 → F03) (R02, R11) | provê | No contrato da F03 |
| X-F02-F04-1 | Rascunho (F02) não aparece em `GET /api/partner/events` (F04); depois de publicado, aparece com `priceCents` igual ao preço vigente em centavos (ex.: `10000` para R$ 100,00) (F02 → F04) (R02) | provê | No contrato da F04 |
| X-F02-F04-2 | Depois de cancelado (F02), o evento sai de `GET /api/partner/events` e a compra dele pela API (F04) responde `404` com `{"error":"event_not_available"}` (F02 → F04) (R02, R11) | provê | No contrato da F04 |
| X-F02-F05-1 | O check-in (F05) aparece na página de gestão do evento (F02) e só alcança ingressos daquele evento: código de outro evento resulta em `Ingresso inválido para este evento` (F02 → F05) (R04, R10) | provê | No contrato da F05 |
| X-F02-F05-2 | Depois que o organizador cancela o evento (F02), o check-in (F05) de um ingresso confirmado dele resulta em `Evento cancelado`, ou a mensagem aparece no lugar do campo (F02 → F05) (R10, R11) | provê | No contrato da F05 |
| X-F02-F06-1 | O cancelamento feito na página de gestão (F02) dispara a propagação (F06): em até 10 segundos nenhum ingresso do evento continua `confirmed` ou `pending` (F02 → F06) (R11) | provê | No contrato da F06 |
| X-F02-F07-1 | O painel (F07) aparece na página de gestão do evento (F02), e o organizador B, abrindo o endereço da página de gestão de um evento do organizador A, não vê nenhum número do painel (F02 → F07) (R04, R13) | provê | No contrato da F07 |

## Critérios de sucesso (Success Criteria) *(obrigatória)*

### Resultados mensuráveis (Measurable Outcomes)

- **SC-001**: O organizador cria um evento válido em um único envio do formulário e o vê em "Meus eventos" como rascunho.
- **SC-002**: Zero rascunhos e zero eventos cancelados aparecem na vitrine; um evento publicado aparece na primeira recarga depois de publicar.
- **SC-003**: Zero dados de um evento aparecem para outro organizador, participante ou visitante, em qualquer endereço da página de gestão.
- **SC-004**: Toda tentativa de ação fora do status permitido ou por quem não é o dono termina com o evento idêntico ao de antes.
- **SC-005**: O endereço da página de gestão, aberto diretamente, mostra o mesmo evento em 100% das vezes.

## Premissas (Assumptions)

- A F01 está na `main`: contas da seed, sessão, cabeçalho e a barreira da área de organizador por papel.
- As seções de check-in (F05) e painel (F07) são acrescentadas à página de gestão pelas features delas; a F02 não deixa espaço reservado nem botão sem função.
- A regra de que a lotação não fica menor que as vagas ocupadas é da F03, dona das vagas; até lá, qualquer lotação a partir de 1 é aceita na edição.
- A página do evento na vitrine mostra os dados do evento; a área de compra e as vagas disponíveis são acrescentadas pela F03, só para eventos à venda.
- O produto usa um único fuso horário (o brief não trata fusos); "no futuro" é comparado com a hora atual nesse fuso.
- Recarregar a página basta para ver um status novo; não há atualização em tempo real.
- Exclusão de evento, duplicação de evento e despublicação não existem: o brief não os pede.
