# Contrato da feature: F03 — Compra na vitrine

**Feature no PRD**: F03, em `docs/PRD.md` | **Spec**: `specs/003-compra-vitrine/spec.md` | **Plano**: `specs/003-compra-vitrine/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre. Um navegador para os itens marcados "no navegador".
- **Dados**: a seed (organizador A, organizador B e participante), com os valores da seção "Credenciais" do README. Nenhum evento nem ingresso além dos criados nos itens.
- **Configuração**: nenhuma chave nem modo de pagamento: o clone não tem `.env`, e o terminal da subida não tem variável com `GATEWAY` (`env | grep -c GATEWAY` → `0`).
- **Endereços e variáveis**: `$WEB` = `http://localhost:3000`, como no README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado; `$AMANHA` = `$(date -d tomorrow +%Y-%m-%dT20:00)` (no macOS, `date -v+1d` com o mesmo formato).
- **Sessões por `curl`**: `curl -s -o /dev/null -c /tmp/<arquivo> -X POST $WEB/entrar -d 'email=<e-mail>&senha=<senha>'` para `/tmp/org-a` (organizador A) e `/tmp/part` (participante da seed), com as credenciais do README, e para `/tmp/ana` (a conta criada em C3); depois, `-b /tmp/<arquivo>` em cada chamada.
- **Funções de apoio** (no mesmo terminal, depois das sessões):
  - `sql() { docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "$1"; }`, na raiz do clone com o produto no ar;
  - `criar() { curl -s -b /tmp/org-a -o /dev/null -w '%{redirect_url}' -X POST $WEB/organizador/eventos -d "nome=$1&local=Bar Teste&lotacao=$2&preco=$3" --data-urlencode "inicio=$AMANHA" | grep -oE '[0-9]+$'; }` devolve o id do evento criado em rascunho;
  - `publicar() { curl -s -b /tmp/org-a -o /dev/null -X POST $WEB/organizador/eventos/$1/publicar; }`;
  - `comprar() { curl -s -b /tmp/$1 -o /dev/null -w '%{http_code} %{redirect_url} %{time_total}s\n' -X POST $WEB/eventos/$2/comprar -d "cartao=$3"; }` (sessão, evento, cartão);
  - `esperar() { for i in $(seq 1 45); do s=$(sql "select status from ingressos where id = $1"); [ "$s" != pending ] && break; sleep 1; done; echo "$s $(( $(date +%s) - $2 ))s"; }` (ingresso, momento da compra em segundos).
- **Estado inicial**: nenhum container cujo nome começa com `catraca` (`docker ps -a --filter name=catraca -q` vazio) e nenhum volume `catraca-banco_dados`; se algum existir, registrar no relatório antes de começar. Os itens rodam na ordem, a partir da raiz do clone.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT`, depois `npm run subir`; `curl -s $WEB/` | Subida com código 0 e `Produto no ar em http://localhost:3000`; a página inicial mostra `Nenhum evento à venda no momento.`; `sql "select count(*) from ingressos"` → `0` |
| C2 | `A=$(criar 'Show Um' 1 100,00); publicar $A`; `B=$(criar 'Show Dez' 10 100,00); publicar $B`; `R=$(criar 'Show Rascunho' 5 10,00)` (sem publicar); `curl -s $WEB/ \| grep -oE 'Vagas disponíveis: [0-9]+'` e `curl -s $WEB/eventos/$A \| grep -oE 'Vagas disponíveis: [0-9]+'` | A vitrine mostra `Vagas disponíveis: 1` e `Vagas disponíveis: 10` (um por cartão) e não mostra `Show Rascunho`; a página de `$A` mostra `Vagas disponíveis: 1` |
| C3 | No navegador, "Criar conta" com nome `Ana Avaliação`, e-mail `ana.avaliacao@catraca.local` e senha `senha-da-ana`; depois, abrir "Meus ingressos" pelo link do cabeçalho. Em seguida, criar a sessão `/tmp/ana` por `curl` | A conta entra logada; o cabeçalho mostra o link "Meus ingressos"; a página mostra `Você ainda não tem ingressos.` |
| C4 | Deslogado: `curl -s $WEB/eventos/$A \| grep -cE 'Entrar para comprar\|name="cartao"'` e `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -X POST $WEB/eventos/$A/comprar -d 'cartao=4000000000000001'`; `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/meus-ingressos` | A página traz só o link "Entrar para comprar" (o `grep` dá `1`), sem campo de cartão; os dois `curl` respondem `303 http://localhost:3000/entrar`; `sql "select count(*) from ingressos"` → `0` |
| C5 | Com `/tmp/org-a`: `curl -s -b /tmp/org-a $WEB/eventos/$A \| grep -cE 'Só participantes compram ingressos\|name="cartao"'`, `comprar org-a $A 4000000000000001` e `curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}\n' $WEB/meus-ingressos` | O `grep` dá `1` (o aviso, sem formulário); a compra responde `403` e o "Meus ingressos" também `403`; `sql "select count(*) from ingressos"` → `0` |
| C6 | No navegador, como Ana, abrir a página de `Show Dez` (`$WEB/eventos/$B`), informar `4000000000000001` em "Número do cartão" e "Comprar". Repetir a compra por `curl`: `comprar ana $B 4000000000000001` | O navegador vai direto para "Meus ingressos", que mostra `Show Dez` (link para `/eventos/$B`), `pendente` e um código de 8 caracteres; o `curl` responde `303 http://localhost:3000/meus-ingressos` com tempo menor que `2s`; `sql "select status, canal, email_comprador, preco_pago, checked_in from ingressos order by id"` → duas linhas `pending\|vitrine\|ana.avaliacao@catraca.local\|10000\|f` (a primeira pode já estar `confirmed`) |
| C7 | Recarregar "Meus ingressos" no navegador até 5 segundos depois da compra; depois `sleep 5; curl -s -b /tmp/ana $WEB/meus-ingressos \| grep -c confirmado` | Os dois ingressos aparecem como `confirmado` dentro dos 5 segundos; o `grep` dá `2`; `sql "select status from ingressos"` → `confirmed` nas duas linhas, sem ter configurado chave de pagamento |
| C8 | `T0=$(date +%s); comprar part $A 4000000000000003`; guardar `I3=$(sql "select max(id) from ingressos")`; logo depois, deslogado, `curl -s $WEB/eventos/$A \| grep -cE 'Ingressos esgotados\|name="cartao"'` e `curl -s $WEB/ \| grep -c 'Vagas disponíveis: 0'` | A compra responde `303 .../meus-ingressos` em menos de `2s`; o ingresso está `pending`; a página de `$A` mostra `Ingressos esgotados` sem formulário (o `grep` dá `1`) e o cartão dela na vitrine, `Vagas disponíveis: 0`; `sql "select vagas_ocupadas from eventos where id = $A"` → `1` |
| C9 | Ainda com `I3` pendente: `curl -s -b /tmp/ana -w '\n%{http_code}' -X POST $WEB/eventos/$A/comprar -d 'cartao=4000000000000001' \| grep -E 'Ingressos esgotados\|^[0-9]{3}$'` | `Ingressos esgotados` e `409`; `sql "select count(*) from ingressos where evento_id = $A"` → `1` |
| C10 | `esperar $I3 $T0` | `confirmed N`, com N entre 30 e 41 (a medição tem resolução de 1 segundo e inclui a consulta): o ingresso ficou pendente pelo menos 30 segundos e confirmou em até 40 |
| C11 | `D=$(criar 'Show Recusa' 1 100,00); publicar $D`; `T0=$(date +%s); comprar ana $D 4000000000000004`; `I4=$(sql "select max(id) from ingressos")`; `esperar $I4 $T0`; `curl -s $WEB/eventos/$D \| grep -oE 'Vagas disponíveis: [0-9]+'` | `declined N`, com N entre 30 e 41; a página volta a `Vagas disponíveis: 1`; `sql "select vagas_ocupadas from eventos where id = $D"` → `0` |
| C12 | `T0=$(date +%s); comprar ana $D 4000000000000002`; `I2=$(sql "select max(id) from ingressos")`; `esperar $I2 $T0`; no navegador, como Ana, recarregar "Meus ingressos" e a página de `Show Recusa` | `declined N`, com N até 6; "Meus ingressos" mostra o ingresso de `Show Recusa` como `recusado`; a página do evento mostra `Vagas disponíveis: 1` e o formulário de compra |
| C13 | Guardar `sql "select vagas_ocupadas from eventos where id = $B"` e `sql "select count(*) from ingressos"`; `curl -s -b /tmp/ana -w '\n%{http_code}' -X POST $WEB/eventos/$B/comprar -d 'cartao=400000000000001' \| grep -E 'O número do cartão precisa ter 16 dígitos\|^[0-9]{3}$'`; o mesmo com `40000000000000011` (17 dígitos) e com `4000-0000-0000-0001` | Nos três, a mensagem e `422`; as duas consultas não mudam |
| C14 | Como Ana, `for i in 1 2 3 4 5; do comprar ana $B 4000000000000001; done` e `E=$(criar 'Show Outro' 10 100,00); publicar $E; for i in 1 2 3 4 5; do comprar ana $E 4000000000000001; done`; depois `for c in $(sql "select codigo from ingressos where email_comprador = 'ana.avaliacao@catraca.local' order by id desc limit 10"); do curl -s -b /tmp/ana $WEB/meus-ingressos \| grep -c $c; done` e `sql "select count(distinct codigo), count(*) from ingressos"` | As dez compras respondem `303`; em "Meus ingressos" cada um dos 10 códigos dessas compras aparece (o `grep` dá `1` para cada um), e os dois números da consulta são iguais (nenhum código repetido em todo o produto) |
| C15 | Concorrência: `F=$(criar 'Show Disputa' 1 100,00); publicar $F`; `for s in ana part ana part ana; do comprar $s $F 4000000000000003 & done; wait` | Exatamente uma resposta `303` e quatro `409`; `sql "select count(*) from ingressos where evento_id = $F"` → `1` e `sql "select vagas_ocupadas, lotacao from eventos where id = $F"` → `1\|1` |
| C16 | `comprar ana $R 4000000000000001` (rascunho) e `comprar ana 999999 4000000000000001` | Os dois `404`; `sql "select count(*) from ingressos where evento_id = $R"` → `0` |
| C17 | Mudança de preço: como organizador A, na página de gestão de `Show Outro` (`$E`), "Editar" e trocar o preço para `75,00`; depois `comprar ana $E 4000000000000001` | A compra responde `303`; `sql "select preco_pago from ingressos where evento_id = $E order by id"` → cinco linhas `10000` e a última `7500` |
| C18 | Lotação: `G=$(criar 'Show Lotação' 3 100,00); publicar $G`; `comprar ana $G 4000000000000003; comprar part $G 4000000000000003`; no navegador, como organizador A, "Editar" de `Show Lotação` com lotação `1`; depois, com lotação `5` | Com `1`: `A lotação não pode ser menor que as vagas ocupadas (2)` junto à lotação, e `sql "select lotacao from eventos where id = $G"` continua `3`. Com `5`: volta à página de gestão com lotação `5`, e `curl -s $WEB/eventos/$G \| grep -oE 'Vagas disponíveis: [0-9]+'` → `Vagas disponíveis: 3` |
| C19 | Cancelamento: `H=$(criar 'Show Cancelado' 2 100,00); publicar $H`; `T0=$(date +%s); comprar ana $H 4000000000000003`; `IH=$(sql "select max(id) from ingressos")`; como organizador A, no navegador, cancelar `Show Cancelado` ("Cancelar evento", "Confirmar cancelamento"). Deslogado: `curl -s $WEB/eventos/$H \| grep -cE 'Evento cancelado\|Comprar\|name="cartao"'`; depois `curl -s -b /tmp/part -w '\n%{http_code}' -X POST $WEB/eventos/$H/comprar -d 'cartao=4000000000000001' \| grep -E 'Evento cancelado\|^[0-9]{3}$'` | A página traz só `Evento cancelado` (o `grep` dá `1`), sem "Comprar" nem campo de cartão; a tentativa responde `Evento cancelado` e `409`; `sql "select count(*) from ingressos where evento_id = $H"` → `1` (só o de Ana) |
| C20 | Depois de 41 segundos desde `T0` de C19 (`sleep $(( T0 + 41 - $(date +%s) ))`): `sql "select status from ingressos where id = $IH"` e `sql "select vagas_ocupadas from eventos where id = $H"` | `pending` e `1`: a resposta do gateway não mexeu no ingresso de evento cancelado |
| C21 | `npm run gates; echo "saída=$?"` | A saída mostra a checagem de tipos e os testes, com `N passed` (N maior que os 110 da F02, incluindo os testes de compra simultânea e de reinício do laço do gateway) e nenhum `failed`; `saída=0` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F03-AC1 | C6 |
| F03-AC2 | C7 |
| F03-AC3 | C8 |
| F03-AC4 | C12 |
| F03-AC5 | C8, C9, C15 |
| F03-AC6 | C13 |
| F03-AC7 | C14 |
| F03-AC8 | C10, C11 |
| F03-AC9 | C7 (com a configuração dos pré-requisitos) |
| X-F01-F03-1 | C3, C4, C6, C7 |
| X-F02-F03-1 | C2, C6, C16, C17 |
| X-F02-F03-2 | C18 |
| X-F02-F03-3 | C19 |
| X-F03-F04-1 | Cobrado no contrato da F04; aqui, o que ele precisa: C8, C15 (vaga ocupada pelo pendente, sem passar da lotação) |
| X-F03-F04-2, X-F03-F04-3, X-F03-F05-1, X-F03-F06-1, X-F03-F07-1 | Cobrados nos contratos das consumidoras; aqui: C6 (código, `checked_in`, `preco_pago`, canal), C20 (pendente de evento cancelado fica para a F06) |
| R05 | C2, C8, C11, C18 |
| R06 | C6, C8 |
| R07 | C9, C15 |
| R08 | C7, C10, C11, C12 |
| R09 | C6, C14 |
| R11 | C19, C20 |

Itens que cobrem a spec sem critério próprio no PRD: C5 (organizador vê o aviso e não compra, Esclarecimentos), C13 com cartão com hífens, C16 com id inexistente e C21 (gates).
