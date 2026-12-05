# Quickstart: Compra na vitrine

Pré-requisitos: os da F02 (`specs/002-gestao-eventos/quickstart.md`) e o produto no ar com `npm run subir`. `$WEB` = `http://localhost:3000`. As rotas e mensagens estão em [contracts/paginas.md](contracts/paginas.md).

Sessões do organizador A e do participante da seed:

```bash
curl -s -c /tmp/org-a -o /dev/null -X POST $WEB/entrar -d 'email=organizador.a@catraca.local' -d 'senha=catraca-org-a'
curl -s -c /tmp/part  -o /dev/null -X POST $WEB/entrar -d 'email=participante@catraca.local' -d 'senha=catraca-participante'
```

Criar e publicar um evento de lotação 1 (anote o `<id>` do `location`):

```bash
AMANHA=$(date -d tomorrow +%Y-%m-%dT20:00)
curl -s -b /tmp/org-a -i -X POST $WEB/organizador/eventos \
  -d 'nome=Show Compra' --data-urlencode "inicio=$AMANHA" -d 'local=Bar' -d 'lotacao=1' -d 'preco=100,00' | grep -i '^location'
curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/<id>/publicar
curl -s $WEB/eventos/<id> | grep -o 'Vagas disponíveis: 1'
```

Comprar com o cartão lento (`0003`): a resposta chega na hora e a vaga já está ocupada:

```bash
curl -s -b /tmp/part -o /dev/null -w '%{http_code} %{redirect_url} %{time_total}s\n' \
  -X POST $WEB/eventos/<id>/comprar -d 'cartao=4000000000000003'      # 303 .../meus-ingressos  <2s
curl -s -b /tmp/part $WEB/meus-ingressos | grep -o 'pendente'           # pendente
curl -s $WEB/eventos/<id> | grep -o 'Ingressos esgotados'               # Ingressos esgotados
curl -s -b /tmp/part -o /dev/null -w '%{http_code}\n' \
  -X POST $WEB/eventos/<id>/comprar -d 'cartao=4000000000000001'      # 409
```

Cartão inválido e lotação abaixo das vagas ocupadas:

```bash
curl -s -b /tmp/part -X POST $WEB/eventos/<id>/comprar -d 'cartao=400000000000001' \
  | grep -o 'O número do cartão precisa ter 16 dígitos'
curl -s -b /tmp/org-a -X POST $WEB/organizador/eventos/<id>/editar \
  -d 'nome=Show Compra' --data-urlencode "inicio=$AMANHA" -d 'local=Bar' -d 'lotacao=0' -d 'preco=100,00' \
  | grep -o 'A lotação precisa ser um número inteiro maior ou igual a 1'
```

(Para ver "A lotação não pode ser menor que as vagas ocupadas (N)", use um evento de lotação 3 com 2 compras `0003` e edite para 1.)

Depois de 30 a 40 segundos, o ingresso fica confirmado:

```bash
sleep 40; curl -s -b /tmp/part $WEB/meus-ingressos | grep -o 'confirmado'
```

Com o cartão `0002`, num evento novo de lotação 1: recusado em até 5 segundos e a vaga volta:

```bash
curl -s -b /tmp/part -o /dev/null -X POST $WEB/eventos/<id2>/comprar -d 'cartao=4000000000000002'
sleep 5; curl -s $WEB/eventos/<id2> | grep -o 'Vagas disponíveis: 1'
```

Banco: `docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "select codigo, status, preco_pago from ingressos"`.

Gates: `npm run gates` (código 0 e os testes da F03 entre os executados, inclusive o de concorrência).
