# syntax=docker/dockerfile:1.7

# ==============================================================================
# THE LEGACY — API NestJS (node:22-bookworm-slim, glibc, multi-arch / linux/arm64)
# ==============================================================================
# Utiliza `turbo prune api --docker` para descobrir e compilar automaticamente
# todos os pacotes workspace dependentes (atuais e futuros, ex.: @repo/contracts)
# sem hardcode de diretórios neste Dockerfile.
# ==============================================================================

FROM node:22-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_HOME="/usr/local/share/corepack"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0

RUN mkdir -p "$PNPM_HOME" "$COREPACK_HOME" \
  && corepack enable \
  && corepack prepare pnpm@10.19.0 --activate \
  && chmod -R a+rX "$COREPACK_HOME"

# ------------------------------------------------------------------------------
# Stage 1: Podar monorepo dinamicamente para o grafo de `api`
# ------------------------------------------------------------------------------
FROM base AS pruner

WORKDIR /app

RUN pnpm add -g turbo@2.9.4

COPY . .

RUN turbo prune api --docker

# ------------------------------------------------------------------------------
# Stage 2: Instalar todas as deps, gerar Prisma Client e compilar workspace `api`
# ------------------------------------------------------------------------------
FROM base AS builder

WORKDIR /app

# OpenSSL/CA para Prisma engines (debian-openssl-3.0.x) e toolchain de fallback para módulos nativos em ARM64
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

# `out/json/` inclui package.json, pnpm-lock.yaml, pnpm-workspace.yaml (onlyBuiltDependencies) e .npmrc
COPY --from=pruner /app/out/json/ .

RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .

# Gera tipos e runtime do @prisma/client antes do build TypeScript
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" \
  pnpm --filter @repo/database exec prisma generate

# Compila todas as dependências ^build (ex.: @repo/draft-core, futuro @repo/contracts) e apps/api
RUN pnpm exec turbo run build --filter=api

# Coleta dinamicamente todos os artefatos de runtime dos workspaces podados (zero hardcode de nomes de pacotes)
RUN mkdir -p /compiled/apps/api /compiled/packages \
  && cp -a /app/apps/api/dist /compiled/apps/api/dist \
  && for pkg in /app/packages/*; do \
       [ -d "$pkg" ] || continue; \
       pkg_name="$(basename "$pkg")"; \
       mkdir -p "/compiled/packages/${pkg_name}"; \
       if [ -d "${pkg}/dist" ]; then cp -a "${pkg}/dist" "/compiled/packages/${pkg_name}/dist"; fi; \
       if [ -d "${pkg}/prisma" ]; then cp -a "${pkg}/prisma" "/compiled/packages/${pkg_name}/prisma"; fi; \
       if [ -f "${pkg}/prisma.config.ts" ]; then cp -a "${pkg}/prisma.config.ts" "/compiled/packages/${pkg_name}/prisma.config.ts"; fi; \
       if [ ! -d "${pkg}/dist" ] && [ -d "${pkg}/src" ]; then cp -a "${pkg}/src" "/compiled/packages/${pkg_name}/src"; fi; \
     done

# ------------------------------------------------------------------------------
# Stage 3: Instalar apenas dependências de produção + gerar @prisma/client limpo
# ------------------------------------------------------------------------------
FROM base AS prod-deps

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY --from=pruner /app/out/json/ .

RUN pnpm install --prod --frozen-lockfile

COPY --from=builder /compiled/ .

RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" \
  pnpm --filter @repo/database exec prisma generate

# ------------------------------------------------------------------------------
# Stage 4: Runtime enxuto (non-root `node`, Debian slim glibc, ARM64-ready)
# ------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /data/opt \
  && chown -R node:node /app /data/opt

ENV NODE_ENV=production
ENV API_PORT=3001
ENV OPT_STORAGE_DIR=/data/opt

COPY --from=prod-deps --chown=node:node /app /app

USER node

EXPOSE 3001

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD sh -c 'curl -fsS "http://127.0.0.1:${API_PORT:-3001}/health" >/dev/null || exit 1'

# Aplica migrações pendentes (`prisma migrate deploy`) antes de transferir PID 1 para `node`
CMD ["sh", "-c", "(cd /app/packages/database && ./node_modules/.bin/prisma migrate deploy) && exec node /app/apps/api/dist/main.js"]
