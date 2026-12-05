# Modelo de dados: Compra na vitrine

Migração nova: `db/migracoes/003_ingressos.sql`. As tabelas da F01 não mudam; a tabela `eventos` da F02 ganha uma coluna.

## Evento (`eventos`): coluna nova

| Coluna | Tipo | Regra | Origem |
|---|---|---|---|
| `vagas_ocupadas` | `integer` | não nulo, padrão `0`; `check (vagas_ocupadas >= 0 and vagas_ocupadas <= lotacao)` | R05, R07, R03 |

Lembrete das colunas da F02 que a F03 lê: `preco` está **em centavos** (`10000` = R$ 100,00) e é o preço vigente; `status` é `rascunho`, `publicado` ou `cancelado`.

**Vagas disponíveis** (calculadas, não guardadas): `0` se `status = 'cancelado'`; senão `lotacao - vagas_ocupadas` (R05).

**Invariante**: `vagas_ocupadas` = número de ingressos do evento com `status in ('pending', 'confirmed')`.

## Ingresso (`ingressos`)

| Coluna | Tipo | Regra | Origem |
|---|---|---|---|
| `id` | `bigint` identidade | chave primária; é o id que a F04 devolve como `ticketId` | — |
| `codigo` | `text` | não nulo, único (índice), 8 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` | R09 |
| `evento_id` | `bigint` | referência a `eventos(id)`, não nulo | R06 |
| `status` | `text` | não nulo, em `pending`, `confirmed`, `declined`, `cancelled`, `refunded`; nasce `pending` | R06, R08, R11 |
| `checked_in` | `boolean` | não nulo, padrão `false`; não é status | R10 |
| `preco_pago` | `integer` | **em centavos**; não nulo, `> 0`; o `eventos.preco` no momento da compra | R03, R12 |
| `canal` | `text` | não nulo, em `vitrine`, `api` | R06 |
| `conta_id` | `bigint` | referência a `contas(id)`; `check ((canal = 'vitrine') = (conta_id is not null))` | R09 |
| `email_comprador` | `text` | não nulo; na vitrine, o e-mail da conta; na API, o `buyerEmail` | R09 |
| `gateway_aprova` | `boolean` | não nulo; a decisão do gateway simulado, tomada na compra | R08 |
| `gateway_responde_em` | `timestamptz` | não nulo; quando a decisão deve ser aplicada | R08, princípio III |
| `criado_em` | `timestamptz` | não nulo, padrão `now()` | — |

Índices: `ingressos (codigo)` único; `ingressos (conta_id, criado_em desc)` para "Meus ingressos"; `ingressos (gateway_responde_em) where status = 'pending'` para o laço; `ingressos (evento_id)` para F05, F06 e F07.

O número do cartão **não** é guardado.

## Transições de status do ingresso

```text
             gateway aprova
  pending ───────────────────> confirmed ──(F06: evento cancelado)──> refunded
     │  └─(F06: evento cancelado)──> cancelled
     │       gateway recusa
     └──────────────────────────> declined
```

| Transição | Quem | Condição (no mesmo `UPDATE`) | Efeito nas vagas, na mesma transação |
|---|---|---|---|
| criar `pending` | compra (F03, F04) | evento `publicado` e `vagas_ocupadas < lotacao` | `+1` |
| `pending` → `confirmed` | laço do gateway | ingresso `pending`; evento não `cancelado` (linha do evento travada antes) | — |
| `pending` → `declined` | laço do gateway | idem | `-1` |
| `pending` → `cancelled` | F06 | evento `cancelado` | `-1` na mesma transação (princípio II; mantém o invariante) |
| `confirmed` → `refunded` | F06 | evento `cancelado` | `-1` na mesma transação (princípio II; mantém o invariante) |

Ordem das travas em toda transação que mexe em evento e ingresso: **primeiro a linha do evento, depois a do ingresso** (research, decisão 3). A F06 segue a mesma ordem.

## Leituras que outras features usam

| Leitura | Condição | Quem usa |
|---|---|---|
| Vagas disponíveis do evento | `eventos.status`, `lotacao`, `vagas_ocupadas` | vitrine (F03), F04 (`availableSeats`), F07 |
| Ingressos da conta | `conta_id = $1`, com o nome do evento | "Meus ingressos" (F03) |
| Ingresso por id | `id = $1` | F04 (`GET /api/partner/tickets/:id`) |
| Ingresso por código no evento | `codigo = $1 and evento_id = $2` | F05 |
| Ingressos do evento por status | `evento_id = $1`, `status`, `preco_pago` | F06, F07 |

## Validação da compra (aplicação)

| Campo do formulário | Regra | Erro |
|---|---|---|
| `cartao` | depois de tirar espaços das pontas, `^\d{16}$` | "O número do cartão precisa ter 16 dígitos" (`422`) |
