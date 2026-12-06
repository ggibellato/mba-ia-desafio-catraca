# Contrato de interface: API de parceiros

O contrato é fixo e vem do brief, sem alteração (enunciado, "API de parceiros (contrato fixo)"). A primeira seção o reproduz ao pé da letra; a segunda registra só o que o brief deixa à implementação, sem mudar nada da primeira.

## 1. Contrato fixo (copiado do brief)

A API de parceiros tem contrato fixo porque o avaliador conversa com ela pela linha de comando. Toda rota exige o cabeçalho `X-Api-Key` com a chave de parceiro documentada no README; sem ele, ou com chave inválida, a resposta é `401` com `{"error":"unauthorized"}`. Os IDs são strings, no formato que você escolher.

Eventos à venda (publicados e não cancelados), com `availableSeats` igual às vagas disponíveis de R05:

```
GET /api/partner/events

200
[
  {
    "id": "evt_8f2k",
    "name": "Jazz no Porão",
    "startsAt": "2026-12-05T21:00:00-03:00",
    "priceCents": 10000,
    "availableSeats": 2
  }
]
```

Compra de um ingresso:

```
POST /api/partner/events/{eventId}/purchases
Content-Type: application/json

{ "buyerEmail": "ana@example.com", "cardNumber": "4000000000000001" }

202
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "status": "pending" }
```

Depois da chave, os erros da compra são verificados nesta ordem: corpo inválido (campo faltando, e-mail mal formado ou cartão sem 16 dígitos) responde `422` com `{"error":"invalid_request"}`; evento inexistente, em rascunho ou cancelado responde `404` com `{"error":"event_not_available"}`; falta de vaga responde `409` com `{"error":"sold_out"}`.

Consulta de um ingresso, de qualquer canal de venda:

```
GET /api/partner/tickets/{ticketId}

200
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "eventId": "evt_8f2k", "status": "confirmed", "checkedIn": false }
```

Ingresso inexistente responde `404` com `{"error":"ticket_not_found"}`. Compras pela API não ficam vinculadas a contas de participante, mas valem para lotação, painel, check-in e cancelamento exatamente como as da vitrine.

## 2. O que esta implementação decide dentro do contrato

| Ponto deixado em aberto | Decisão | Onde |
|---|---|---|
| Endereço (`$API`) | o mesmo do produto: `http://localhost:3000` | README, "Endereços" |
| Chave (`$KEY`) | `catraca-parceiro-demo`, criada pela seed | README, "Credenciais" |
| Formato dos ids | `evt_<número>` e `tkt_<número>`, sem zero à esquerda; outro texto é inexistente | spec, Esclarecimentos; [research.md](../research.md) decisão 5 |
| `startsAt` | fuso fixo `-03:00`, segundos incluídos | [research.md](../research.md) decisão 7 |
| Corpo ilegível (sem `Content-Type: application/json`, outro tipo, JSON quebrado, vazio, não objeto, campo que não é texto) | é corpo inválido: `422` `invalid_request` | spec, Esclarecimentos; [research.md](../research.md) decisão 3 |
| E-mail mal formado | fora de `^[^\s@]+@[^\s@]+\.[^\s@]+$` (a regra do cadastro) | spec, Esclarecimentos |
| Cartão sem 16 dígitos | fora de `^\d{16}$`; espaços contam como inválidos | spec, FR-008 |
| Campos a mais no corpo | ignorados | spec, Casos de borda |
| Evento publicado sem vaga | continua na listagem com `availableSeats` `0` | spec, Casos de borda |
| Ordem da listagem | início do evento, depois id (a da vitrine) | spec, Premissas |
| Rotas fora das três | `404` JSON padrão do framework; o contrato não as define | [research.md](../research.md) decisão 9 |

Nenhuma resposta tem campo além dos mostrados na seção 1, e toda resposta é JSON.
