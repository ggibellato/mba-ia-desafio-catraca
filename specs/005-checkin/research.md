# Pesquisa: Check-in

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Nenhuma dependência nova e nenhuma migração: o ingresso já tem `checked_in` (F03) e o evento já tem `status` (F02).

## 1. O núcleo do check-in num módulo próprio, `src/checkin/`

- **Decisão**: `src/checkin/checkin.ts` com `fazerCheckin(pool, eventoId, codigoDigitado)` → `ResultadoDoCheckin` (`"invalido" | "evento_cancelado" | "nao_confirmado" | "ja_utilizado" | "liberado"`), sem HTTP; `src/checkin/mensagens.ts` com o texto exato de cada resultado (R10). A rota e a página só traduzem.
- **Porquê**: decisão da wave paralela (pasta própria; tabela de colisões da Etapa 10). Um núcleo sem HTTP é testável contra o banco real, como `comprar()` na F03, e a F07 pode reaproveitar as mensagens se precisar.
- **Alternativas**: acrescentar ao módulo `src/ingressos/` da F03 (mais chance de conflito com a F06, que também mexe em ingresso); lógica dentro da rota (não testável sem HTTP).

## 2. A ordem de R10 numa transação, com o evento travado primeiro

- **Decisão**: `fazerCheckin`, numa transação (`emTransacao`, `src/banco/transacao.ts`):
  1. normaliza o código (decisão 3);
  2. `select status from eventos where id = $1 for share` — trava o evento contra escrita;
  3. `select id, status, checked_in from ingressos where evento_id = $1 and codigo = $2`;
  4. decide na ordem de R10: sem ingresso → `invalido`; evento `cancelado` → `evento_cancelado`; status ≠ `confirmed` → `nao_confirmado`; `checked_in` → `ja_utilizado`;
  5. senão, `update ingressos set checked_in = true where id = $1 and status = 'confirmed' and not checked_in`; uma linha → `liberado`; zero → `ja_utilizado`.
- **Porquê**:
  - **Evento antes do ingresso**: é a ordem de travas da F03 (compra e laço do gateway), seguida também pela F06 (tabela de colisões). O `for share` conflita com o `update` do cancelamento (F02) e com o `for update` do laço do gateway e da propagação: enquanto o check-in decide, o evento não muda de status nem o ingresso muda de `pending` para `confirmed`. Check-in e cancelamento simultâneos nunca resultam em `Entrada liberada` num evento já cancelado (spec, Casos de borda).
  - **Dois check-ins simultâneos**: `for share` é compartilhado, então os dois passam do passo 2; os dois veem `checked_in` falso no passo 3; no passo 5, o segundo `update` espera a trava de linha do primeiro e, ao reavaliar o `where`, vê `checked_in` verdadeiro e muda zero linhas → `ja_utilizado` (FR-004, SC-002). É o `UPDATE` condicional decidido para a wave.
  - **"Evento cancelado" pelo status do evento**, não do ingresso (FR-005): vale do instante do cancelamento, antes de a F06 propagar.
  - **Ingresso de outro evento**: a busca do passo 3 é por `evento_id` **e** `codigo`; o código de outro evento simplesmente não é achado, e nada dele é lido (FR-009).
- **Alternativas**: um único `update … from eventos` com todas as condições (decide `liberado` num comando, mas não diz qual das quatro situações falhou, e a mensagem precisa dela); `select … for update` no ingresso antes de decidir (correto, mas mais travas que o necessário: só o caso `liberado` escreve).

## 3. Código normalizado antes de procurar

- **Decisão**: `normalizarCodigo(texto)` = `texto.trim().toUpperCase()` (`src/checkin/checkin.ts`). Vazio, ou fora do alfabeto do código, simplesmente não é achado → `invalido`.
- **Porquê**: Esclarecimentos da spec. O alfabeto do código (F03, `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) só tem maiúsculas e dígitos sem ambíguos, então maiúsculas não criam colisão.
- **Alternativas**: código exato (recusado nos Esclarecimentos).

## 4. A rota fica na área do organizador, junto da página de gestão

- **Decisão**: `POST /organizador/eventos/:id/checkin` em `src/eventos/rotas-organizador.ts`, com o mesmo `eventoDoPedido` das outras ações (evento de outro organizador ou inexistente → `404` "Página não encontrada"; R13). A barreira da área (`exigirOrganizador`) já cobre visitante (`303` `/entrar`) e participante (`403`). A tabela `STATUS_QUE_PERMITEM` (`src/eventos/acoes.ts`) ganha `checkin: ["publicado", "cancelado"]`: a mesma fonte decide se o campo aparece na página e se a rota aceita (rascunho → `409` com a página, como as outras ações). A rota chama `fazerCheckin` e responde `200` com a página de gestão, a mensagem logo abaixo do campo e o campo vazio.
- **Porquê**: a página de gestão é da F05 na wave (tabela de colisões); a rota precisa da mesma barreira de dono e da mesma renderização (`gestao(...)`) das outras ações, que moram nesse arquivo. Pôr a rota em `src/checkin/` exigiria duplicar a renderização da página ou exportar o fechamento. As cinco mensagens são resultados normais, não erros: `200` em todos.
- **Alternativas**: rota em `src/checkin/rotas.ts` registrada na área do organizador (duplicaria `gestao` e `eventoDoPedido`); `303` de volta para a página com a mensagem num parâmetro de endereço (a mensagem sumiria ao recarregar e apareceria no histórico).

## 5. Página de gestão

- **Decisão**: em `views/organizador/evento.eta`, quando `acoes.checkin`: um formulário `POST /organizador/eventos/:id/checkin` com o campo `codigo` (rótulo "Código do ingresso", `autocomplete="off"`, `autofocus` depois de um check-in) e o botão "Fazer check-in"; logo abaixo, se houver, a mensagem num `<p class="checkin" role="status">`. O campo sempre volta vazio. Em evento cancelado o campo continua (Esclarecimentos), e o aviso "Evento cancelado" do topo também.
- **Porquê**: FR-001, FR-006, FR-007; o leitor de tela anuncia a mensagem (`role="status"`), o que importa na porta.

## 6. Testes

- **Unidade**: `normalizarCodigo`; as mensagens exatas de cada resultado.
- **Integração** (Postgres real): `fazerCheckin` em cada caso de R10, na ordem (inclusive código de outro evento, evento cancelado com ingresso confirmado e com ingresso de outro evento, pendente, recusado, já utilizado); só `liberado` muda `checked_in`, e nenhum caso muda `status`; **dois check-ins simultâneos** do mesmo código → um `liberado` e um `ja_utilizado`, repetido em vários ingressos; **check-in × cancelamento**, de forma determinística: um cancelamento aberto e ainda sem commit faz o check-in esperar; depois do commit o resultado é `evento_cancelado` (sem o `for share`, sairia `liberado`).
- **Ponta a ponta por HTTP**: o campo na página de gestão (publicado e cancelado; ausente em rascunho); as cinco mensagens pela página; ingresso da vitrine e da API (consulta da API com `checkedIn` `true`); código em minúsculas com espaços; organizador B, participante e visitante.
- **Prova por mutação** (na implementação): tirar o `and not checked_in` do `update` faz o teste de simultaneidade reprovar; inverter a ordem "evento cancelado" × "inválido" faz reprovar o caso F05-AC7.
