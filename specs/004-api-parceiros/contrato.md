# Contrato da feature: F04 — API de parceiros

**Feature no PRD**: F04, em `docs/PRD.md` | **Spec**: `specs/004-api-parceiros/spec.md` | **Plano**: `specs/004-api-parceiros/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre. Os itens rodam por `curl` num terminal; não há interface na API.
- **Dados**: a seed (organizador A, organizador B, participante e chave de parceiro), com os valores da seção "Credenciais" do README. Nenhum evento nem ingresso além dos criados nos itens.
- **Configuração**: nenhuma chave nem modo de pagamento: o clone não tem `.env`, e o terminal da subida não tem variável com `GATEWAY` (`env | grep -c GATEWAY` → `0`).
- **Endereços e variáveis**: `$WEB` e `$API` como na seção "Endereços" do README (`http://localhost:3000` os dois); `$KEY` = a chave de parceiro da seção "Credenciais" do README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado; `$AMANHA` = `$(date -d tomorrow +%Y-%m-%dT20:00)` (no macOS, `date -v+1d` com o mesmo formato).
- **Sessões por `curl`**: `curl -s -o /dev/null -c /tmp/<arquivo> -X POST $WEB/entrar -d 'email=<e-mail>&senha=<senha>'` para `/tmp/org-a` (organizador A) e `/tmp/part` (participante da seed), com as credenciais do README; depois, `-b /tmp/<arquivo>` em cada chamada.
- **Funções de apoio** (no mesmo terminal, na raiz do clone, depois das sessões):
  - `sql() { docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "$1"; }`;
  - `criar() { curl -s -b /tmp/org-a -o /dev/null -w '%{redirect_url}' -X POST $WEB/organizador/eventos -d "nome=$1&local=Bar Teste&lotacao=$2&preco=$3" --data-urlencode "inicio=$AMANHA" | grep -oE '[0-9]+$'; }` devolve o número do evento criado em rascunho (o da área do organizador);
  - `publicar() { curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/$1/publicar; }` e `cancelar() { curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$1/cancelar; }`;
  - `editar() { curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$1/editar -d "nome=$2&local=Bar Teste&lotacao=$3&preco=$4" --data-urlencode "inicio=$AMANHA"; }` (evento, nome, lotação, preço);
  - `api() { curl -s -w '\n%{http_code}\n' -H "X-Api-Key: $KEY" "$API$1"; }` (caminho) mostra o corpo e o status;
  - `compra() { curl -s -w '\n%{http_code} %{time_total}s\n' -X POST "$API/api/partner/events/$1/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d "{\"buyerEmail\":\"$2\",\"cardNumber\":\"$3\"}"; }` (id do evento na API, e-mail, cartão);
  - `evt() { curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const e=JSON.parse(s).find(x=>x.name===process.argv[1]);console.log(e?e.id:"")})' "$1"; }` devolve o `id` de um evento pelo nome, lido da listagem da API;
  - `tkt() { grep -oE '"ticketId":"[^"]+"' | cut -d'"' -f4; }` extrai o `ticketId` de uma resposta;
  - `esperar() { for i in $(seq 1 50); do s=$(curl -s -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$1" | grep -oE '"status":"[a-z]+"' | cut -d'"' -f4); [ "$s" != pending ] && break; sleep 1; done; echo "$s $(( $(date +%s) - $2 ))s"; }` (ticketId, momento da compra em segundos).
- **Estado inicial**: nenhum container cujo nome começa com `catraca` (`docker ps -a --filter name=catraca -q` vazio) e nenhum volume `catraca-banco_dados`; se algum existir, registrar no relatório antes de começar. Os itens rodam na ordem.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT`, depois `npm run subir`; `grep -E 'Chave de parceiro\|\$API' README.md`; definir `KEY` com o valor lido; `api /api/partner/events` | Subida com código 0 e `Produto no ar em http://localhost:3000`; o README traz a chave e o endereço da API `http://localhost:3000`; a listagem responde `[]` e `200` |
| C2 | Sem chave (`X-Outro: 1` não envia `X-Api-Key`), com chave vazia (`X-Api-Key;` é a forma do `curl` de enviar o cabeçalho vazio) e com chave errada, nas três rotas: `for h in "X-Outro: 1" "X-Api-Key;" "X-Api-Key: errada"; do curl -s -w ' %{http_code}\n' -H "$h" $API/api/partner/events; curl -s -w ' %{http_code}\n' -H "$h" $API/api/partner/tickets/tkt_1; curl -s -w ' %{http_code}\n' -H "$h" -X POST -H 'Content-Type: application/json' -d '{"buyerEmail":"a@b.com","cardNumber":"4000000000000001"}' $API/api/partner/events/evt_1/purchases; done` | As nove respostas são exatamente `{"error":"unauthorized"} 401` |
| C3 | Chave antes do corpo: `curl -s -w ' %{http_code}\n' -X POST -H 'Content-Type: application/json' -d '{x' $API/api/partner/events/evt_1/purchases` | `{"error":"unauthorized"} 401` (não `422`) |
| C4 | `A=$(criar 'Jazz API' 2 100,00)` (rascunho); `api /api/partner/events`; depois `publicar $A; api /api/partner/events`; `EA=$(evt 'Jazz API')` | Antes de publicar, `[]`. Depois, uma lista com exatamente um item e exatamente os campos `{"id":"evt_…","name":"Jazz API","startsAt":"<data de amanhã>T20:00:00-03:00","priceCents":10000,"availableSeats":2}`; `$EA` não está vazio |
| C5 | `T0=$(date +%s); R=$(compra $EA ana@example.com 4000000000000001); echo "$R"; T1=$(echo "$R" \| tkt)`; logo depois `api /api/partner/tickets/$T1` | A compra responde `202` com exatamente `{"ticketId":"tkt_…","code":"<8 caracteres>","status":"pending"}`; a consulta responde `200` com exatamente `ticketId` (igual a `$T1`), `code` (o mesmo), `eventId` (igual a `$EA`), `status` e `checkedIn` `false`; `sql "select canal, conta_id is null, email_comprador, preco_pago, checked_in from ingressos where id = ${T1#tkt_}"` → `api\|t\|ana@example.com\|10000\|f` |
| C6 | `esperar $T1 $T0`; depois `api /api/partner/tickets/$T1` | `confirmed N`, com N até 6 (a medição tem resolução de 1 segundo e inclui a consulta); a consulta mostra `"status":"confirmed"` e `"checkedIn":false`, sem ter configurado chave de pagamento |
| C7 | Vaga compartilhada com a vitrine: `B=$(criar 'Vaga Dividida' 2 100,00); publicar $B; EB=$(evt 'Vaga Dividida')`; `curl -s -b /tmp/part -o /dev/null -w '%{http_code}\n' -X POST $WEB/eventos/$B/comprar -d 'cartao=4000000000000001'`; `sleep 6; sql "select status from ingressos where evento_id = $B"`; `TB=$(date +%s); RB=$(compra $EB bia@example.com 4000000000000003); echo "$RB"; T3=$(echo "$RB" \| tkt)`; `api /api/partner/events`; `compra $EB caio@example.com 4000000000000001`; `curl -s $WEB/eventos/$B \| grep -c 'Ingressos esgotados'` | A compra da vitrine responde `303` e o ingresso dela está `confirmed`; a compra pela API responde `202` `pending` em menos de `2s`; na listagem, `Vaga Dividida` tem `"availableSeats":0`; a nova compra pela API responde exatamente `{"error":"sold_out"}` e `409`; o `grep` dá `1`; `sql "select count(*) from ingressos where evento_id = $B"` → `2` |
| C8 | Recusa devolve a vaga: `C=$(criar 'Recusa Rápida' 1 100,00); publicar $C; EC=$(evt 'Recusa Rápida')`; `T0=$(date +%s); T2=$(compra $EC dani@example.com 4000000000000002 \| tkt)`; `api /api/partner/events \| grep -oE '"name":"Recusa Rápida"[^}]*'`; `esperar $T2 $T0`; `api /api/partner/events \| grep -oE '"name":"Recusa Rápida"[^}]*'` | Logo depois da compra, `"availableSeats":0`; `declined N`, com N até 6; depois, `"availableSeats":1` |
| C9 | Recusa lenta: `T0=$(date +%s); T4=$(compra $EC edu@example.com 4000000000000004 \| tkt)`; `sleep $(( T0 + 28 - $(date +%s) )); api /api/partner/tickets/$T4`; `sleep $(( T0 + 45 - $(date +%s) )); api /api/partner/tickets/$T4`; `api /api/partner/events \| grep -oE '"name":"Recusa Rápida"[^}]*'` | A compra respondeu `202` `pending`; aos 28 segundos a consulta ainda mostra `"status":"pending"`; passados 45 segundos, `"status":"declined"`; `Recusa Rápida` volta a `"availableSeats":1` |
| C10 | Corpo inválido num evento à venda (`$EA` tem vaga): guardar `sql "select count(*) from ingressos"` e `sql "select vagas_ocupadas from eventos where id = $A"`; `compra $EA f@example.com 123`; `compra $EA ana@ 4000000000000001`; `compra $EA 'ana example.com' 4000000000000001`; `curl -s -w ' %{http_code}\n' -X POST $API/api/partner/events/$EA/purchases -H "X-Api-Key: $KEY" -H 'Content-Type: application/json' -d '{"cardNumber":"4000000000000001"}'`; o mesmo com `-H 'Content-Type: text/plain' -d '{"buyerEmail":"f@example.com","cardNumber":"4000000000000001"}'`, com `-H 'Content-Type: application/x-www-form-urlencoded' -d 'buyerEmail=f@example.com&cardNumber=4000000000000001'`, sem `-H 'Content-Type…'` e com JSON válido, e com `-H 'Content-Type: application/json' -d '{x'` | As oito respostas são exatamente `{"error":"invalid_request"}` com `422` (nenhuma `400` nem `415`); as duas consultas não mudam |
| C11 | Ordem dos erros: `compra evt_999999999 g@example.com 123`; `compra evt_999999999 g@example.com 4000000000000001`; `R2=$(criar 'Só Rascunho' 5 10,00); compra evt_$R2 g@example.com 4000000000000001`; `compra evt_abc g@example.com 4000000000000001`; `compra evt_99999999999999999999 g@example.com 4000000000000001` | A primeira `{"error":"invalid_request"}` `422` (o corpo vem antes do evento); as outras quatro exatamente `{"error":"event_not_available"}` `404` (nenhuma `500`); `sql "select count(*) from ingressos where evento_id = $R2"` → `0` |
| C12 | Cancelado sai da API: `D=$(criar 'Vai Cancelar' 3 100,00); publicar $D; ED=$(evt 'Vai Cancelar')`; `cancelar $D`; `api /api/partner/events \| grep -c 'Vai Cancelar'`; `compra $ED h@example.com 4000000000000001` | O cancelamento responde `303`; o `grep` dá `0`; a compra responde exatamente `{"error":"event_not_available"}` `404`; `sql "select count(*) from ingressos where evento_id = $D"` → `0` |
| C13 | Ingresso inexistente: `api /api/partner/tickets/tkt_999999999`; `api /api/partner/tickets/qualquer`; `api /api/partner/tickets/$EA` | As três respostas são exatamente `{"error":"ticket_not_found"}` `404` |
| C14 | Consulta de ingresso da vitrine: `IV=$(sql "select id from ingressos where evento_id = $B and canal = 'vitrine'")`; `api /api/partner/tickets/tkt_$IV` | `200` com exatamente `{"ticketId":"tkt_$IV","code":"…","eventId":"$EB","status":"confirmed","checkedIn":false}` e o mesmo `code` de `sql "select codigo from ingressos where id = $IV"` |
| C15 | Preço vigente: `E=$(criar 'Preço Novo' 5 100,00); publicar $E; EE=$(evt 'Preço Novo')`; `editar $E 'Preço Novo' 5 150,00`; `api /api/partner/events \| grep -oE '"name":"Preço Novo"[^}]*'`; `T5=$(compra $EE i@example.com 4000000000000001 \| tkt)` | A edição responde `303`; a listagem mostra `"priceCents":15000`; `sql "select preco_pago from ingressos where id = ${T5#tkt_}"` → `15000` |
| C16 | Concorrência, duas rodadas: para `N` em `Carga 1` e `Carga 2`: `X=$(criar "$N" 5 10,00); publicar $X; EX=$(evt "$N")`; `seq 30 \| xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/api/partner/events/$EX/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' \| sort \| uniq -c`; `sql "select count(*), (select vagas_ocupadas from eventos where id = $X) from ingressos where evento_id = $X"` | Nas duas rodadas, exatamente `5 202` e `25 409`, nenhum outro código; a consulta → `5\|5` |
| C17 | `npm run gates; echo "saída=$?"` | A saída mostra a checagem de tipos, o lint e os testes, com `N passed` (N maior que os 199 de antes da F04, incluindo as 30 compras simultâneas pela API e a rodada mista vitrine + API) e nenhum `failed`; `saída=0` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F04-AC1 | C4 |
| F04-AC2 | C5 |
| F04-AC3 | C5, C14 |
| F04-AC4 | C2 |
| F04-AC5 | C10 |
| F04-AC6 | C11 |
| F04-AC7 | C7 |
| F04-AC8 | C13 |
| F04-AC9 | C9 |
| F04-AC10 | C6 |
| X-F01-F04-1 | C1, C2, C4, C5 (a chave do README aceita nas três rotas; outra chave recebe `401`) |
| X-F02-F04-1 | C4 |
| X-F02-F04-2 | C12 |
| X-F03-F04-1 | C7 |
| X-F03-F04-2 | C16 |
| X-F03-F04-3 | C8 |
| X-F04-F05-1, X-F04-F06-1, X-F04-F06-2, X-F04-F07-1, X-F04-F07-2 | Cobrados nos contratos das consumidoras (F05, F06, F07); aqui, o que eles precisam: C5 (ingresso da API com canal, e-mail, `checked_in` e preço pago), C14 (a consulta lê o status gravado), C15 (preço vigente no ingresso da API), C16 (as 30 compras simultâneas) |
| R02 | C4, C11, C12 |
| R03 | C15 |
| R05 | C4, C7, C8, C9 |
| R06 | C5, C7 |
| R07 | C7, C16 |
| R08 | C6, C8, C9 |
| R09 | C5, C14 |
| R11 | C12 |

Itens que cobrem a spec sem critério próprio no PRD: C3 (a chave antes do corpo), C10 com `Content-Type` errado, formulário e sem tipo (Esclarecimentos), C11 com `evt_abc` e id gigante, C13 com id em formato inválido e C17 (gates).
