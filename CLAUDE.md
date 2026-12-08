> A porta de entrada dos agentes deste projeto é o [`AGENTS.md`](AGENTS.md): comandos, regras do projeto e mapa dos artefatos estão lá. Este arquivo guarda o contexto de estudo do desafio.

# Contexto

- Desafio **Catraca: do brief ao produto em modo agente**, do módulo "Desenvolvimento em modo agente" do MBA em Engenharia de Software com IA (Full Cycle).
- O que o desafio avalia: construir um MVP por agentes com cinco peças:
  - um PRD que conecta as features (provê/consome, grafo, waves, critérios cross-feature);
  - spec, plano e contrato por feature;
  - avaliação independente do implementador;
  - uma wave em paralelo integrada por PRs;
  - um harness que sobe, derruba e roda os gates com um comando cada.
- Referência principal: `EXERCICIO.md`. É a fonte da verdade; em divergência, vale ele.
- Plano de execução: `PLANO.md`. Siga a etapa em que o usuário está.
- Esta é a segunda tentativa. A primeira está em `tentativa-1/`, na pasta do desafio no Windows. O `DECISOES.md` dela guarda as decisões reaproveitadas aqui.
- Este arquivo é versionado no repositório e atualizado ao longo do trabalho. O ponteiro para o `AGENTS.md` fica sempre no topo, por exigência do enunciado. Comandos e regras do projeto moram no `AGENTS.md`, não aqui.

# Organização

- Não há starter. O repositório `mba-ia-desafio-catraca` nasce vazio, criado com `gh repo create mba-ia-desafio-catraca --public --clone`.
- Clone de trabalho, no Linux (WSL), dentro do espelho da pasta do desafio:
  `~/dev/fullcycle-mba-ai/material-do-curso/desafios/Catraca do brief ao produto em modo agente/mba-ia-desafio-catraca`
  O caminho tem espaços: use sempre aspas.
- Origem do material: `/mnt/e/dev/fullcycle-mba-ai/material-do-curso/desafios/Catraca do brief ao produto em modo agente/`. Na Etapa 0 são copiados de lá o `EXERCICIO.md`, o `PLANO.md` e este `CLAUDE.md`; dali em diante vale a cópia do clone. A skill adaptada e os testes vêm de `tentativa-1/` (Etapa 2).
- O material pessoal fica na raiz do clone, fora do Git, no `.git/info/exclude` com as linhas ancoradas na raiz:
  - `/EXERCICIO.md`;
  - `/PLANO.md`;
  - `/NOTAS.md`, o diário de progresso;
  - `/scripts/`, a validação pessoal.

  O `.testes/`, com o progresso das validações, vai no `.gitignore`. O `CLAUDE.md` **é** versionado.
- A pasta `scripts/` da raiz é pessoal. Os scripts do produto ficam em outro lugar (decidido no plano da F01). Nunca crie arquivo de produto em `scripts/`: ele não seria commitado.
- Arquivos protegidos: não há arquivos de terceiros. A única regra de imutabilidade é a dos relatórios de avaliação (ver "Regras não negociáveis").
- As worktrees da wave paralela têm este `CLAUDE.md`, mas não o `PLANO.md`, o `EXERCICIO.md` nem o `NOTAS.md`. Lá os implementadores trabalham com o `AGENTS.md`, o PRD e `specs/`. As regras "Do processo de estudo" valem para a sessão de coordenação, não para o implementador.

# Comandos

- Subir, derrubar e gates: `npm run subir`, `npm run derrubar`, `npm run gates` (decididos na spec da F01; existem depois da Etapa 9). A referência é o `AGENTS.md`.
- Inicializar o Spec Kit (Etapa 1): `specify init --here --force --non-interactive --integration claude --script sh`.
- Spec Kit, por feature: `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`. Regras do projeto: `/speckit-constitution`.
- PRD: a skill `prd-writer` do desafio, em `.claude/skills/prd-writer/`. Para conferir as asserções estruturais: `python3 docs/prd-writer-evals/grade_prd.py docs/PRD.md .testes/grading-prd.json`.
- Avaliação independente: o protocolo é definido na Etapa 7.
- Validar a etapa atual: `python3 scripts/validar_etapas.py` (ou `--etapa N`). Avaliador local: `python3 scripts/avaliador.py`, que existe a partir da Etapa 16.
- Datas dos commits de um PR: `gh pr view <n> --json commits --jq '.commits[0].committedDate, .commits[-1].committedDate'`.
- Histórico de um relatório (precisa mostrar um único commit): `git log --format="%h %ad" --date=iso -- <caminho>`.

# Decisões já tomadas

- Stack do produto: TypeScript sobre Node.js v26.14.0 (LTS em 2026-12-04), instalado pelo nvm do WSL como `default`. Decididos na Etapa 5 (versões e fontes no `NOTAS.md`, regras na constitution `.specify/memory/constitution.md`): Fastify 5.12.8 + Eta 4.6.1 (páginas renderizadas no servidor e API num processo), PostgreSQL 18.7 em container com `pg` 8.23.1, Vitest 5.1.2 (unidade, integração contra o Postgres real, ponta a ponta por HTTP).
- R07: hipótese = UPDATE condicional (`ocupadas < lotação`) na transação do INSERT; a prova (Etapa 14) reprova contra contar-e-inserir. Trabalho do gateway persistido no banco e retomado após reinício.
- Templates do Spec Kit em português, com o nome original das seções entre parênteses e as seções Consome e Provê e Critérios cross-feature.
- Ambiente: tudo no WSL (Ubuntu), com o Docker, no clone em `~/dev/...`. Em shell não interativo o nvm não carrega: use um terminal interativo, `bash -lic` ou `. ~/.nvm/nvm.sh`.
- Agente principal: Claude Code. Especificação: GitHub Spec Kit 1.4.7, com scripts de shell e integração Claude. Os templates vão em português; o que o exercício pede entra obrigatoriamente; as seções *mandatory* ficam.
- PRD: `docs/PRD.md`, gerado pela **versão do desafio** da skill `prd-writer`. A adaptação foi feita e testada na tentativa 1 (original 2/7, adaptada 7/7) e é reaproveitada em dois commits: a cópia original e a adaptação. Os testes vão para `docs/prd-writer-evals/`. A skill original usa CRLF, e a cópia preserva. Se a auditoria achar uma lacuna, a correção vai para a skill, com a `skill-creator`, e o PRD é gerado de novo.
- Contrato de cada feature: um `contrato.md` próprio na pasta da feature. O `contracts/` do `/speckit-plan` é contrato de interface, outra coisa.
- Versões: anotadas no `NOTAS.md` com a fonte; nunca escritas de memória.
- Ficam em aberto, porque são objeto do exercício. Na etapa delas, apresente as opções, os trade-offs e uma recomendação; o usuário escolhe.
  - a divisão em features, o grafo e as waves (Etapas 3 e 4);
  - framework, banco e testes (Etapa 5);
  - como garantir R07 sob concorrência (Etapas 5 e 14);
  - a extensão `git` do Spec Kit: decidida na Etapa 6 (instalada);
  - o isolamento do avaliador, o formato do relatório e o do estado (Etapa 7);
  - a resposta assíncrona do gateway (spec da feature de compra).

# Regras não negociáveis

Copiadas do enunciado:

- "a máquina do avaliador tem só Linux ou macOS, Docker, Git e Node.js LTS, então qualquer runtime além do Node roda em container. No Windows, desenvolva no WSL."
- "um comando sobe tudo a partir de um clone limpo, com a seed carregada, sem nenhum outro passo"; "um comando derruba tudo que a subida iniciou"; "um comando roda os gates do projeto, testes automatizados incluídos, e passa na `main`".
- "a seed cria dois organizadores e um participante e pode rodar de novo sem erro; credenciais e chave de parceiro ficam no README".
- "o modo padrão usa o gateway simulado, sem nenhuma chave real".
- "um `AGENTS.md` na raiz é a porta de entrada dos agentes, com esses comandos, as regras do projeto e o mapa dos artefatos; se a sua ferramenta lê outro arquivo (ex.: `CLAUDE.md`), ele aponta para o `AGENTS.md`."
- "As features são implementadas por agentes, na ordem das waves do PRD. Pelo menos uma wave de duas ou mais features é implementada em paralelo: cada feature na sua branch (em worktree ou equivalente), ao mesmo tempo, integradas à `main` por PRs. A prova é a lista de commits dos PRs no GitHub, que continua lá mesmo com squash e com a branch apagada: o primeiro commit de cada PR da wave é anterior ao último commit dos outros."
- "Quem implementou não avalia. Cada feature é avaliada contra o seu contrato por um agente com contexto separado do implementador (outra sessão ou um subagente novo, de contexto vazio), e cada avaliação gera um relatório novo, que não é alterado depois de commitado."
- "Item reprovado volta para correção e para uma nova avaliação, até o relatório mais recente da feature aprovar tudo."
- "A API de parceiros tem contrato fixo porque o avaliador conversa com ela pela linha de comando." Rotas, campos, status HTTP, códigos de erro e ordem de verificação ficam exatamente como no enunciado. As mensagens de interface (`Ingressos esgotados` e as cinco de R10) são textos exatos.
- "Um repositório público no GitHub, com tudo na branch `main`"; "um projeto por repositório; os PRs da wave paralela continuam visíveis no GitHub".
- "Se qualquer verificação dos passos 1 a 17 falhar, a entrega está incompleta, não importa o que digam os relatórios."

Do processo de estudo:

- Esta sessão é a do **aluno coordenando**. Nunca avalie uma feature na mesma sessão ou no mesmo contexto que a implementou. Nunca edite um relatório de avaliação já commitado: avaliação nova é arquivo novo.
- Não invente requisitos nem escopo; veja o "Fora de escopo" do enunciado. Em dúvida, consulte o `EXERCICIO.md` e pergunte.
- Faça só o escopo da etapa atual e não pule a validação.
- Ao começar uma etapa, escreva primeiro a verificação dela (skill `desafio-scripts`) e só depois execute. Não afrouxe a verificação para ela passar.
- O objetivo é aprender acompanhando:
  - passos pequenos, cada um com o que vai acontecer e por quê, citando a linha do `EXERCICIO.md`;
  - experimentos rodados junto e explicados;
  - nas decisões que o enunciado reserva ao usuário, opções, trade-offs e uma recomendação, e ele escolhe;
  - nas perguntas de entrevista (`prd-writer`, `/speckit-clarify`), uma resposta proposta a partir do enunciado, que ele confirma ou troca.

  Sem questionário nem esqueleto para ele preencher. A explicação existe para ele poder questionar.
- Tudo entra na `main` por PR a partir da Etapa 6. Não faça commit nem push sem pedido explícito. Quando pedido, use Conventional Commits.
- Os entregáveis (README, `AGENTS.md`, PRD, specs, contratos, relatórios, comentários de código, configs) não citam "Etapa N", `PLANO.md`, `NOTAS.md`, `EXERCICIO.md:N` nem "escolha do usuário". Quando precisar, o enunciado é citado pela seção ("enunciado, requisito 4"). Quem lê a entrega nunca viu o plano, e o autor é o aluno.

## Compact Instructions

When compacting context, always preserve:

- The user's original requirements and acceptance criteria.
- Current implementation status.
- Important technical decisions and their rationale.
- Files changed and their responsibilities.
- API contracts, data structures and important code snippets.
- Test results, including failures that remain unresolved.
- Outstanding questions and next steps.

Never:
- Mark unfinished work as completed.
- Replace explicit requirements with assumptions.
- Forget rejected approaches if they explain an important constraint.
- Remove information needed to continue the implementation.

Prioritise task continuity over conversation history.

# Situação atual

- Etapas 0 a 4 concluídas e enviadas (último commit `00e9324 docs: PRD auditado contra o enunciado`). Etapa 5 concluída e enviada (`docs: constitution, stack e templates`).
- PRD: 7 features, waves F01 / F02 / F03 / F04 / F05 + F06 (paralela) / F07, 17 arestas, 78 critérios. O cancelamento do evento é da F02; a F06 só propaga o cancelamento aos ingressos.
- Antes de especificar a wave paralela: decidir o esquema do ingresso, o dono das transições de status e o gatilho da propagação (tabela de colisões no `NOTAS.md`).
- Validações escritas: etapas 0 a 14 (o `etapa_14` confere o teste das 30 compras nos gates, o NOTAS com os passos 2 a 14 e 16, as rodadas, a prova por mutação e os dois rascunhos de decisão, e dispara 5 rodadas da rajada do passo 15 contra o produto no ar; o `etapa_12` está descrito no fim desta seção). O `etapa_11` confere, para a wave paralela do estado: uma worktree por branch `NNN-nome`; o PR de implementação de cada branch (o mais recente que não é só de spec); a sobreposição de datas (primeiro commit de cada PR antes do último do outro); CI verde em cada PR; e a seção "Etapa 11 —" do NOTAS com a decisão de como as sessões rodaram. O `etapa_10` confere, na wave de 2+ features do estado: specs completas (as checagens do `etapa_8`), cada spec citando a outra feature, números de pasta distintos, a seção "Etapa 10 — Especificar a wave paralela" do NOTAS com a tabela de colisões e decisões e o clarify/analyze de cada feature, e o commit `docs: spec, plano e contrato da wave paralela` na `origin/main`. `CONFIG["stack_termos"]` = Fastify, PostgreSQL, Vitest.
- `docs/prd-writer-evals/` está isenta da checagem de vocabulário: o caso de teste lê o brief da cópia local do enunciado, que não é publicada.
- Rode os scripts num terminal interativo do WSL (`bash -lic`): em shell não interativo o nvm não carrega.
- Etapa 6: o harness passa pelo ciclo da F01 (spec na Etapa 8, implementação e avaliação na Etapa 9); a validação da Etapa 6 passa quando a F01 estiver na `main` e o `CONFIG` do harness for preenchido. Extensão `git` do Spec Kit instalada: cada `/speckit-specify` cria a branch `NNN-nome` e muda para ela; voltar à `main` antes de especificar a próxima feature.
- PR #1 (extensão `git`) e PR #2 (Etapa 7: modelos de contrato e relatório, subagente `avaliador`, `docs/estado.json`, `AGENTS.md`, ensaio) mergeados. PRs com relatório de avaliação usam merge commit, nunca squash: o commit avaliado precisa existir na `main`.
- O avaliador roda com `claude -p` dentro do clone (Claude Code do WSL logado); `model: inherit` usa o padrão do WSL (Sonnet 5.5 no ensaio).
- Etapa 8 concluída (PR #3, merge commit `e9e6ba6`): F01 especificada em `specs/001-fundacao-contas/` (spec, plano, pesquisa, modelo de dados, páginas, tarefas e contrato C1–C23). Comandos do harness: `npm run subir`, `npm run derrubar`, `npm run gates` (gates em container, projeto `catraca-gates`); `$WEB` = `http://localhost:3000`; o derrubar mantém o volume. `CONFIG` do harness preenchido. Critérios X-F01-… ficam nos contratos das consumidoras (F02, F03, F04).
- Etapa 9 concluída: F01 implementada (34 tarefas), avaliada em 1 rodada (23/23 APROVADO, relatório `specs/001-fundacao-contas/avaliacoes/2026-12-05-0815.md`, commit avaliado `b8f9720`) e na `main`. O PR #4 entrou por rebase por engano; o PR #5 (merge commit sem diff, `6a6200c`) pôs o `b8f9720` de volta na história. Ao mergear PR com relatório, escolher "Create a merge commit" ou `gh pr merge N --merge`.
- Scripts do produto em `ferramentas/` (a `scripts/` é pessoal). `npm run subir` confere a porta 3000 antes do Compose, porque no Docker Desktop a porta ocupada não falha.
- Rode `npm` num terminal do WSL com o nvm carregado: `type -a npm` deve mostrar `~/.nvm/...` primeiro; o `npm` do Windows (`/mnt/c/nvm4w`) falha com caminho `\\wsl.localhost`.
- Ordem reordenada (decisão registrada no NOTAS.md): F02, F03 e F04 em sequência pelo ciclo das Etapas 8 e 9 (validação: `--etapa 13 --feature FNN`), depois a wave paralela F05 + F06 (Etapas 10 a 12), por fim a F07. Seção do NOTAS por feature: "Etapa 13 — FNN".
- Harness em paralelo (emenda da F01, PR #6, merge `360f11f`): uma instância de PostgreSQL (`compose.banco.yaml`, projeto `catraca-banco`), um banco por cópia. Clone principal sem `.env`: porta 3000, banco `catraca`. Worktree: `npm run nova-worktree -- <branch>` cria a pasta irmã com `.env` copiado do `.env.example` (`CATRACA_PORTAS_APP=3001-3010`) mais `COMPOSE_PROJECT_NAME` e `CATRACA_BANCO` derivados da branch. Gates em banco descartável `<banco>_<sufixo>`. Consulta ao banco: `docker compose -p catraca-banco -f compose.banco.yaml exec -T banco psql -U catraca -d <banco>` (o `-p` é obrigatório numa worktree).
- F02 concluída: spec no PR #7, implementação e relatório no PR #8 (`specs/002-gestao-eventos/avaliacoes/2026-12-05-1513.md`). CI mínimo no PR #9.
- F03 concluída: spec no PR #10, implementação e relatório no PR #12 (`specs/003-compra-vitrine/avaliacoes/2026-12-06-1116.md`, 21/21, commit avaliado `9f0cdd9`), mergeada por merge commit (`4859c47`). Antes de todo push: `/code-review` e `/simplify` (regra da skill `desafio-execucao`).
- Refatoração pós-F03 (quatro frentes do `NOTAS.md`) em 4 commits na branch `refactor/simplificacoes-da-revisao` (um por frente, gates verdes em cada um; `/code-review` e `/simplify` aplicados), mergeada no PR #13 (merge commit `2c92e46`).
- F04 especificada na branch `004-api-parceiros` (spec, plano, pesquisa, modelo, `contracts/api-parceiros.md`, 28 tarefas, contrato C1–C17; estado `especificada`); spec no PR #14 (merge commit `b69bd59`). Implementada na branch `004-api-parceiros` (28/28 tarefas, 324 testes; `/code-review` corrigiu um ReDoS na regra de e-mail, `emailValido` limita a 254 caracteres); avaliada em 1 rodada (17/17 APROVADO, relatório `specs/004-api-parceiros/avaliacoes/2026-12-06-1736.md`, commit avaliado `a9c8eb1`); mergeada no PR #15 (merge commit `1209e2f`); `--etapa 13 --feature F04 --gerenciar`: 39 ok. Próximo: a wave paralela F05 + F06 (Etapas 10 a 12).
- Etapa 10: colisões decididas (tabela no `NOTAS.md`): laço da F06 lê o banco; pasta própria por feature (`src/checkin/`, `src/cancelamento/`); `UPDATE` condicional com travas evento → ingresso. F05 (`specs/005-checkin`, contrato C1–C14) e F06 (`specs/006-estorno-cancelamento`, contrato C1–C11) especificadas na branch `006-estorno-cancelamento` (que contém a `005-checkin`); PR #16 mergeado (merge commit `799244a`); `--etapa 10`: 33 ok.
- Etapa 11 em andamento. Decisão sua: sessões em terminais/tmux no WSL (`tmux` sessão `wave`, um `claude` por worktree); esta sessão coordena. Worktrees irmãs do clone, criadas por `npm run nova-worktree` a partir de `799244a`: `mba-ia-desafio-catraca-005-checkin` (branch `005-checkin`, banco `catraca_005_checkin`) e `mba-ia-desafio-catraca-006-estorno-cancelamento` (branch `006-estorno-cancelamento`, banco `catraca_006_estorno_cancelamento`); em cada uma, `.specify/feature.json` apontado à mão e `npm ci`. Commits cedo `2a60e9d` (F05) e `280c585` (F06), ambos 22:18:28Z, com PRs rascunho #17 (F05) e #18 (F06), vinculados à sessão. Sessões dos implementadores rodando desde 2026-12-07 18:38Z na sessão tmux `wave` (dois painéis; `tmux attach -t wave`). O pedido para eles: `/speckit-implement`, testes antes, commit e push ao fim de cada fase, não mexer na outra feature, `/code-review` e `/simplify` antes do último push, não avaliar. Próximo: quando terminarem, conferir a sobreposição (`gh pr view N --json commits`), o CI dos dois PRs e `validar_etapas.py --etapa 11`; depois a Etapa 12 (avaliar cada uma com o subagente `avaliador`, mergear, resolver conflitos em `docs/estado.json` e `AGENTS.md`). Este `CLAUDE.md` tem mudanças fora de commit (situação e lista de validações), que entram num PR da wave. Lição: o contrato começa apagando os cookies em `/tmp`. Decisões: ids `evt_N`/`tkt_N`; corpo ilegível sempre `422` (leitor de corpo próprio no plugin `/api/partner`; chave no `onRequest`); e-mail com a regra do cadastro.
- Etapa 11 concluída (`--etapa 11`: 11 ok). Etapa 12: F05 avaliada 14/14 (`specs/005-checkin/avaliacoes/2026-12-07-1905.md`, commit `e303677`), PR #17 merge `54553a0`; F06 avaliada 11/11 (`specs/006-estorno-cancelamento/avaliacoes/2026-12-07-1914.md`, commit `2733fd6`), `main` juntada, apoio de teste `ingressoNoBanco` corrigido (ocupa vaga; sem isso a propagação registrava centenas de erros nos gates combinados), PR #18 merge `65c68a2`. CI verde na `main`; `--etapa 12 --gerenciar`: 36 ok; critérios cruzados conferidos à mão; worktrees e sessão tmux removidas. Validações escritas: etapas 0 a 13 (o `etapa_12` confere PRs da wave mergeados, conclusão de cada feature, sobreposição, worktrees removidas, NOTAS com PRs/relatórios/commits, conflitos e decisão de reavaliar, gates na `main`; o `etapa_11` passa a avisar, em vez de reprovar, a worktree ausente de PR já mergeado). Próximo: F07 (`--etapa 13 --feature F07`).
- F07 especificada na branch `007-painel-evento` (spec com 2 esclarecimentos: painel em qualquer status; milhar com ponto; plano com consulta única; 19 tarefas; contrato C1–C12; estado `especificada`). Próximo: PR da spec (`docs: spec, plano e contrato da wave 6`), depois implementar, avaliar e integrar.
- F07 concluída: implementação `d3182e0` (painel em `src/painel/painel.ts`, consulta única; `/code-review` corrigiu o estouro da receita acima de 2³¹ centavos), avaliada 12/12 (`specs/007-painel-evento/avaliacoes/2026-12-08-0618.md`), PR #21 merge `1b4ed4d`; `--etapa 13` (F02, F03, F04, F07): ok com `--gerenciar`. As 7 features do PRD concluídas. Próximo: Etapa 14 (prova de R07).
- Etapa 14 concluída na `main` `8edbdcd`: passos 2 a 14 e 16 com 54/54 verificações; rajada do passo 15 em 11 de 11 rodadas com 5×202 e 25×409 e o painel em até 5 s; prova por mutação (contar-e-inserir → 9×500; sem a regra do banco → 12 ingressos para 5 lugares); nenhum defeito de encontro; rascunhos de R07 e do gateway no NOTAS. `--etapa 14`: 22 ok. Próximo: Etapa 15.
- Etapa 15 concluída (README com as cinco seções, PR #23; `--etapa 15`: 196 ok). Etapa 16 concluída: avaliador local (`scripts/avaliador.py`, passos 1 a 18) num clone limpo do GitHub, depois de apagar o volume do projeto: 84 ok, 0 falha (a 1ª execução teve 2 falhas do próprio script, na leitura do painel); `--etapa 16`: 8 ok. Desafio concluído e entregue: https://github.com/ggibellato/mba-ia-desafio-catraca
