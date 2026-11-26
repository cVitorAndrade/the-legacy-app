# Pacotes Compartilhados (`packages/*`) — Diretrizes

## `@repo/database` (`packages/database`)
- Centraliza o `schema.prisma` (`packages/database/prisma/schema.prisma`) e reexporta todos os tipos e o `PrismaClient` em `src/index.ts`.
- **Prisma v7 com Driver Adapter:** O datasource `db` não declara `url` diretamente no `schema.prisma`; a conexão em runtime é instanciada no `PrismaService` da API usando `pg.Pool` + `PrismaPg` (`@prisma/adapter-pg`).
- **Convenções de Modelagem Prisma:**
  - Nomes de models em `PascalCase` no singular (`User`, `Identity`, `RefreshTokenSession`, `Community`, `Club`, `Season`, `Competition`, `Player`, `Auction`, etc.).
  - Sempre mapeie o nome físico da tabela em `snake_case` plural com `@@map("nome_da_tabela")`.
  - Chaves primárias UUID (`id String @id`) geradas na camada de domínio da aplicação (`randomUUID()`).
  - Defina índices explícitos (`@@index([...])`) para chaves estrangeiras de busca frequente, hashes de token e `communityId` (isolamento multi-tenant).
- Após qualquer alteração em `schema.prisma`, execute `pnpm --filter @repo/database generate` para atualizar os tipos consumidos por `apps/api`.

## `@repo/ui` (`packages/ui`)
- Biblioteca de componentes de interface compartilhada entre `apps/web` e `apps/docs`.
- **Regras de Componentes:**
  - Named exports apenas (`export { Component }` ou `export function Component`).
  - Adicione `"use client";` no topo apenas dos componentes que utilizam hooks do React ou primitives interativos do Radix UI.
  - Use `cn(...)` de `@repo/ui/lib/utils` (`clsx` + `tailwind-merge`) e `cva` (`class-variance-authority`) para variantes.
  - Sempre que criar ou editar um componente em `packages/ui/src/components/ui/`, compile o pacote (`pnpm --filter @repo/ui build:components` e `pnpm --filter @repo/ui build:styles`) pois `package.json` exporta a partir de `./dist/*`.

## `@repo/tailwind-config` (`packages/tailwind-config`)
- Define todos os tokens de tema em Tailwind CSS v4 (`shared-styles.css`) via variáveis CSS (`:root, .dark`) e `@theme inline`.
- Qualquer novo token de cor, sombra, fonte ou animação compartilhado entre aplicações deve ser registrado em `packages/tailwind-config/shared-styles.css` e referenciado via classes utilitárias do Tailwind (evite cores hexadecimais hardcoded nas páginas quando houver token semântico equivalente).
