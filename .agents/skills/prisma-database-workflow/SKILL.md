---
name: prisma-database-workflow
description: >-
  Use this skill when the user asks to add or modify database tables, Prisma models,
  relations, enums, or run migrations in packages/database.
---

# Prisma Database Workflow (`@repo/database`)

Procedimento para evoluir o schema do banco de dados PostgreSQL no pacote `packages/database` e integrá-lo com o backend `apps/api`.

## 1. Arquitetura do `@repo/database`

- **Arquivo de Schema:** `packages/database/prisma/schema.prisma`
- **Entrypoint:** `packages/database/src/index.ts` (`export * from "@prisma/client";`)
- **Prisma v7 + Driver Adapter:** O `PrismaService` em `apps/api/src/shared/infrastructure/database/prisma/prisma.service.ts` instancia o `PrismaClient` passando `new PrismaPg(pool)` com a `DATABASE_URL` vinda do `EnvConfig`.
- **Transações via CLS:** O `DatabaseModule` envolve o `PrismaService` em um `Proxy` que redireciona chamadas para `txHost.tx` quando dentro de `TransactionManagerService.execute(...)`.

## 2. Passo a Passo para Alterar o Schema

1. **Edite `packages/database/prisma/schema.prisma`:**
   - Nome do `model` em `PascalCase` singular.
   - Campos em `camelCase`.
   - `id String @id` (o UUID é gerado pela entidade de domínio no backend via `randomUUID()`).
   - Mapeie o nome físico da tabela no final do model com `@@map("snake_case_plural")`.
   - Adicione `@@index([...])` para chaves estrangeiras e campos de busca (`federationId`, `seasonId`, `clubId`, `userId`, `tokenHash`).
   - Use `onDelete: Cascade` em tabelas filhas dependentes quando apropriado.
2. **Gere o Prisma Client:**
   - Execute `pnpm --filter @repo/database generate` (o script usa `dotenv -e ../../.env -- prisma generate`).
3. **Sincronize ou Crie Migration:**
   - Em desenvolvimento prototipado: `pnpm --filter @repo/database push`
   - Para migration versionada: `pnpm --filter @repo/database migrate`
4. **Atualize a Camada de Infraestrutura em `apps/api`:**
   - Crie ou atualize a Entidade de Domínio (`domain/entities/<name>.entity.ts`).
   - Crie ou atualize o Mapper (`infrastructure/database/prisma/mappers/prisma-<name>.mapper.ts`) convertendo `toPersistence` e `toDomain`.
   - Crie ou atualize o Repositório (`infrastructure/database/prisma/repositories/prisma-<name>.repository.ts`).
