# Roteiro de validação: Estorno e cancelamento de ingressos

Cenários para conferir a feature com o produto no ar, com os tempos reais do gateway. Efeitos esperados em [contracts/efeitos.md](contracts/efeitos.md); regras em [data-model.md](data-model.md).

## Pré-requisitos

```bash
npm run subir      # "Produto no ar em http://localhost:3000"
WEB=http://localhost:3000; KEY=catraca-parceiro-demo
sql() { docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "$1"; }
```

No navegador, como organizador A, criar e publicar o evento "Cancela" (lotação 5).

## 1. Vitrine: confirmado, pendente e recusado (F06-AC1, AC2, AC3, X-F03-F06-1)

1. Como participante da seed, comprar três ingressos: `4000000000000002` (esperar "recusado"), `4000000000000001` (esperar "confirmado") e `4000000000000003` (pendente). Anotar a hora da última compra.
2. Antes de 30 s da compra `0003`, cancelar o evento pela página de gestão.
3. Em até 10 s, "Meus ingressos" mostra: recusado, estornado, cancelado.
4. Passados 45 s da compra `0003`: o mesmo (o gateway respondeu e nada mudou).

## 2. API: o passo 12 a 14 do fluxo do avaliador (X-F04-F06-1)

Com a página de gestão de um evento novo aberta, comprar pela API T5 (`4000000000000003`) e T6 (`4000000000000001`); esperar T6 `confirmed`; antes de 30 s da compra de T5, cancelar pela página. Em até 10 s: T6 `refunded` e T5 `cancelled`; passados 45 s da compra de T5: T5 ainda `cancelled`.

```bash
curl -s -H "X-Api-Key: $KEY" $WEB/api/partner/tickets/<ticketId>
```

## 3. Compra logo antes do cancelamento (X-F04-F06-2)

Num evento novo, comprar pela API com `4000000000000001` e cancelar no mesmo segundo (antes da resposta do gateway, que leva de 2 a 5 s). Em até 10 s: `cancelled`; depois de mais 6 s: ainda `cancelled`.

## 4. Nada fica válido (X-F02-F06-1)

```bash
sql "select count(*) from ingressos i join eventos e on e.id = i.evento_id where e.status = 'cancelado' and i.status in ('pending','confirmed')"   # 0
sql "select sum(vagas_ocupadas) from eventos where status = 'cancelado'"                                                                          # 0
```

## 5. Reinício

Com um evento publicado e ingressos confirmados, `npm run derrubar`; subir só o banco (`docker compose -p catraca-banco -f compose.banco.yaml up -d --wait`) e cancelar direto nele (`sql "update eventos set status = 'cancelado', cancelado_em = now() where id = …"`); `npm run subir`; em até 10 s, os ingressos estão `refunded`.

## 6. Gates

```bash
npm run gates
```
