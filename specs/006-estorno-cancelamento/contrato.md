# Contrato da feature: F06 — Estorno e cancelamento de ingressos

**Feature no PRD**: F06, em `docs/PRD.md` | **Spec**: `specs/006-estorno-cancelamento/spec.md` | **Plano**: `specs/006-estorno-cancelamento/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre. Um navegador para os itens marcados "no navegador".
- **Dados**: a seed (organizador A, participante e chave de parceiro), com os valores das seções "Credenciais" e "Endereços" do README. Nenhum evento nem ingresso além dos criados nos itens.
- **Configuração**: nenhuma chave nem modo de pagamento (`env | grep -c GATEWAY` → `0`): os tempos do gateway são os reais (finais `0001` e `0002` em 2 a 5 s; `0003` e `0004` em 30 a 40 s).
- **Endereços e variáveis**: `$WEB` = `http://localhost:3000` e `$KEY` = a chave de parceiro, como no README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado; `$AMANHA` = `$(date -d tomorrow +%Y-%m-%dT20:00)` (no macOS, `date -v+1d` com o mesmo formato).
- **Sessões por `curl`**: primeiro `rm -f /tmp/org-a /tmp/part` (cookies de avaliações anteriores invalidam as sessões novas); depois `curl -s -o /dev/null -c /tmp/<arquivo> -X POST $WEB/entrar -d 'email=<e-mail>&senha=<senha>'` para `/tmp/org-a` (organizador A) e `/tmp/part` (participante da seed), com as credenciais do README; depois, `-b /tmp/<arquivo>` em cada chamada.
- **Funções de apoio** (no mesmo terminal, na raiz do clone, depois das sessões):
  - `sql() { docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "$1"; }`;
  - `criar() { curl -s -b /tmp/org-a -o /dev/null -w '%{redirect_url}' -X POST $WEB/organizador/eventos -d "nome=$1&local=Bar Teste&lotacao=5&preco=50,00" --data-urlencode "inicio=$AMANHA" | grep -oE '[0-9]+$'; }` devolve o id do evento criado em rascunho;
  - `publicar() { curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/$1/publicar; }` e `cancelar() { curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$1/cancelar; }`;
  - `vitrine() { curl -s -b /tmp/part -o /dev/null -w '%{http_code}\n' -X POST $WEB/eventos/$1/comprar -d "cartao=$2"; }` (evento, cartão) compra como o participante da seed;
  - `api() { curl -s -X POST "$WEB/api/partner/events/evt_$1/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d "{\"buyerEmail\":\"cancela@example.com\",\"cardNumber\":\"$2\"}" | grep -oE 'tkt_[0-9]+'; }` (evento, cartão) devolve o `ticketId`;
  - `consulta() { curl -s -H "X-Api-Key: $KEY" $WEB/api/partner/tickets/$1 | grep -oE '"status":"[a-z]+"|"checkedIn":(true|false)' | tr '\n' ' '; echo; }` mostra o status e o `checkedIn` de um `ticketId`;
  - `status() { sql "select string_agg(status, ',' order by id) from ingressos where evento_id = $1"; }` lista os status dos ingressos de um evento, na ordem da compra;
  - `validos() { sql "select count(*) from ingressos where evento_id = $1 and status in ('pending','confirmed')"; }`;
  - `esperar() { for i in $(seq 1 10); do [ "$(sql "$1")" = "$2" ] && break; sleep 1; done; echo "$(sql "$1") em ${i}s"; }` (consulta SQL, valor esperado) espera até 10 s.
- **Estado inicial**: nenhum container cujo nome começa com `catraca` (`docker ps -a --filter name=catraca -q` vazio) e nenhum volume `catraca-banco_dados`; se algum existir, registrar no relatório antes de começar. Os itens rodam na ordem.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT`, depois `npm run subir`; as sessões e as funções dos pré-requisitos | Subida com código 0 e `Produto no ar em http://localhost:3000`; `sql "select count(*) from ingressos"` → `0` |
| C2 | Vitrine: `E=$(criar 'Cancela Vitrine'); publicar $E`; `vitrine $E 4000000000000002`; `esperar "select status from ingressos where evento_id = $E" declined`; `vitrine $E 4000000000000001`; `esperar "select count(*) from ingressos where evento_id = $E and status = 'confirmed'" 1`; `T0=$(date +%s); vitrine $E 4000000000000003`; `status $E`; `cancelar $E`; `esperar "select count(*) from ingressos where evento_id = $E and status in ('pending','confirmed')" 0` | Antes do cancelamento: `declined,confirmed,pending`; o cancelamento responde `303` antes de 30 s da compra `0003`; a espera termina com `0 em Ns`, N até 10; depois, `status $E` → `declined,refunded,cancelled` |
| C3 | Como o participante da seed: `curl -s -b /tmp/part $WEB/meus-ingressos \| grep -A3 'Cancela Vitrine' \| grep -oE 'recusado\|estornado\|cancelado'`. No navegador, entrar como o participante e abrir "Meus ingressos" | As três palavras aparecem (`recusado`, `estornado`, `cancelado`); no navegador, os três ingressos de `Cancela Vitrine` aparecem com esses rótulos |
| C4 | Depois de 45 s da compra `0003` de C2 (`sleep $(( T0 + 45 - $(date +%s) ))`): `status $E`; `sql "select vagas_ocupadas from eventos where id = $E"` | `declined,refunded,cancelled` (a resposta do gateway ao `0003` não mudou nada); `0` |
| C5 | API, passos 12 e 13 do fluxo do avaliador: `F=$(criar 'Cancela API'); publicar $F`; no navegador, como organizador A, abrir a página de gestão de `Cancela API` e deixá-la aberta; `T5T=$(date +%s); T5=$(api $F 4000000000000003); T6=$(api $F 4000000000000001)`; `sleep 6; consulta $T6`; no navegador, na página aberta, "Cancelar evento" e "Confirmar cancelamento", antes de 30 s de `T5T`; anotar a hora `TC=$(date +%s)`; `esperar "select count(*) from ingressos where evento_id = $F and status in ('pending','confirmed')" 0`; `consulta $T6; consulta $T5` | Antes do cancelamento, `"status":"confirmed"` para T6; o cancelamento acontece com menos de 30 s desde `T5T`; a espera termina com `0 em Ns`, N até 10; `"status":"refunded"` para T6 e `"status":"cancelled"` para T5 |
| C6 | Passo 14: depois de 45 s de `T5T` (`sleep $(( T5T + 45 - $(date +%s) ))`): `consulta $T5; consulta $T6` | `"status":"cancelled"` para T5 e `"status":"refunded"` para T6 |
| C7 | Compra logo antes do cancelamento: `G=$(criar 'Cancela Na Hora'); publicar $G`; `T7=$(api $G 4000000000000001); cancelar $G` (na mesma linha, sem pausa); `esperar "select count(*) from ingressos where evento_id = $G and status in ('pending','confirmed')" 0`; `consulta $T7`; `sleep 6; consulta $T7` | O cancelamento responde `303`; a espera termina com `0 em Ns`, N até 10; as duas consultas mostram `"status":"cancelled"` (nunca `confirmed`, `refunded` nem `declined`). Se sair `refunded`, o cancelamento chegou depois da resposta do gateway (mais de 2 s): registrar e repetir com outro evento |
| C8 | Check-in mantido: `H=$(criar 'Cancela Com Entrada'); publicar $H; T8=$(api $H 4000000000000001)`; `sleep 6`; marcar a entrada direto no banco (o check-in pela página é de outra feature): `sql "update ingressos set checked_in = true where id = ${T8#tkt_}"`; `cancelar $H`; `esperar "select status from ingressos where id = ${T8#tkt_}" refunded`; `consulta $T8` | `refunded em Ns`, N até 10; a consulta mostra `"status":"refunded" "checkedIn":true` |
| C9 | Invariante das vagas e nenhum ingresso válido em evento cancelado: `sql "select count(*) from ingressos i join eventos e on e.id = i.evento_id where e.status = 'cancelado' and i.status in ('pending','confirmed')"`; `sql "select coalesce(sum(vagas_ocupadas), 0) from eventos where status = 'cancelado'"` | `0` e `0` |
| C10 | Reinício: `I=$(criar 'Cancela Reinicio'); publicar $I; vitrine $I 4000000000000001; api $I 4000000000000003 >/dev/null; sleep 6; status $I`; `npm run derrubar`; `docker compose -p catraca-banco -f compose.banco.yaml up -d --wait`; `sql "update eventos set status = 'cancelado', cancelado_em = now() where id = $I"`; `status $I`; `npm run subir`; `esperar "select count(*) from ingressos where evento_id = $I and status in ('pending','confirmed')" 0`; `status $I` | Antes: `confirmed,pending`; com a aplicação parada e o evento já cancelado, ainda `confirmed,pending`; depois da subida, a espera termina com `0 em Ns`, N até 10, e `status $I` → `refunded,cancelled` |
| C11 | `npm run gates; echo "saída=$?"` | A saída mostra a checagem de tipos, o lint e os testes, com `N passed` (N maior que os 324 de antes da F06, incluindo a propagação de 300 ingressos e a propagação simultânea) e nenhum `failed`; `saída=0` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F06-AC1 | C2, C3 |
| F06-AC2 | C4 |
| F06-AC3 | C2, C3, C4 |
| X-F02-F06-1 | C2, C5, C9 |
| X-F03-F06-1 | C2, C3, C4 |
| X-F04-F06-1 | C5, C6 |
| X-F04-F06-2 | C7 |
| X-F06-F07-1 | Cobrado no contrato da F07; aqui, o que ele precisa: C2 a C4 (status `refunded` e `cancelled`) e C9 (vagas ocupadas zero) |
| R08 | C4, C6, C7 |
| R11 | C2 a C10 |

Itens que cobrem a spec sem critério próprio no PRD: C8 (`checkedIn` não muda), C10 (retoma depois de reinício) e C11 (gates).
