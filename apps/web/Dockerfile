# syntax=docker/dockerfile:1.7

# ==============================================================================
# THE LEGACY — Web Next.js 16 Standalone (node:22-bookworm-slim, glibc, linux/arm64)
# ==============================================================================
# Utiliza `turbo prune web --docker` para descobrir e compilar automaticamente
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
# Stage 1: Podar monorepo dinamicamente para o grafo de `web`
# ------------------------------------------------------------------------------
FROM base AS pruner

WORKDIR /app

RUN pnpm add -g turbo@2.9.4

COPY . .

RUN turbo prune web --docker

# ------------------------------------------------------------------------------
# Stage 2: Instalar dependências e gerar build `output: 'standalone'`
# ------------------------------------------------------------------------------
FROM base AS builder

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# `out/json/` inclui package.json, pnpm-lock.yaml, pnpm-workspace.yaml (onlyBuiltDependencies) e .npmrc
COPY --from=pruner /app/out/json/ .

# Mantém NODE_ENV não-production aqui para instalar devDependencies de build (Tailwind, TypeScript, PostCSS)
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_TELEMETRY_DISABLED=1

RUN test -n "$NEXT_PUBLIC_API_URL" || (echo "ERRO: build-arg NEXT_PUBLIC_API_URL é obrigatório" >&2 && exit 1)

# Compila todas as dependências ^build (@repo/ui, @repo/draft-core, futuro @repo/contracts) e apps/web
RUN NODE_ENV=production pnpm exec turbo run build --filter=web

# ------------------------------------------------------------------------------
# Stage 3: Runtime standalone enxuto (non-root `node`, Debian slim glibc)
# ------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && rm -rf /var/lib/apt/lists/* \
  && chown -R node:node /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public

USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD curl -fsS http://127.0.0.1:3000/login >/dev/null || exit 1

CMD ["node", "apps/web/server.js"]
