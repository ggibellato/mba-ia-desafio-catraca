# Quickstart: Gestão de eventos

Pré-requisitos: os da F01 (`specs/001-fundacao-contas/quickstart.md`) e o produto no ar com `npm run subir`. `$WEB` = `http://localhost:3000`. As rotas e mensagens estão em [contracts/paginas.md](contracts/paginas.md).

Entrar como organizador A e guardar o cookie:

```bash
curl -s -c /tmp/org-a -o /dev/null -X POST $WEB/entrar \
  -d 'email=organizador.a@catraca.local' -d 'senha=catraca-org-a'
```

Criar um evento para amanhã (rascunho) e guardar o endereço da página de gestão:

```bash
AMANHA=$(date -d tomorrow +%Y-%m-%dT20:00)
curl -s -b /tmp/org-a -i -X POST $WEB/organizador/eventos \
  -d 'nome=Jazz no Porão' --data-urlencode "inicio=$AMANHA" -d 'local=Bar do Zé' \
  -d 'lotacao=2' -d 'preco=100,00' | grep -i '^location'
# location: /organizador/eventos/<id>
```

Conferir a vitrine antes e depois de publicar:

```bash
curl -s $WEB/ | grep -c 'Jazz no Porão'                                 # 0
curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/<id>/publicar
curl -s $WEB/ | grep -o 'R\$ 100,00'                                    # R$ 100,00
```

Isolamento (R13): o organizador B não vê o evento:

```bash
curl -s -c /tmp/org-b -o /dev/null -X POST $WEB/entrar \
  -d 'email=organizador.b@catraca.local' -d 'senha=catraca-org-b'
curl -s -b /tmp/org-b -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/<id>   # 404
```

Cancelar e conferir:

```bash
curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/<id>/cancelar
curl -s $WEB/ | grep -c 'Jazz no Porão'                                 # 0
curl -s $WEB/eventos/<id> | grep -o 'Evento cancelado'                  # Evento cancelado
curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/<id>/publicar   # 409
```

Gates: `npm run gates` (código 0 e os testes da F02 entre os executados).
