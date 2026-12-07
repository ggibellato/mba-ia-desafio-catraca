# Contrato da feature: F07 — Painel do evento

**Feature no PRD**: F07, em `docs/PRD.md` | **Spec**: `specs/007-painel-evento/spec.md` | **Plano**: `specs/007-painel-evento/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre. Um navegador para o item marcado "no navegador".
- **Dados**: a seed (organizador A, organizador B, participante e chave de parceiro), com os valores das seções "Credenciais" e "Endereços" do README. Nenhum evento nem ingresso além dos criados nos itens.
- **Configuração**: nenhuma chave nem modo de pagamento: os tempos do gateway são os reais (finais `0001` e `0002` em 2 a 5 s; `0003` e `0004` em 30 a 40 s).
- **Endereços e variáveis**: `$WEB` = `http://localhost:3000` e `$KEY` = a chave de parceiro, como no README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado; `$AMANHA` = `$(date -d tomorrow +%Y-%m-%dT20:00)` (no macOS, `date -v+1d` com o mesmo formato).
- **Sessões por `curl`**: primeiro `rm -f /tmp/org-a /tmp/org-b /tmp/part` (cookies de avaliações anteriores invalidam as sessões novas); depois `curl -s -o /dev/null -c /tmp/<arquivo> -X POST $WEB/entrar -d 'email=<e-mail>&senha=<senha>'` para `/tmp/org-a` (organizador A), `/tmp/org-b` (organizador B) e `/tmp/part` (participante da seed), com as credenciais do README; depois, `-b /tmp/<arquivo>` em cada chamada.
- **Funções de apoio** (no mesmo terminal, na raiz do clone, depois das sessões):
  - `sql() { docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "$1"; }`;
  - `criar() { curl -s -b /tmp/org-a -o /dev/null -w '%{redirect_url}' -X POST $WEB/organizador/eventos -d "nome=$1&local=Bar Teste&lotacao=$2&preco=$3" --data-urlencode "inicio=$AMANHA" | grep -oE '[0-9]+$'; }` (nome, lotação, preço como `100,00`) devolve o id do evento criado em rascunho pelo organizador A;
  - `publicar() { curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/$1/publicar; }` e `cancelar() { curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$1/cancelar; }`;
  - `editar() { curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$1/editar -d "nome=$2&local=Bar Teste&lotacao=$3&preco=$4" --data-urlencode "inicio=$AMANHA"; }` (evento, nome, lotação, preço);
  - `vitrine() { curl -s -b /tmp/part -o /dev/null -w '%{http_code}\n' -X POST $WEB/eventos/$1/comprar -d "cartao=$2"; }` (evento, cartão) compra como o participante da seed;
  - `api() { curl -s -X POST "$WEB/api/partner/events/evt_$1/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d "{\"buyerEmail\":\"painel@example.com\",\"cardNumber\":\"$2\"}" | grep -oE 'tkt_[0-9]+'; }` (evento, cartão) devolve o `ticketId`;
  - `codigo() { sql "select codigo from ingressos where evento_id = $1 order by id desc limit 1"; }` devolve o código do ingresso mais recente do evento;
  - `esperar() { for i in $(seq 1 10); do [ "$(sql "$1")" = "$2" ] && break; sleep 1; done; echo "$(sql "$1") em ${i}s"; }` (consulta SQL, valor esperado) espera até 10 s;
  - `painel() { curl -s -b /tmp/${2:-org-a} $WEB/organizador/eventos/$1 | grep -oE '(Confirmados|Pendentes|Check-ins|Vagas disponíveis|Receita|Estornados)</dt><dd>[^<]*' | sed 's/<\/dt><dd>/ /' | paste -sd ';'; }` (evento, sessão opcional) mostra os seis números da página de gestão numa linha;
  - `porstatus() { sql "select status || ' ' || count(*) from ingressos where evento_id = $1 group by status order by status" | paste -sd ';'; }` conta os ingressos do evento por status.
- **Estado inicial**: nenhum container cujo nome começa com `catraca` (`docker ps -a --filter name=catraca -q` vazio) e nenhum volume `catraca-banco_dados`; se algum existir, registrar no relatório antes de começar. Os itens rodam na ordem.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT`, depois `npm run subir`; as sessões e as funções dos pré-requisitos | Subida com código 0 e `Produto no ar em http://localhost:3000`; `sql "select count(*) from ingressos"` → `0` |
| C2 | Rascunho: `R=$(criar 'Painel Rascunho' 4 50,00); painel $R`; `curl -s -b /tmp/org-a $WEB/organizador/eventos/$R \| grep -c '<h2>Painel</h2>'`. No navegador, como organizador A, abrir a página de gestão de `Painel Rascunho` | `Confirmados 0;Pendentes 0;Check-ins 0;Vagas disponíveis 4;Receita R$ 0,00;Estornados 0`; o `grep` dá `1`; no navegador, o bloco "Painel" aparece na página de gestão com os seis rótulos Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados |
| C3 | Vitrine: `E=$(criar 'Painel Vitrine' 10 50,00); publicar $E`; `vitrine $E 4000000000000002`; `esperar "select count(*) from ingressos where evento_id = $E and status = 'declined'" 1`; `vitrine $E 4000000000000001`; `esperar "select count(*) from ingressos where evento_id = $E and status = 'confirmed'" 1`; `T3=$(date +%s); vitrine $E 4000000000000003`; `painel $E`; `porstatus $E` | As compras respondem `303`; `Confirmados 1;Pendentes 1;Check-ins 0;Vagas disponíveis 8;Receita R$ 50,00;Estornados 0`; `porstatus` → `confirmed 1;declined 1;pending 1` (o recusado não entra em número nenhum e não ocupa vaga) |
| C4 | Check-in: `C=$(sql "select codigo from ingressos where evento_id = $E and status = 'confirmed'")`; `curl -s -b /tmp/org-a -X POST $WEB/organizador/eventos/$E/checkin --data-urlencode "codigo=$C" \| grep -oE '<p class="checkin"[^>]*>[^<]*' \| sed 's/.*>//'`; `painel $E` | `Entrada liberada`; `Confirmados 1;Pendentes 1;Check-ins 1;Vagas disponíveis 8;Receita R$ 50,00;Estornados 0` |
| C5 | Recarregar: esperar até 45 s depois de `$T3` (`sleep $(( T3 + 45 - $(date +%s) ))`), depois `painel $E` | O pendente foi respondido pelo gateway: `Confirmados 2;Pendentes 0;Check-ins 1;Vagas disponíveis 8;Receita R$ 100,00;Estornados 0` |
| C6 | Preço vigente (passo 9 do fluxo do avaliador): `P=$(criar 'Painel Preco' 2 100,00); publicar $P`; `api $P 4000000000000001; api $P 4000000000000001`; `esperar "select count(*) from ingressos where evento_id = $P and status = 'confirmed'" 2`; `editar $P 'Painel Preco' 3 150,00`; `api $P 4000000000000001`; `esperar "select count(*) from ingressos where evento_id = $P and status = 'confirmed'" 3`; `painel $P` | A edição responde `303`; `Confirmados 3;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 350,00;Estornados 0` |
| C7 | Vitrine e API juntas: `Q=$(criar 'Painel Canais' 5 100,00); publicar $Q`; `vitrine $Q 4000000000000001; api $Q 4000000000000001 >/dev/null`; `esperar "select count(*) from ingressos where evento_id = $Q and status = 'confirmed'" 2`; `editar $Q 'Painel Canais' 5 150,00`; `api $Q 4000000000000001 >/dev/null`; `esperar "select count(*) from ingressos where evento_id = $Q and status = 'confirmed'" 3`; `painel $Q` | `Confirmados 3`, `Receita R$ 350,00` e `Vagas disponíveis 2` na saída do `painel` |
| C8 | Pico pela API (passo 15): `L=$(criar 'Painel Pico' 5 10,00); publicar $L`; `seq 30 \| xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\n" -X POST "$WEB/api/partner/events/evt_$L/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' \| sort \| uniq -c`; `esperar "select count(*) from ingressos where evento_id = $L and status = 'confirmed'" 5`; `painel $L` | `5 202` e `25 409`; a espera termina em até 10 s; `Confirmados 5;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 50,00;Estornados 0` |
| C9 | Milhar: `M=$(criar 'Painel Milhar' 5 300,00); publicar $M`; `for i in 1 2 3 4 5; do api $M 4000000000000001 >/dev/null; done`; `esperar "select count(*) from ingressos where evento_id = $M and status = 'confirmed'" 5`; `painel $M` | `Receita R$ 1.500,00` e `Confirmados 5` na saída do `painel` |
| C10 | Cancelamento (passo 14): `X=$(criar 'Painel Cancela' 5 50,00); publicar $X`; `vitrine $X 4000000000000001`; `esperar "select count(*) from ingressos where evento_id = $X and status = 'confirmed'" 1`; `vitrine $X 4000000000000003`; `cancelar $X`; logo em seguida `painel $X`; depois `esperar "select count(*) from ingressos where evento_id = $X and status in ('pending','confirmed')" 0`; `painel $X` | O cancelamento responde `303`; o primeiro `painel` já mostra `Vagas disponíveis 0`; a espera termina em até 10 s; o segundo `painel` → `Confirmados 0;Pendentes 0;Check-ins 0;Vagas disponíveis 0;Receita R$ 0,00;Estornados 1` |
| C11 | Acesso: `curl -s -b /tmp/org-b -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/$P`; `painel $P org-b`; `curl -s -b /tmp/org-b $WEB/organizador/eventos/$P \| grep -cE 'Painel\|Confirmados\|Receita'`; `curl -s -b /tmp/part -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/$P`; `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$P` | `404`; o `painel` como B sai vazio; o `grep` dá `0`; `403` (participante); `303 http://localhost:3000/entrar` (visitante) |
| C12 | `npm run gates; echo "saída=$?"` | A saída mostra a checagem de tipos, o lint e os testes, com `N passed` (N maior que os 375 de antes da F07, incluindo os testes do painel) e nenhum `failed`; `saída=0` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F07-AC1 | C2, C3 |
| F07-AC2 | C4, C5 |
| F07-AC3 | C3 |
| F07-AC4 | C6 |
| F07-AC5 | C11 |
| X-F02-F07-1 | C2, C11 |
| X-F03-F07-1 | C3, C5 |
| X-F04-F07-1 | C8 |
| X-F04-F07-2 | C7 |
| X-F05-F07-1 | C4 |
| X-F06-F07-1 | C10 |
| R03 | C6, C7 |
| R04 | C2 |
| R05 | C3, C10 |
| R12 | C2 a C10 |
| R13 | C11 |

Itens que cobrem a spec sem critério próprio no PRD: C2 com o painel em rascunho e C9 com o milhar (Esclarecimentos), C5 (recarregar atualiza, FR-010) e C12 (gates).
