# Pesquisa: Estorno e cancelamento de ingressos

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Nenhuma dependência nova e nenhuma migração: os status `cancelled` e `refunded` existem desde a F03, e `eventos.status`, `eventos.cancelado_em` e `eventos.vagas_ocupadas` também.

## 1. A propagação é derivada do banco, sem tabela de tarefas

- **Decisão**: "há propagação a fazer" é um fato do próprio banco: um evento `cancelado` com algum ingresso `pending` ou `confirmed`. Nenhuma tabela nova, nenhuma marca no evento.
- **Porquê**: o princípio III da constitution pede que o trabalho depois da resposta fique no banco e seja executado por um laço no processo; aqui o que falta já está escrito no estado dos ingressos. Um reinício não perde nada (FR-007), e não há o que limpar depois: quando o último ingresso sai de `pending`/`confirmed`, o evento deixa de ser candidato. É o mesmo raciocínio da resposta do gateway na F03 (a decisão mora no ingresso).
- **Alternativas**: tabela `propagacoes` preenchida pelo cancelamento (exigiria mudar o código da F02, recusado na decisão da wave, e uma migração); marca `propagado_em` no evento (migração, e uma segunda fonte de verdade para o mesmo fato).

## 2. Um evento por transação, com um `UPDATE` só para todos os ingressos

- **Decisão**: `propagarCancelamento(pool, eventoId)` (`src/cancelamento/propagacao.ts`), numa transação (`emTransacao`):
  1. `select id from eventos where id = $1 and status = 'cancelado' for update`;
  2. `update ingressos set status = case status when 'confirmed' then 'refunded' else 'cancelled' end where evento_id = $1 and status in ('pending', 'confirmed')` → `n` linhas;
  3. `update eventos set vagas_ocupadas = vagas_ocupadas - $2 where id = $1` com `n`.
- **Porquê**:
  - **Ordem de travas evento → ingresso**, a mesma da compra, do laço do gateway e do check-in (F05). Com o evento travado, o laço do gateway (que trava o evento antes de aplicar uma resposta) e o check-in (`for share`) esperam; quando voltam, veem o evento cancelado e os ingressos já fora de `pending`/`confirmed`. A resposta tardia nunca muda um ingresso propagado (FR-005), e o check-in de evento cancelado dá `Evento cancelado`.
  - **O `where status in (…)`** é o `UPDATE` condicional decidido na wave: `declined`, `cancelled` e `refunded` nunca são tocados (FR-003); rodar de novo não muda nada; dois processos propagando o mesmo evento esperam a trava do evento, e o segundo muda zero linhas e devolve zero vagas (FR-008).
  - **Vagas no mesmo passo** (princípio II; FR-006): `n` é exatamente o número de ingressos que saíram de `pending`/`confirmed`, então o invariante `vagas_ocupadas` = pendentes + confirmados continua valendo (fica zero).
  - **Um comando para todos os ingressos**: centenas de ingressos mudam num único `UPDATE` (FR-009, SC-005), sem laço por ingresso.
  - **`checked_in` não é tocado** (FR-004): o `UPDATE` só escreve `status`.
- **Alternativas**: um `UPDATE` por ingresso, como o laço do gateway (mais lento e mais transações; o gateway precisa disso porque cada ingresso tem a sua hora, a propagação não); `for update` nos ingressos antes (desnecessário: o `UPDATE` já trava as linhas que muda).

## 3. O laço da propagação

- **Decisão**: `propagarCancelamentosPendentes(pool)` faz uma volta: `select distinct e.id from eventos e join ingressos i on i.evento_id = e.id where e.status = 'cancelado' and i.status in ('pending', 'confirmed') limit 50` e chama `propagarCancelamento` para cada um; uma falha num evento é registrada e não interrompe os outros. `iniciarLacoDaPropagacao(pool, { intervaloMs = 1000, aoFalhar })` roda a primeira volta na hora e depois uma a cada `intervaloMs`, e devolve `parar()`.
- **Porquê**:
  - **1 segundo** deixa folga grande nos 10 s de R11 (enunciado, "Cancelamento") e custa uma consulta por segundo; com o índice `ingressos (evento_id)` da F03 e a junção por evento cancelado, ela é barata nesta escala.
  - **Primeira volta imediata**: depois de um reinício, a propagação pendente é concluída no primeiro segundo (FR-007, SC-004).
  - **Mesmo formato do laço do gateway** (F03): quem lê um entende o outro. O mecanismo de repetir (agendar, não sobrepor voltas, parar esperando a volta atual) é extraído para `src/banco/laco-periodico.ts` (`iniciarLacoPeriodico(volta, { intervaloMs, aoFalhar })`), usado pelos dois laços, em vez de copiado. O laço do gateway passa a chamá-lo sem mudar de comportamento.
- **Alternativas**: estender o laço do gateway para também propagar (mistura duas responsabilidades e mexe na fronteira da F03); `LISTEN/NOTIFY` do PostgreSQL disparado pelo cancelamento (exige mudar a F02 e não cobre o reinício sozinho); copiar o laço do gateway (duplicação do mecanismo de agendamento).

## 4. Onde o laço é ligado

- **Decisão**: `src/servidor.ts` inicia o laço da propagação junto com o do gateway, depois de migrar e da seed, e o para antes de fechar o pool, no `SIGTERM`/`SIGINT`. `subirApp` (`tests/ponta-a-ponta/apoio-http.ts`) também o inicia e para, com `intervaloMs` 200 para os testes de ponta a ponta andarem rápido.
- **Porquê**: decisão da wave: só a F06 mexe nesses dois arquivos. Um processo só serve páginas, API e laços (princípio V).

## 5. Nada muda nas páginas nem na API

- **Decisão**: nenhuma rota, view nem resposta nova. "Meus ingressos" já mostra os rótulos "estornado" e "cancelado" (F03, `src/ingressos/status.ts`), e a consulta da API já devolve o status gravado (F04).
- **Porquê**: decisão da wave (a F06 não muda páginas); FR-010 é cumprido pelo que já existe, e os testes de ponta a ponta o provam.

## 6. Testes

- **Integração** (Postgres real):
  - `propagarCancelamento`: confirmados → `refunded`, pendentes → `cancelled`, `declined` intacto, `checked_in` intacto, `vagas_ocupadas` zero e o invariante; rodar de novo não muda nada; evento não cancelado não é tocado;
  - **300 ingressos** num evento cancelado → todos mudam numa volta, em menos de 10 s (SC-005);
  - **dois `propagarCancelamento` simultâneos** do mesmo evento → cada ingresso muda uma vez e `vagas_ocupadas` termina zero, não negativo (FR-008);
  - **resposta do gateway depois**: ingresso pendente com `gateway_responde_em` vencido num evento cancelado e propagado → `aplicarRespostasVencidas` não muda nada (FR-005);
  - **reinício**: com eventos cancelados e ingressos ainda `pending`/`confirmed` no banco, um laço novo os conclui na primeira volta (FR-007);
  - **o laço extraído**: o laço do gateway continua passando nos testes da F03 sem mudança (regressão).
- **Ponta a ponta por HTTP** (fator 0,1 no gateway; propagação a cada 200 ms):
  - vitrine: confirmado e pendente (`0003`) → cancelar pela rota de gestão → "estornado" e "cancelado" em "Meus ingressos" em até 10 s; recusado (`0002`) continua "recusado"; depois do tempo do gateway, nada muda (F06-AC1, AC2, AC3, X-F03-F06-1);
  - API: T5 (`0003`) e T6 (`0001`, confirmado) → cancelar → `cancelled` e `refunded` em até 10 s, e T5 ainda `cancelled` depois do tempo do gateway (X-F04-F06-1); compra `0001` e cancelamento imediato → `cancelled` e continua (X-F04-F06-2);
  - nenhum ingresso `confirmed`/`pending` 10 s depois (X-F02-F06-1).
- **Provas por mutação** (na implementação): sem o `- n` nas vagas, o teste do invariante reprova; sem o `status in (…)`, o teste do recusado reprova; sem o laço em `subirApp`, os testes de ponta a ponta reprovam por tempo.
