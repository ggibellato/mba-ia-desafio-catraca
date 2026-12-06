FROM node:26.14.0-slim AS base
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /app

FROM base AS dependencias
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM base AS app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY src ./src
COPY db ./db
COPY views ./views
USER node
EXPOSE 3000
CMD ["node", "src/servidor.ts"]

FROM base AS teste
COPY --from=dependencias /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json vitest.config.ts biome.json ./
COPY src ./src
COPY db ./db
COPY views ./views
COPY tests ./tests
COPY ferramentas ./ferramentas
COPY .env.example README.md ./
CMD ["sh", "-c", "npm run typecheck && npm run lint && npm test"]
