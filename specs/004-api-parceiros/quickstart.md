# Roteiro de validação: API de parceiros

Cenários para conferir a feature com o produto no ar, pela linha de comando. Os campos e os códigos esperados estão em [contracts/api-parceiros.md](contracts/api-parceiros.md); as regras de validação, em [data-model.md](data-model.md).

## Pré-requisitos

```bash
npm run subir                      # termina com "Produto no ar em http://localhost:3000"
API=http://localhost:3000
KEY=catraca-parceiro-demo          # README, "Credenciais"
```

Eventos: criar e publicar pela área do organizador A (`organizador.a@catraca.local`), com data no mês seguinte. Os ids vêm da listagem da API.

## 1. Chave (F04-AC4, X-F01-F04-1)

```bash
curl -s -o /dev/null -w "%{http_code}\n" "$API/api/partner/events"                          # 401
curl -s -H "X-Api-Key: errada" "$API/api/partner/events"                                     # {"error":"unauthorized"}
curl -s -H "X-Api-Key: errada" "$API/api/partner/tickets/tkt_1"                              # 401
curl -s -X POST -H "X-Api-Key: errada" -H "Content-Type: application/json" -d '{x' \
  "$API/api/partner/events/evt_1/purchases"                                                  # 401, não 422
```

## 2. Listagem (F04-AC1, X-F02-F04-1)

1. Criar o evento E1 (lotação 2, R$ 100,00) sem publicar; listar: E1 não aparece.
2. Publicar E1; listar: `{"id":"evt_N","name":…,"startsAt":"…-03:00","priceCents":10000,"availableSeats":2}`.

```bash
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"
E1=evt_N
```

## 3. Compra e consulta (F04-AC2, AC3, AC10)

```bash
curl -s -w " %{http_code} %{time_total}s\n" -X POST "$API/api/partner/events/$E1/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}'   # 202 {"ticketId":"tkt_…","code":"…","status":"pending"}
T=tkt_…
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$T"                # pending; em até 5 s, confirmed, checkedIn false
```

A consulta de um ingresso comprado na vitrine (id na tabela `ingressos`) responde com os mesmos cinco campos.

## 4. Vaga compartilhada com a vitrine (X-F03-F04-1)

Em E2 (lotação 2): comprar na vitrine com o participante e o cartão `4000000000000001`; comprar pela API com `4000000000000003`. A listagem mostra E2 com `availableSeats` 0; outra compra pela API responde `409` `{"error":"sold_out"}`; a página de E2 na vitrine mostra `Ingressos esgotados`.

## 5. Recusa e vaga de volta (X-F03-F04-3, F04-AC9)

- Em E3 (lotação 1): compra pela API com `4000000000000002` → `202`; em até 5 s a consulta mostra `declined` e a listagem, `availableSeats` 1.
- Compra com `4000000000000004` → `202` `pending`; ainda `pending` aos 30 s; `declined` passados 45 s.

## 6. Ordem dos erros da compra (F04-AC5, AC6, AC7, X-F02-F04-2)

| Chamada | Esperado |
|---|---|
| `"cardNumber":"123"` num evento publicado | `422` `invalid_request` |
| e-mail `ana@` ou `ana example.com` | `422` |
| sem `buyerEmail` | `422` |
| `-H "Content-Type: text/plain"` com JSON válido | `422` |
| `-d '{x'` | `422` |
| corpo inválido para `evt_999999` | `422` (corpo antes do evento) |
| corpo válido para `evt_999999`, para um rascunho, para `evt_abc` | `404` `event_not_available` |
| corpo válido para um evento cancelado pela página de gestão | `404`, e ele sumiu da listagem |
| corpo válido para um evento sem vaga | `409` `sold_out` |
| `GET /api/partner/tickets/tkt_999999` e `/tickets/qualquer` | `404` `ticket_not_found` |

## 7. Concorrência (X-F03-F04-2)

Num evento novo de lotação 5, `E4`:

```bash
seq 30 | xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST "$API/api/partner/events/$E4/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' | sort | uniq -c
#   5 202
#  25 409
```

Repetir num evento novo, E5. No banco, cada um tem 5 ingressos:

```bash
docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca \
  -c "select evento_id, count(*) from ingressos where canal = 'api' group by evento_id"
```

## 8. Gates

```bash
npm run gates     # passa
```
