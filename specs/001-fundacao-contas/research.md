# Pesquisa: Fundação e contas

Cada decisão com o que foi escolhido, o porquê e as alternativas consideradas. Versões conferidas no registro do npm e no Docker Hub em 2026-12-04.

## 1. Forma dos comandos do harness

- **Decisão**: scripts do `package.json`: `npm run subir`, `npm run derrubar` e `npm run gates`. Nenhum deles precisa de `npm install`: `derrubar` chama o Docker Compose, e `subir` e `gates` chamam `ferramentas/subir.mjs` e `ferramentas/gates.mjs`, que só usam módulos do próprio Node. Os scripts do produto ficam em `ferramentas/`.
- **Porquê**: o Node.js é garantido na máquina de quem avalia (enunciado, "Tecnologias e restrições"); os comandos ficam curtos no README e no `AGENTS.md` e cada um mora num lugar só.
- **Alternativas**: `docker compose` direto (comandos longos e o projeto dos gates escrito por extenso); scripts shell (mais um tipo de arquivo a manter).

| Comando | O que roda |
|---|---|
| `npm run subir` | `node ferramentas/subir.mjs`: garante a instância de PostgreSQL e o banco da cópia, escolhe a porta e roda `docker compose up -d --build --wait app` (§11, §12) |
| `npm run derrubar` | `node ferramentas/derrubar.mjs`: encerra a aplicação da cópia e, se ninguém mais a usa, a instância de PostgreSQL (§11) |
| `npm run gates` | `node ferramentas/gates.mjs` (§3) |
| `npm run nova-worktree -- <branch>` | `node ferramentas/nova-worktree.mjs`: cria a worktree com o `.env` dela (§12) |

## 2. A subida só devolve o terminal com o produto respondendo

- **Decisão**: `docker compose up --wait` com healthcheck nos dois serviços. O do banco usa `pg_isready`; o da aplicação faz `GET /saude` com o `fetch` do próprio Node (a imagem slim não tem `curl`). `/saude` só responde 200 depois que as migrações e a seed terminaram, porque o servidor só começa a ouvir depois delas.
- **Porquê**: quem avalia roda o `curl` logo depois do comando; sem a espera, recebe "conexão recusada".
- **Alternativas**: um laço de espera num script (reimplementa o que o `--wait` já faz).

## 3. Os gates rodam em container, num projeto à parte

- **Decisão** (emendada em 2026-12-05): `compose.gates.yaml` só com o serviço `gates`, construído do estágio `teste` do Dockerfile, que roda `npm run typecheck && npm run lint && npm test` (o lint entrou depois, com o CI) ligado à rede da instância única de PostgreSQL (§11). O `ferramentas/gates.mjs` sorteia um sufixo (`randomBytes(3)`, 6 caracteres hexadecimais), cria o banco `<banco da cópia>_<sufixo>` na instância, roda `docker compose -p catraca-gates-<sufixo> -f compose.gates.yaml run --rm --build gates` com esse banco, guarda o código de saída e, sempre: derruba o projeto `catraca-gates-<sufixo>`, apaga o banco (`dropdb --force`) e, se foi ele que subiu a instância e ninguém mais a usa, encerra a instância. Sai com o código guardado.
- **Porquê**: não depende da versão do Node instalada na máquina (o enunciado garante só "LTS"), testa contra o Postgres real (constitution, princípio IV), não toca nos dados das cópias no ar e não deixa container nem banco depois. O sufixo aleatório no banco e no nome do projeto deixa dois gates rodarem ao mesmo tempo, mesmo no mesmo checkout.
- **Alternativas**: um Postgres descartável em `tmpfs` por execução (era o desenho anterior: uma instância a mais por execução, contra a decisão de uma instância só); no host com `npm ci` (depende do Node local).

## 4. O volume do banco sobrevive ao derrubar

- **Decisão**: volume nomeado `dados` do projeto `catraca-banco` (§11), montado em `/var/lib/postgresql` (a partir do Postgres 18, a imagem guarda os dados em `/var/lib/postgresql/18/docker` e espera o volume no diretório pai; conferir na página da imagem ao implementar). `npm run derrubar` não usa `-v`.
- **Porquê**: "derrubar encerra tudo que a subida iniciou" trata de containers e portas; manter os dados faz cada subida provar que a seed é idempotente (F01-AC2).
- **Alternativas**: `down -v` (toda subida do zero; a idempotência só seria exercitada por teste).

## 5. Nome do projeto Compose e portas

- **Decisão**: `name: catraca` no `compose.yaml` (só a aplicação) e `name: catraca-banco` no `compose.banco.yaml` (a instância de PostgreSQL); usuário e banco padrão do Postgres `catraca` (a senha fica no próprio compose, só para a rede interna); a aplicação publica a porta 3000 (`$WEB` = `$API` = `http://localhost:3000`); o banco não publica porta no host. Numa worktree, o `.env` troca o nome do projeto da aplicação (`COMPOSE_PROJECT_NAME`) e a porta (§12).
- **Porquê**: todo container do produto tem nome começando com `catraca`, então "nenhum container do projeto" é verificável com `docker ps --filter name=catraca`, em qualquer pasta clonada. Sem porta do banco no host, não há conflito com um Postgres local e só a porta da aplicação precisa ser conferida depois de derrubar.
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

## 11. Uma instância de PostgreSQL, um banco por cópia

- **Decisão** (emenda de 2026-12-05): o PostgreSQL sai do `compose.yaml` para o `compose.banco.yaml`, projeto `catraca-banco`, com o volume `dados` e a rede `catraca-rede` (nome fixo). A aplicação e os gates entram nessa rede como rede externa e chegam ao banco pelo nome `banco`. Toda cópia do produto usa essa mesma instância; o que muda é o banco: `CATRACA_BANCO` (padrão `catraca`). A subida garante a instância (`docker compose -p catraca-banco -f compose.banco.yaml up -d --wait`) e cria o banco da cópia se ele não existir, antes de subir a aplicação.
- **Cuidado com o nome do projeto**: todo comando sobre a instância passa `-p catraca-banco` explicitamente. Numa worktree, o `COMPOSE_PROJECT_NAME` do `.env` tem precedência sobre o `name:` do arquivo; sem o `-p`, a worktree subiria uma segunda instância na mesma rede, com o mesmo nome `banco`, e as conexões cairiam numa ou noutra (aconteceu no primeiro teste do modo worktree).
- **Quem encerra a instância**: `ferramentas/derrubar.mjs` encerra a aplicação da cópia (`docker compose down --remove-orphans`; o `--remove-orphans` também remove o container de banco do desenho antigo) e, se nenhum container fora do projeto `catraca-banco` está ligado à `catraca-rede`, encerra a instância. Num clone único, o de quem avalia, isso é "encerrar tudo o que a subida iniciou" (F01-AC3).
- **Porquê**: escolha do autor, para economizar recursos com várias worktrees no ar, como no curso. Um banco por cópia mantém os dados separados sem uma instância por cópia.
- **Alternativas**: uma instância de PostgreSQL por cópia, com projeto e porta por worktree (isolamento mais forte, mais memória e tempo de subida por worktree).
- **Consequência**: o volume `catraca_banco` do desenho anterior fica órfão nas máquinas que já subiram o produto; os dados de lá não migram (a seed recria as contas na primeira subida).

## 12. Modo worktree: `.env` e faixa de portas

- **Decisão**: sem `.env`, a cópia está no modo padrão (porta 3000, banco `catraca`, projeto `catraca`). Com `.env`, valem:

  | Variável | Exemplo | Uso |
  |---|---|---|
  | `COMPOSE_PROJECT_NAME` | `catraca-f05` | nome do projeto de containers da aplicação (lido pelo próprio Docker Compose) |
  | `CATRACA_BANCO` | `catraca_f05` | banco da cópia na instância única |
  | `CATRACA_PORTAS_APP` | `3001-3010` | faixa de portas do servidor da aplicação |

  A configuração de portas é por servidor (`CATRACA_PORTAS_<SERVIDOR>`), para que um frontend separado, se existir, tenha a própria faixa. A subida usa a primeira porta livre da faixa, em ordem (a mesma checagem de §5, porta a porta); se a aplicação da cópia já está no ar, mantém a porta dela (`docker compose port app 3000`); se a faixa está toda ocupada, sai com 1 e "Nenhuma porta livre na faixa 3001-3010 (CATRACA_PORTAS_APP)…". A porta escolhida vai para o Compose em `CATRACA_PORTA_APP`, e o comando termina com "Produto no ar em http://localhost:<porta>". Nomes inválidos (`CATRACA_BANCO` fora de `^[a-z][a-z0-9_]*$`, faixa fora de `NNNN-NNNN`) param a subida antes de criar qualquer coisa.
- **Criação da worktree**: `npm run nova-worktree -- <branch> [base]` cria a worktree numa pasta irmã do clone (`../<pasta do clone>-<branch>`), na branch (criando-a a partir de `base`, padrão `HEAD`, se não existir), e escreve o `.env` com `COMPOSE_PROJECT_NAME=catraca-<branch>`, `CATRACA_BANCO=catraca_<branch com _>` e `CATRACA_PORTAS_APP=3001-3010`.
- **Porquê**: escolha do autor: o clone principal, que é o de quem avalia, fica na 3000 sem configurar nada; as worktrees, para desenvolver em paralelo, ficam numa faixa previsível, não aleatória. O `.env` é lido pelo próprio Docker Compose, então qualquer `docker compose` rodado na worktree já fala com o projeto dela.
- **Alternativas**: porta aleatória (imprevisível para quem abre o navegador); porta fixa por worktree sem checagem (colide quando duas worktrees escolhem a mesma).
- **Testes**: os scripts de `ferramentas/` não entram na imagem dos gates; o comportamento deles é verificado no teste independente da História 5 e nos itens do contrato, como o restante do harness (T021).
