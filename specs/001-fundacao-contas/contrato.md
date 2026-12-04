# Contrato da feature: F01 — Fundação e contas

**Feature no PRD**: F01, em `docs/PRD.md` | **Spec**: `specs/001-fundacao-contas/spec.md` | **Plano**: `specs/001-fundacao-contas/plan.md`

## Pré-requisitos de ambiente

- **Ambiente**: Linux ou macOS (no Windows, WSL) com Docker (Compose v2), Git e Node.js LTS, e nada mais instalado para o projeto. Porta 3000 livre.
- **Dados**: a seed (organizador A, organizador B, participante e chave de parceiro), com os valores da seção "Credenciais" do README. Nenhum outro dado além dos criados nos itens.
- **Endereços e variáveis**: `$WEB` = `http://localhost:3000`, como no README; `$REPO` = a URL do repositório no GitHub; `$COMMIT` = o commit avaliado.
- **Estado inicial**: nenhum container do projeto `catraca` rodando (`docker ps --filter label=com.docker.compose.project=catraca -q` vazio). Os itens rodam na ordem, numa pasta vazia, todos a partir da raiz do clone.
- **Consulta ao banco**: `docker compose exec -T banco psql -U catraca -d catraca -tAc "<sql>"`, rodado na raiz do clone com o produto no ar.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| C1 | `git clone -q $REPO catraca && cd catraca && git checkout -q $COMMIT && ls -a`, depois `npm run subir` | O clone não tem `.env` nem `node_modules`; `npm run subir` termina com código 0, sem nenhum passo antes dele |
| C2 | Logo depois de C1: `curl -s -o /dev/null -w '%{http_code}' $WEB/` | `200` na primeira tentativa |
| C3 | `curl -s -i -X POST $WEB/entrar -d 'email=organizador.a@catraca.local&senha=catraca-org-a'` | `303`, `location: /organizador` e `set-cookie: sessao=…` |
| C4 | O mesmo de C3 com o organizador B e com o participante da seed, usando as credenciais do README | B: `303` para `/organizador`; participante: `303` para `/`; os dois com `set-cookie: sessao=…` |
| C5 | Ler a seção "Credenciais" do README | E-mail e senha do organizador A, do organizador B e do participante, e a chave de parceiro; são os valores usados em C3 e C4 |
| C6 | Consulta ao banco: `select papel, count(*) from contas where email like '%@catraca.local' group by papel order by papel` e `select count(*) from chaves_parceiro where chave = '<chave do README>'` | `organizador|2`, `participante|1` e `1` |
| C7 | `npm run derrubar`; depois `docker ps --filter label=com.docker.compose.project=catraca -q` e `curl -s -o /dev/null -w '%{http_code}' $WEB/` | Código 0; nenhuma linha no `docker ps`; `000` (nada responde) |
| C8 | `npm run derrubar` de novo, com tudo já parado | Código 0, sem erro |
| C9 | `npm run subir`; repetir C2, C3 e C6; depois mais um ciclo de `npm run derrubar` e `npm run subir` e repetir C6 | As duas subidas com código 0, sem erro na seed; C2 `200`, C3 `303` para `/organizador`; C6 continua `organizador|2`, `participante|1` e `1` |
| C10 | `npm run gates; echo "saída=$?"`; depois `docker ps -a --filter label=com.docker.compose.project=catraca-gates -q` | A saída mostra a checagem de tipos e os testes, com uma linha de resumo `N passed` (N ≥ 1) e nenhum `failed`; `saída=0`; o `docker ps` não lista nada |
| C11 | `docker compose logs app \| grep -i gateway`; `grep -rniE 'stripe\|pagar\.me\|api[_-]?key.*pag' README.md AGENTS.md compose.yaml` | Log com `Gateway: simulado`; o grep não encontra configuração de chave de pagamento (o produto subiu em C1 sem nenhuma) |
| C12 | Ler o `AGENTS.md` da raiz e as primeiras linhas do `CLAUDE.md` | O `AGENTS.md` traz `npm run subir`, `npm run derrubar` e `npm run gates` (os comandos usados em C1, C7 e C10), as regras do projeto e o mapa dos artefatos (PRD, specs, contratos, relatórios, estado); o `CLAUDE.md` aponta para o `AGENTS.md` |
| C13 | No navegador, abrir `$WEB` deslogado | Cabeçalho com "Entrar" e "Criar conta" |
| C14 | Em "Criar conta", preencher nome `Avaliação F01`, e-mail `avaliacao-f01@exemplo.com` e uma senha, e enviar | Volta para a página inicial, já logado: o cabeçalho mostra "Avaliação F01" e "Sair", sem link para a área de organizador |
| C15 | Clicar em "Sair"; depois "Entrar" com o mesmo e-mail e senha de C14 | Depois de sair, o cabeçalho volta a mostrar "Entrar" e "Criar conta"; depois de entrar, mostra "Avaliação F01" de novo |
| C16 | Deslogado, "Criar conta" com nome `Outra`, e-mail `AVALIACAO-F01@exemplo.com` e uma senha | A mensagem `Este e-mail já está em uso` aparece junto ao campo de e-mail; o nome e o e-mail digitados continuam no formulário; C6 ainda mostra só a conta de C14 para esse e-mail (`select count(*) from contas where lower(email) = 'avaliacao-f01@exemplo.com'` → `1`) |
| C17 | "Entrar" com `avaliacao-f01@exemplo.com` e uma senha errada; depois com um e-mail que não existe | Nas duas vezes, `E-mail ou senha incorretos`, sem indicar qual dos dois errou |
| C18 | "Criar conta" com o nome vazio e o e-mail `nao-e-email` | `Campo obrigatório` junto ao nome e `E-mail inválido` junto ao e-mail; o e-mail digitado continua no campo; nenhuma conta criada |
| C19 | Logado como o participante da seed, abrir `$WEB/organizador` e `$WEB/organizador/qualquer`; e `curl -s -o /dev/null -w '%{http_code}' -b "sessao=<cookie de C4 do participante>" $WEB/organizador` | Página "Acesso negado", sem nenhum dado da área de organizador; o `curl` responde `403` |
| C20 | Deslogado: `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $WEB/organizador` e o mesmo para `$WEB/organizador/qualquer` | `303 http://localhost:3000/entrar` nos dois |
| C21 | No navegador, entrar como o organizador A | Chega à área de organizador; o cabeçalho mostra o nome da conta, "Sair" e o link "Área do organizador" |
| C22 | Consulta ao banco: `update sessoes set expira_em = now() - interval '1 minute' where token = '<cookie de C3>'`; depois `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -b "sessao=<cookie de C3>" $WEB/organizador` | `303 http://localhost:3000/entrar` |
| C23 | `npm run derrubar`; ocupar a porta com `node -e "require('http').createServer().listen(3000)" &`; `npm run subir; echo "saída=$?"`; encerrar o processo com `kill %1` | A subida falha com `saída` diferente de 0 e uma mensagem que cita a porta `3000` |

## Mapeamento critério → itens

| Critério do PRD | Itens que o cobrem |
|---|---|
| F01-AC1 | C1, C2, C3 |
| F01-AC2 | C9 |
| F01-AC3 | C7, C8 |
| F01-AC4 | C10 |
| F01-AC5 | C1, C11 |
| F01-AC6 | C12 |
| F01-AC7 | C4, C5, C6 |
| F01-AC8 | C14, C15, C16 |
| F01-AC9 | C19, C20, C21 |
| R13 | C19, C20, C21 |
| X-F01-F02-1 | Cobrado no contrato da F02 (consumidora); aqui, o que ele precisa: C3, C4, C19, C20 |
| X-F01-F03-1 | Cobrado no contrato da F03 (consumidora); aqui, o que ele precisa: C14, C15 |
| X-F01-F04-1 | Cobrado no contrato da F04 (consumidora); aqui, o que ele precisa: C5, C6 |

Itens que cobrem a spec sem critério próprio no PRD: C13 (cabeçalho do visitante), C17 (credenciais erradas), C18 (validação do cadastro), C22 (sessão expirada) e C23 (porta ocupada).
