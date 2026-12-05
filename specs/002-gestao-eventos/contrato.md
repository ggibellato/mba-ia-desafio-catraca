# Contrato da feature: F02 — Gestão de eventos

**Feature no PRD**: F02, em `docs/PRD.md` | **Spec**: `specs/002-gestao-eventos/spec.md` | **Plano**: `specs/002-gestao-eventos/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre. Um navegador para os itens marcados "no navegador".
- **Dados**: a seed (organizador A, organizador B e participante), com os valores da seção "Credenciais" do README. Nenhum evento além dos criados nos itens.
- **Endereços e variáveis**: `$WEB` = `http://localhost:3000`, como no README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado; `$AMANHA` = `$(date -d tomorrow +%Y-%m-%dT20:00)` e `$ONTEM` = `$(date -d yesterday +%Y-%m-%dT20:00)` (no macOS, `date -v+1d` e `date -v-1d` com o mesmo formato).
- **Sessões por `curl`**: `curl -s -o /dev/null -c /tmp/<arquivo> -X POST $WEB/entrar -d 'email=<e-mail>&senha=<senha>'` para `/tmp/org-a` (organizador A), `/tmp/org-b` (organizador B) e `/tmp/part` (participante), com as credenciais do README; depois, `-b /tmp/<arquivo>` em cada chamada.
- **Estado inicial**: nenhum container cujo nome começa com `catraca` (`docker ps -a --filter name=catraca -q` vazio) e nenhum volume `catraca-banco_dados`; se algum existir, registrar no relatório antes de começar. Os itens rodam na ordem, a partir da raiz do clone.
- **Consulta ao banco**: `docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d catraca -tAc "<sql>"`, na raiz do clone com o produto no ar.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT`, depois `npm run subir`; `curl -s $WEB/` | Subida com código 0 e `Produto no ar em http://localhost:3000`; a página inicial mostra `Nenhum evento à venda no momento.` |
| C2 | No navegador, entrar como o organizador A; na área do organizador ("Meus eventos"), clicar em "Criar evento" e preencher nome `Show Avaliação`, data e hora de amanhã às 20:00, local `Bar Teste`, lotação `2` e preço `100,00`; enviar. Guardar o número do endereço da página aberta em `$ID` | Abre a página de gestão `/organizador/eventos/$ID` com os dados, o status `rascunho`, o preço `R$ 100,00` e as ações "Publicar" e "Editar", sem "Cancelar evento"; de volta a "Meus eventos", a linha do evento mostra nome, data, `rascunho` e o link "Gerenciar". Consulta `select status, lotacao, preco_centavos from eventos where id = $ID` → `rascunho\|2\|10000` |
| C3 | Em "Criar evento", o mesmo formulário de C2 com a data de ontem às 20:00; depois `curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}' -X POST $WEB/organizador/eventos -d 'nome=X&local=Y&lotacao=2&preco=100,00' --data-urlencode "inicio=$ONTEM"` | No navegador, `A data de início precisa estar no futuro` junto à data, e os outros campos continuam preenchidos; o `curl` responde `422`; consulta `select count(*) from eventos` → `1` |
| C4 | Na página de gestão de `$ID`, "Editar", trocar a data para ontem às 20:00 e enviar | `A data de início precisa estar no futuro`; consulta de C2 inalterada e `select inicio > now() from eventos where id = $ID` → `t` |
| C5 | Em "Criar evento", lotação `0` e preço `100,00`; depois lotação `2` e preço `0`; depois nome vazio (os outros campos válidos) | Na lotação: `A lotação precisa ser um número inteiro maior ou igual a 1`; no preço: `O preço precisa ser maior que zero`; no nome: `Campo obrigatório`; cada erro junto ao campo; `select count(*) from eventos` continua `1` |
| C6 | Deslogado: `curl -s $WEB/ \| grep -c 'Show Avaliação'` e `curl -s -o /dev/null -w '%{http_code}' $WEB/eventos/$ID` | `0` e `404`; a página inicial ainda mostra `Nenhum evento à venda no momento.` |
| C7 | Na página de gestão de `$ID`, "Publicar"; depois, deslogado: `curl -s $WEB/ \| grep -E 'Show Avaliação\|Bar Teste\|R\$ 100,00'` e `curl -s -o /dev/null -w '%{http_code}' $WEB/eventos/$ID` | A gestão mostra `publicado`, com "Editar" e "Cancelar evento" e sem "Publicar"; a vitrine mostra o cartão com nome, data e hora, local e `R$ 100,00` (com espaço comum) e um link para `/eventos/$ID`; a página do evento responde `200` |
| C8 | `curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}' -X POST $WEB/organizador/eventos/$ID/publicar` | `409`; consulta `select status from eventos where id = $ID` → `publicado` |
| C9 | Na página de gestão de `$ID`, "Editar": lotação `3` e preço `150,00`; enviar. Depois `curl -s $WEB/ \| grep -c 'R\$ 150,00'` | Volta à página de gestão com lotação `3` e `R$ 150,00`; o `grep` encontra `1`; consulta `select lotacao, preco_centavos from eventos where id = $ID` → `3\|15000` |
| C10 | Abrir `$WEB/organizador/eventos/$ID` numa aba nova (logado como A) e `curl -s -b /tmp/org-a $WEB/organizador/eventos/$ID \| grep -c 'Show Avaliação'` | A aba mostra o mesmo evento; o `grep` encontra pelo menos `1` |
| C11 | No navegador, sair e entrar como o organizador B; abrir "Meus eventos" e depois `$WEB/organizador/eventos/$ID`. Por `curl` com `/tmp/org-b`: `GET` de `/organizador/eventos/$ID`, `/organizador/eventos/$ID/editar` e `/organizador/eventos/$ID/cancelar`, cada um com `-w '%{http_code}'` e um `grep -c 'Show Avaliação'` | "Meus eventos" do B não lista o evento; o endereço mostra `Página não encontrada`, sem nenhum dado do evento; os três `curl` respondem `404` e o `grep` dá `0` em todos |
| C12 | Por `curl` com `/tmp/org-b`: `POST` em `/organizador/eventos/$ID/cancelar`, `/organizador/eventos/$ID/publicar` e `/organizador/eventos/$ID/editar` (este com os cinco campos válidos e nome `Invadido`), com `-w '%{http_code}'` | Os três `404`; consulta `select nome, status, lotacao, preco_centavos from eventos where id = $ID` → `Show Avaliação\|publicado\|3\|15000` |
| C13 | Por `curl` com `/tmp/part`: `GET $WEB/organizador/eventos/$ID` e `GET $WEB/organizador/eventos/novo`; deslogado, os mesmos dois e `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -X POST $WEB/organizador/eventos -d 'nome=V&local=V&lotacao=1&preco=10' --data-urlencode "inicio=$AMANHA"` | Participante: `403` com `Acesso negado` e sem `Show Avaliação`; deslogado: `303 http://localhost:3000/entrar` nos três; `select count(*) from eventos` continua `1` |
| C14 | No navegador, como o organizador A, na página de gestão de `$ID`: "Cancelar evento" | Abre uma página de confirmação com o texto `O cancelamento é irreversível: o evento sai da vitrine, não vende mais e não pode ser editado nem publicado de novo.` e o botão "Confirmar cancelamento"; consulta `select status from eventos where id = $ID` ainda `publicado` |
| C15 | "Confirmar cancelamento"; depois, deslogado, `curl -s $WEB/ \| grep -c 'Show Avaliação'` | A página de gestão mostra `Evento cancelado` e nenhuma das ações "Editar", "Publicar" e "Cancelar evento"; o `grep` dá `0`; consulta `select status, cancelado_em is not null from eventos where id = $ID` → `cancelado\|t` |
| C16 | Deslogado: `curl -s -w '\n%{http_code}' $WEB/eventos/$ID` | `200`; a página traz `Show Avaliação` e `Evento cancelado`, sem campo de compra nem botão "Comprar" |
| C17 | Guardar `select cancelado_em from eventos where id = $ID`; por `curl` com `/tmp/org-a`: `POST` em `/publicar`, `/editar` (cinco campos válidos) e `/cancelar` de `$ID`, e `GET /organizador/eventos/$ID/editar`, cada um com `-w '%{http_code}'` | Os quatro `409`; o `cancelado_em` e o restante da linha não mudam |
| C18 | Como A, criar outro evento válido (`Rascunho Avaliação`, `$AMANHA`, lotação 1, preço `10,00`) sem publicar e guardar `$ID2`; abrir a página de gestão; depois `curl -s -b /tmp/org-a -o /dev/null -w '%{http_code}' -X POST $WEB/organizador/eventos/$ID2/cancelar` | A página de gestão não oferece "Cancelar evento"; o `curl` responde `409`; consulta `select status from eventos where id = $ID2` → `rascunho` |
| C19 | `npm run gates; echo "saída=$?"` | A saída mostra a checagem de tipos e os testes, com `N passed` (N maior que os 21 da F01) e nenhum `failed`; `saída=0` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F02-AC1 | C2 |
| F02-AC2 | C3, C4 |
| F02-AC3 | C5 |
| F02-AC4 | C6, C7 |
| F02-AC5 | C9 |
| F02-AC6 | C10 |
| F02-AC7 | C11 |
| F02-AC8 | C13 |
| F02-AC9 | C14, C15, C17 |
| F02-AC10 | C12 |
| X-F01-F02-1 | C2, C11, C13 |
| X-F02-F03-1 | Cobrado no contrato da F03 (consumidora); aqui, o que ele precisa: C7, C9 |
| X-F02-F03-2 | Cobrado no contrato da F03; aqui: C9 (aumento de lotação aceito) |
| X-F02-F03-3 | Cobrado no contrato da F03; aqui: C15, C16 |
| X-F02-F04-1 | Cobrado no contrato da F04; aqui: C6, C7 (rascunho fora, publicado dentro, preço em centavos no banco) |
| X-F02-F04-2 | Cobrado no contrato da F04; aqui: C15 |
| X-F02-F05-1 | Cobrado no contrato da F05; aqui: C10, C11 (página de gestão própria e restrita ao dono) |
| X-F02-F05-2 | Cobrado no contrato da F05; aqui: C15 |
| X-F02-F06-1 | Cobrado no contrato da F06; aqui: C15 (`cancelado_em` gravado) |
| X-F02-F07-1 | Cobrado no contrato da F07; aqui: C10, C11 |
| R01 | C3, C4, C5 |
| R02 | C6, C7, C15 |
| R03 | C9 |
| R04 | C10 |
| R11 | C14, C15, C16, C17 |
| R13 | C11, C12, C13 |

Itens que cobrem a spec sem critério próprio no PRD: C1 (vitrine vazia), C8 (segundo "Publicar"), C16 (página do evento cancelado na vitrine, Esclarecimentos), C18 (rascunho não se cancela) e C19 (gates).
