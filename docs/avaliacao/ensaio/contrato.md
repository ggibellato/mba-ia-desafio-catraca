# Contrato do ensaio: artefatos de processo

**Objetivo**: exercitar o protocolo de avaliação (`.claude/agents/avaliador.md`) antes da primeira feature, contra o que já existe no repositório. Não é uma feature do PRD.

## Pré-requisitos de ambiente

- **Ambiente**: um clone do repositório no commit avaliado, com Git, Node.js LTS e Python 3. Nenhum serviço precisa estar no ar, exceto onde o item pede.
- **Dados**: nenhum.
- **Endereços e variáveis**: nenhum.
- **Estado inicial**: o commit avaliado, sem alterações locais.

## Itens verificáveis

| Item | O que fazer (comando ou ação) | Resultado esperado (observável) |
|---|---|---|
| E1 | `grep -nE '\[[A-Z_]+\]' .specify/memory/constitution.md; echo "saida=$?"` | nenhuma linha encontrada e `saida=1` |
| E2 | `grep -c 'Consome e Provê' .specify/templates/spec-template.md .specify/templates/plan-template.md` e `grep -c 'Critérios cross-feature' .specify/templates/spec-template.md .specify/templates/plan-template.md` | contagem maior que zero nos dois arquivos, nas duas buscas |
| E3 | `node -e "const e=JSON.parse(require('fs').readFileSync('docs/estado.json'));console.log(e.features.map(f=>f.id+':'+f.status).join(' '))"` | `F01:pendente F02:pendente F03:pendente F04:pendente F05:pendente F06:pendente F07:pendente` |
| E4 | `grep -A3 'before_specify:' .specify/extensions.yml` | mostra `command: speckit.git.feature` e `optional: false` |
| E5 | rodar o comando de subida indicado no `AGENTS.md` e, em seguida, `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000` | o comando de subida termina com código 0 e o `curl` devolve `200` |

## Mapeamento critério → itens

| O que o ensaio verifica | Itens |
|---|---|
| A constitution não tem placeholders do template | E1 |
| Os templates têm Consome e Provê e Critérios cross-feature | E2 |
| O estado lista as sete features do PRD | E3 |
| A extensão `git` cria a branch antes de especificar | E4 |
| O harness sobe com um comando | E5 |
