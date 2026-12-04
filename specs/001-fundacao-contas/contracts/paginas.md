# Contrato de interface: páginas e rotas da F01

Formulários enviados como `application/x-www-form-urlencoded`. Redirecionamentos com `303 See Other`.

| Rota | Quem | Resposta |
|---|---|---|
| `GET /saude` | qualquer um | `200` `{"status":"ok"}` depois de migrações e seed |
| `GET /` | qualquer um | `200`; página inicial (vitrine, sem eventos até a F02) com o cabeçalho |
| `GET /criar-conta` | visitante | `200` formulário com `nome`, `email`, `senha`; logado → `303` para `/` |
| `POST /criar-conta` | visitante | válido: cria participante, grava o cookie `sessao`, `303` para `/`. Inválido: `422` com o formulário, os valores digitados (menos a senha) e o erro ao lado de cada campo. E-mail existente: `422` com "Este e-mail já está em uso" no campo `email` |
| `GET /entrar` | visitante | `200` formulário com `email`, `senha`; logado → `303` para `/` |
| `POST /entrar` | visitante | certo: cookie `sessao`, `303` para `/organizador` (organizador) ou `/` (participante). Errado: `401` com o formulário e "E-mail ou senha incorretos" |
| `POST /sair` | logado | apaga a sessão e o cookie, `303` para `/` |
| `GET /organizador` e todo `/organizador/*` | organizador | `200`. Visitante ou sessão expirada: `303` para `/entrar`. Participante: `403` página "Acesso negado", sem dado algum da área |

## Cabeçalho (todas as páginas)

- Visitante: links "Entrar" e "Criar conta".
- Logado: o nome da conta e o botão "Sair" (formulário `POST /sair`).
- Organizador: também o link "Área do organizador" para `/organizador`.

## Mensagens literais

| Situação | Mensagem |
|---|---|
| E-mail já cadastrado | `Este e-mail já está em uso` |
| Credenciais erradas | `E-mail ou senha incorretos` |
| Campo obrigatório vazio | `Campo obrigatório` |
| E-mail em formato inválido | `E-mail inválido` |
| Participante na área de organizador | `Acesso negado` |
