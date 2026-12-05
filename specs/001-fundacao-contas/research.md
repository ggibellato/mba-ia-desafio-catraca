# Pesquisa: Fundação e contas

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Versões conferidas no registro do npm e no Docker Hub em 2026-12-04.

## 1. Forma dos comandos do harness

- **Decisão**: scripts do `package.json`: `npm run subir`, `npm run derrubar` e `npm run gates`. Nenhum deles precisa de `npm install`: `derrubar` chama o Docker Compose, e `subir` e `gates` chamam `ferramentas/subir.mjs` e `ferramentas/gates.mjs`, que só usam módulos do próprio Node. Os scripts do produto ficam em `ferramentas/`.
- **Porquê**: o Node.js é garantido na máquina de quem avalia (enunciado, "Tecnologias e restrições"); os comandos ficam curtos no README e no `AGENTS.md` e cada um mora num lugar só.
- **Alternativas**: `docker compose` direto (comandos longos e o projeto dos gates escrito por extenso); scripts shell (mais um tipo de arquivo a manter).

| Comando | O que roda |
|---|---|
| `npm run subir` | `node ferramentas/subir.mjs`: confere a porta 3000 e roda `docker compose up -d --build --wait` |
| `npm run derrubar` | `docker compose down --remove-orphans` |
| `npm run gates` | `node ferramentas/gates.mjs` |

## 2. A subida só devolve o terminal com o produto respondendo

- **Decisão**: `docker compose up --wait` com healthcheck nos dois serviços. O do banco usa `pg_isready`; o da aplicação faz `GET /saude` com o `fetch` do próprio Node (a imagem slim não tem `curl`). `/saude` só responde 200 depois que as migrações e a seed terminaram, porque o servidor só começa a ouvir depois delas.
- **Porquê**: quem avalia roda o `curl` logo depois do comando; sem a espera, recebe "conexão recusada".
- **Alternativas**: um laço de espera num script (reimplementa o que o `--wait` já faz).

## 3. Os gates rodam em container, num projeto à parte

- **Decisão**: `compose.gates.yaml` com o nome de projeto `catraca-gates`: um Postgres descartável (dados em `tmpfs`) e o serviço `gates`, construído do estágio `teste` do Dockerfile, que roda `npm run typecheck && npm test`. O `ferramentas/gates.mjs` roda `docker compose -p catraca-gates -f compose.gates.yaml run --rm --build gates`, guarda o código de saída, sempre roda `down -v` desse projeto e sai com o código guardado.
- **Porquê**: não depende da versão do Node instalada na máquina (o enunciado garante só "LTS"), testa contra o Postgres real (constitution, princípio IV) e não toca nos dados do produto no ar nem deixa container depois.
- **Alternativas**: no host com `npm ci` (depende do Node local e de um Postgres acessível).

## 4. O volume do banco sobrevive ao derrubar

- **Decisão**: volume nomeado `banco` montado em `/var/lib/postgresql` (a partir do Postgres 18, a imagem guarda os dados em `/var/lib/postgresql/18/docker` e espera o volume no diretório pai; conferir na página da imagem ao implementar). `npm run derrubar` não usa `-v`.
- **Porquê**: "derrubar encerra tudo que a subida iniciou" trata de containers e portas; manter os dados faz cada subida provar que a seed é idempotente (F01-AC2).
- **Alternativas**: `down -v` (toda subida do zero; a idempotência só seria exercitada por teste).

## 5. Nome do projeto Compose e portas

- **Decisão**: `name: catraca` no `compose.yaml`; usuário e banco do Postgres `catraca` (a senha fica no próprio compose, só para a rede interna); a aplicação publica a porta 3000 (`$WEB` = `$API` = `http://localhost:3000`); o banco não publica porta no host.
- **Porquê**: o nome fixo torna "nenhum container do projeto" verificável com `docker ps --filter label=com.docker.compose.project=catraca`, em qualquer pasta clonada. Sem porta do banco no host, não há conflito com um Postgres local e só uma porta precisa ser conferida depois de derrubar.
- **Porta ocupada**: o `ferramentas/subir.mjs` tenta ouvir na porta 3000 antes do `docker compose up`. Se outro processo a ocupa, sai com código 1 e a mensagem "A porta 3000 está ocupada por outro processo…"; se quem a ocupa é a própria aplicação já no ar, segue. Não basta confiar no Docker: no Docker nativo do Linux ele recusa a porta ocupada, mas no Docker Desktop (macOS, Windows com WSL) a porta é publicada fora do ambiente de quem roda o comando, a subida termina com código 0 e o `curl` passa a falar com o outro processo.

## 6. TypeScript sem build

- **Decisão**: o Node 26 executa `.ts` direto (remoção de tipos); o `tsconfig.json` usa `erasableSyntaxOnly` e `allowImportingTsExtensions` com `noEmit`, e o `tsc` 7.0.2 só checa tipos nos gates.
- **Porquê**: sem `tsx` nem pasta `dist`, a imagem roda o mesmo código que os testes; uma dependência a menos (princípio V).
- **Consequência**: sem `enum` nem `namespace`; imports com a extensão `.ts`.

## 7. Estrutura do banco e seed

- **Decisão**: arquivos SQL numerados em `db/migracoes/`, aplicados na partida da aplicação por `src/banco/migrar.ts`, que registra cada um na tabela `migracoes` e roda sob `pg_advisory_lock` (dois processos não aplicam a mesma migração). A seed roda em seguida com `INSERT … ON CONFLICT DO NOTHING`.
- **Porquê**: "a subida aplica a estrutura do banco e carrega a seed, sem nenhum outro passo"; sem biblioteca de migração (princípio V).
- **Alternativas**: `node-pg-migrate` ou similar (dependência para algo de 30 linhas).

## 8. Sessão e senha

- **Decisão**: sessão no banco (tabela `sessoes`, token aleatório de 32 bytes do `crypto.randomBytes`), cookie `sessao` `HttpOnly`, `SameSite=Lax`, `Path=/`; expira 8 horas depois do login e é apagada no "Sair". Senha com `scrypt` do `node:crypto`, sal aleatório por conta, guardada como `scrypt$<sal>$<hash>` e conferida com `timingSafeEqual`.
- **Porquê**: a sessão no banco sobrevive a um reinício da aplicação e vale com mais de um processo; `scrypt` vem com o Node.
- **Plugins**: `@fastify/cookie` 11.1.5 (ler e gravar o cookie), `@fastify/formbody` 9.0.2 (formulários `application/x-www-form-urlencoded`), `@fastify/view` 12.0.1 (integra o Eta ao `reply.view`). Os três são oficiais do Fastify e dependem de `fastify-plugin` 6.

## 9. Gateway no modo padrão

- **Decisão**: `config.ts` lê `GATEWAY_MODO`, com padrão `simulado`; qualquer outro valor faz a aplicação recusar a partida com uma mensagem, porque só o modo simulado existe. A partida registra no log a linha `Gateway: simulado`, para que o modo seja observável sem ler o código. O comportamento do gateway simulado é da F03.
- **Porquê**: F01-AC5 e a regra 5 do fluxo de trabalho: subir sem nenhuma chave de pagamento.

## 10. Valores da seed

| Conta | E-mail | Senha | Papel |
|---|---|---|---|
| Organizador A | `organizador.a@catraca.local` | `catraca-org-a` | organizador |
| Organizador B | `organizador.b@catraca.local` | `catraca-org-b` | organizador |
| Participante | `participante@catraca.local` | `catraca-participante` | participante |

Chave de parceiro: `catraca-parceiro-demo`. Os valores vão para o README (seção Credenciais).
