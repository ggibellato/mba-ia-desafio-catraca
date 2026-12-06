# Modelo de dados: API de parceiros

A F04 não cria tabela, coluna nem migração. Ela lê três tabelas que já existem e escreve ingressos só pelo núcleo de compra da F03.

## Tabelas lidas

| Tabela | Dona | O que a F04 usa |
|---|---|---|
| `chaves_parceiro` (`db/migracoes/001_contas.sql`) | F01 | `chave` (chave primária): existe ou não |
| `eventos` (`002_eventos.sql`, `003_ingressos.sql`) | F02, F03 | `id`, `nome`, `inicio`, `preco` (centavos), `status`, `lotacao`, `vagas_ocupadas` |
| `ingressos` (`003_ingressos.sql`) | F03 | `id`, `codigo`, `evento_id`, `status`, `checked_in`; na escrita (por `comprar`), `canal = 'api'`, `conta_id` nulo, `email_comprador` |

O `check ((canal = 'vitrine') = (conta_id is not null))` da F03 garante, no banco, que o ingresso da API nunca fica ligado a uma conta.

## Projeções da API

Como cada linha vira o JSON do contrato. Nenhum outro campo sai.

### Evento à venda (`GET /api/partner/events`)

| Campo | Origem | Regra |
|---|---|---|
| `id` | `eventos.id` | `"evt_" + id` |
| `name` | `eventos.nome` | como gravado |
| `startsAt` | `eventos.inicio` | `AAAA-MM-DDTHH:MM:SS-03:00` (`paraIsoComFuso`) |
| `priceCents` | `eventos.preco` | inteiro, já em centavos (preço vigente) |
| `availableSeats` | `lotacao - vagas_ocupadas` | `vagasDisponiveis(evento)`; zero se não houver vaga |

Filtro: `status = 'publicado'` (rascunho e cancelado ficam de fora, R02). Ordem: `inicio`, depois `id`.

### Compra aceita (`POST /api/partner/events/{eventId}/purchases`, `202`)

| Campo | Origem |
|---|---|
| `ticketId` | `"tkt_" + ingressos.id` do ingresso criado |
| `code` | `ingressos.codigo` |
| `status` | sempre `"pending"` (o ingresso nasce pendente, R06) |

### Ingresso (`GET /api/partner/tickets/{ticketId}`, `200`)

| Campo | Origem |
|---|---|
| `ticketId` | `"tkt_" + ingressos.id` |
| `code` | `ingressos.codigo` |
| `eventId` | `"evt_" + ingressos.evento_id` |
| `status` | `ingressos.status`: `pending`, `confirmed`, `declined`, `cancelled` ou `refunded` |
| `checkedIn` | `ingressos.checked_in` (booleano) |

### Erros

Corpo sempre `{"error":"<código>"}`, sem outro campo.

| Status | Código | Quando |
|---|---|---|
| `401` | `unauthorized` | as três rotas, sem chave válida; antes de qualquer outra verificação |
| `422` | `invalid_request` | compra com corpo inválido (regras abaixo); antes de procurar o evento |
| `404` | `event_not_available` | compra de evento inexistente, em rascunho, cancelado ou com id ilegível |
| `409` | `sold_out` | compra sem vaga |
| `404` | `ticket_not_found` | consulta de ingresso inexistente ou com id ilegível |

## Regras de validação do corpo da compra

O corpo é válido quando, nesta ordem:

1. o `Content-Type` tem o tipo de mídia `application/json` (parâmetros como `charset` aceitos);
2. o texto é JSON e é um objeto (não lista, número, texto nem `null`);
3. `buyerEmail` e `cardNumber` existem e são texto;
4. `buyerEmail` casa com `^[^\s@]+@[^\s@]+\.[^\s@]+$` (a regra do cadastro de contas);
5. `cardNumber` casa com `^\d{16}$` (sem espaços).

Campos a mais são ignorados. O número do cartão não é gravado (a F03 guarda só a decisão do gateway) e nunca aparece numa resposta.

## Ids

| Id | Formato aceito | Inválido |
|---|---|---|
| Evento | `^evt_[1-9]\d{0,14}$` | qualquer outro texto: inexistente, sem consultar o banco |
| Ingresso | `^tkt_[1-9]\d{0,14}$` | qualquer outro texto: inexistente, sem consultar o banco |

## Estados

A F04 não muda status. O ingresso da API percorre os mesmos estados que o da vitrine, pelos mesmos donos: nasce `pending` (F03, pela compra); `confirmed` ou `declined` (F03, pelo laço do gateway); `cancelled` ou `refunded` (F06); `checked_in` muda na F05. A consulta mostra o que estiver gravado.
