# Contrato da feature: F05 — Check-in

**Feature no PRD**: F05, em `docs/PRD.md` | **Spec**: `specs/005-checkin/spec.md` | **Plano**: `specs/005-checkin/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre. Um navegador para os itens marcados "no navegador".
- **Dados**: a seed (organizador A, organizador B, participante e chave de parceiro), com os valores das seções "Credenciais" e "Endereços" do README. Nenhum evento nem ingresso além dos criados nos itens.
- **Endereços e variáveis**: `$WEB` = `http://localhost:3000` e `$KEY` = a chave de parceiro, como no README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado; `$AMANHA` = `$(date -d tomorrow +%Y-%m-%dT20:00)` (no macOS, `date -v+1d` com o mesmo formato).
- **Sessões por `curl`**: primeiro `rm -f /tmp/org-a /tmp/org-b /tmp/part` (cookies de avaliações anteriores invalidam as sessões novas); depois `curl -s -o /dev/null -c /tmp/<arquivo> -X POST $WEB/entrar -d 'email=<e-mail>&senha=<senha>'` para `/tmp/org-a` (organizador A), `/tmp/org-b` (organizador B) e `/tmp/part` (participante da seed), com as credenciais do README; depois, `-b /tmp/<arquivo>` em cada chamada.
- **Funções de apoio** (no mesmo terminal, na raiz do clone, depois das sessões):
  - `sql() { docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "$1"; }`;
  - `criar() { curl -s -b /tmp/$1 -o /dev/null -w '%{redirect_url}' -X POST $WEB/organizador/eventos -d "nome=$2&local=Bar Teste&lotacao=$3&preco=50,00" --data-urlencode "inicio=$AMANHA" | grep -oE '[0-9]+$'; }` (sessão do organizador, nome, lotação) devolve o id do evento criado em rascunho;
  - `publicar() { curl -s -b /tmp/$1 -o /dev/null -X POST $WEB/organizador/eventos/$2/publicar; }` e `cancelar() { curl -s -b /tmp/$1 -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$2/cancelar; }` (sessão, evento);
  - `vitrine() { curl -s -b /tmp/part -o /dev/null -w '%{http_code}\n' -X POST $WEB/eventos/$1/comprar -d "cartao=$2"; }` (evento, cartão) compra como o participante da seed;
  - `api() { curl -s -X POST "$WEB/api/partner/events/evt_$1/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d "{\"buyerEmail\":\"porta@example.com\",\"cardNumber\":\"$2\"}" | grep -oE 'tkt_[0-9]+'; }` (evento, cartão) compra pela API e devolve o `ticketId`;
  - `codigo() { sql "select codigo from ingressos where evento_id = $1 order by id desc limit 1"; }` devolve o código do ingresso mais recente do evento;
  - `esperar() { for i in $(seq 1 10); do [ "$(sql "select status from ingressos where codigo = '$1'")" = "$2" ] && break; sleep 1; done; sql "select status from ingressos where codigo = '$1'"; }` (código, status esperado);
  - `checkin() { curl -s -b /tmp/$1 -w '\n%{http_code}\n' -X POST $WEB/organizador/eventos/$2/checkin --data-urlencode "codigo=$3" | grep -oE '<p class="checkin"[^>]*>[^<]*|^[0-9]{3}$' | sed 's/.*>//'; }` (sessão, evento, código) mostra a mensagem do check-in e o status HTTP.
- **Estado inicial**: nenhum container cujo nome começa com `catraca` (`docker ps -a --filter name=catraca -q` vazio) e nenhum volume `catraca-banco_dados`; se algum existir, registrar no relatório antes de começar. Os itens rodam na ordem.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT`, depois `npm run subir`; as sessões e as funções dos pré-requisitos | Subida com código 0 e `Produto no ar em http://localhost:3000`; `sql "select count(*) from ingressos"` → `0` |
| C2 | `E=$(criar org-a 'Show Porta' 10); publicar org-a $E; R=$(criar org-a 'Show Rascunho' 5)`; `curl -s -b /tmp/org-a $WEB/organizador/eventos/$E \| grep -cE 'Código do ingresso\|Fazer check-in'`; o mesmo para `$R`. No navegador, como organizador A, abrir a página de gestão de `Show Porta` | `2` para `$E` e `0` para o rascunho `$R`; no navegador, o campo "Código do ingresso" e o botão "Fazer check-in" aparecem na página de gestão |
| C3 | `vitrine $E 4000000000000001`; `C1=$(codigo $E)`; `esperar $C1 confirmed`; `checkin org-a $E $C1`; `sql "select status, checked_in from ingressos where codigo = '$C1'"` | A compra responde `303`; o ingresso fica `confirmed`; o check-in mostra `Entrada liberada` e `200`; a consulta → `confirmed\|t` |
| C4 | `checkin org-a $E $C1` | `Ingresso já utilizado` e `200` |
| C5 | `vitrine $E 4000000000000003`; `C2=$(codigo $E)`; `checkin org-a $E $C2`; `sql "select status, checked_in from ingressos where codigo = '$C2'"` | `Ingresso não confirmado`; a consulta → `pending\|f` |
| C6 | `T6=$(api $E 4000000000000001)`; `C6=$(codigo $E)`; `esperar $C6 confirmed`; `checkin org-a $E " $(echo $C6 \| tr A-Z a-z) "`; `curl -s -H "X-Api-Key: $KEY" $WEB/api/partner/tickets/$T6` | O check-in, com o código em minúsculas e espaços em volta, mostra `Entrada liberada`; a consulta da API traz `"status":"confirmed"` e `"checkedIn":true` |
| C7 | `T7=$(api $E 4000000000000004)`; `C7=$(codigo $E)`; `checkin org-a $E $C7`; `curl -s -H "X-Api-Key: $KEY" $WEB/api/partner/tickets/$T7` | `Ingresso não confirmado`; a consulta traz `"status":"pending"` e `"checkedIn":false` |
| C8 | `vitrine $E 4000000000000002`; `C8=$(codigo $E)`; `esperar $C8 declined`; `checkin org-a $E $C8` | O ingresso fica `declined`; o check-in mostra `Ingresso não confirmado` |
| C9 | `checkin org-a $E ZZZZZZZZ` | `Ingresso inválido para este evento` e `200` |
| C10 | Outro evento do A: `F=$(criar org-a 'Show Vizinho' 5); publicar org-a $F; vitrine $F 4000000000000001; CF=$(codigo $F); esperar $CF confirmed`. Evento do B: `G=$(criar org-b 'Show do B' 5); publicar org-b $G; api $G 4000000000000001 >/dev/null; CG=$(codigo $G)`. Depois `checkin org-a $E $CF`, `checkin org-a $E $CG` e `curl -s -b /tmp/org-a -X POST $WEB/organizador/eventos/$E/checkin --data-urlencode "codigo=$CG" \| grep -cE 'Show do B\|Show Vizinho'` | Os dois check-ins mostram `Ingresso inválido para este evento`; o `grep` dá `0`; `sql "select checked_in from ingressos where codigo in ('$CF','$CG')"` → `f` nas duas linhas |
| C11 | Simultâneos: `vitrine $E 4000000000000001; CS=$(codigo $E); esperar $CS confirmed`; `checkin org-a $E $CS & checkin org-a $E $CS & wait` | Uma saída `Entrada liberada` e a outra `Ingresso já utilizado` (as duas com `200`); `sql "select checked_in from ingressos where codigo = '$CS'"` → `t` |
| C12 | Evento cancelado: `H=$(criar org-a 'Show Cancelado' 5); publicar org-a $H; vitrine $H 4000000000000001; CH=$(codigo $H); esperar $CH confirmed`; `cancelar org-a $H`; logo em seguida `checkin org-a $H $CH`; `curl -s -b /tmp/org-a $WEB/organizador/eventos/$H \| grep -c 'Fazer check-in'`; `checkin org-a $H $CF`. No navegador, como organizador A, abrir a página de gestão de `Show Cancelado`, informar o código `$CH` e "Fazer check-in" | O cancelamento responde `303`; o check-in de `$CH` mostra `Evento cancelado`; o `grep` dá `1` (o campo continua); o código de outro evento (`$CF`) mostra `Ingresso inválido para este evento`; no navegador, `Evento cancelado` aparece logo abaixo do campo, que fica vazio; `sql "select checked_in from ingressos where codigo = '$CH'"` → `f` |
| C13 | Acesso, com um confirmado ainda sem check-in: `vitrine $E 4000000000000001; CX=$(codigo $E); esperar $CX confirmed`; `curl -s -b /tmp/org-b -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$E/checkin --data-urlencode "codigo=$CX"`; o mesmo com `-b /tmp/part`, sem cookie (com `-w '%{http_code} %{redirect_url}\n'`) e, como A, no rascunho: `checkin org-a $R $CX` | `404` (organizador B), `403` (participante), `303 http://localhost:3000/entrar` (visitante), `409` (rascunho); `sql "select checked_in from ingressos where codigo = '$CX'"` → `f` |
| C14 | `npm run gates; echo "saída=$?"` | A saída mostra a checagem de tipos, o lint e os testes, com `N passed` (N maior que os 324 de antes da F05, incluindo os testes de check-in simultâneo e de check-in × cancelamento) e nenhum `failed`; `saída=0` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F05-AC1 | C3, C6 |
| F05-AC2 | C4, C11 |
| F05-AC3 | C5, C7, C8 |
| F05-AC4 | C9 |
| F05-AC5 | C10 |
| F05-AC6 | C12 |
| F05-AC7 | C12 |
| X-F02-F05-1 | C2, C10 |
| X-F02-F05-2 | C12 |
| X-F03-F05-1 | C3, C5 |
| X-F04-F05-1 | C6, C7 |
| X-F05-F07-1 | Cobrado no contrato da F07; aqui, o que ele precisa: C3 (`checked_in` verdadeiro e status `confirmed` depois de `Entrada liberada`) |
| R04 | C2 |
| R09 | C3 |
| R10 | C3 a C12 |
| R11 | C12 |
| R13 | C13 |

Itens que cobrem a spec sem critério próprio no PRD: C6 com o código normalizado (Esclarecimentos), C11 (dois check-ins simultâneos), C13 (R13 no check-in e rascunho) e C14 (gates).
