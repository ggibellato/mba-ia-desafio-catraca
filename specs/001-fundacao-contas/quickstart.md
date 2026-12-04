# Quickstart: Fundação e contas

Pré-requisitos: Linux ou macOS (no Windows, WSL) com Docker, Git e Node.js LTS; porta 3000 livre.

```bash
git clone <repositório> catraca && cd catraca
npm run subir                      # devolve o terminal com o produto respondendo
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/   # 200
```

Entrar como organizador A da seed:

```bash
curl -s -i -X POST http://localhost:3000/entrar \
  -d 'email=organizador.a@catraca.local' -d 'senha=catraca-org-a' | grep -iE '^(HTTP|location|set-cookie)'
# HTTP/1.1 303, location: /organizador, set-cookie: sessao=...
```

Derrubar e conferir:

```bash
npm run derrubar
docker ps --filter label=com.docker.compose.project=catraca -q   # nada
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/   # 000
```

Gates:

```bash
npm run gates    # typecheck + testes num projeto compose à parte; código 0 e "N passed"
```
