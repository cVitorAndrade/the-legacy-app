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
3. **Crie e Aplique a Migration (sempre pela CLI oficial do Prisma):**
   - **Proibido criar pastas/arquivos de migration manualmente** (`mkdir` / `prisma migrate diff`). Toda migration versionada nasce exclusivamente pela CLI:
     `pnpm --filter @repo/database exec dotenv -e ../../.env -- prisma migrate dev --create-only --name <nome>`
   - Se o comando exigir confirmação interativa (`⚠️ Warnings`) e o ambiente do agente recusar por ser não-interativo (mesmo via TTY), **pare e peça ao desenvolvedor para rodar o comando no terminal interativo**. Nunca contorne criando a pasta manualmente nem mascarando variáveis de ambiente do agente.
   - Depois que a CLI gerar o `migration.sql`, revise-o, adicione `CHECK`s/índices parciais/triggers SQL quando aplicável (`.agents/rules/migracoes-e-schema.md`) e aplique com `pnpm --filter @repo/database exec dotenv -e ../../.env -- prisma migrate deploy`.
   - Em desenvolvimento prototipado descartável: `pnpm --filter @repo/database push`.
4. **Atualize a Camada de Infraestrutura em `apps/api`:**
   - Crie ou atualize a Entidade de Domínio (`domain/entities/<name>.entity.ts`).
   - Crie ou atualize o Mapper (`infrastructure/database/prisma/mappers/prisma-<name>.mapper.ts`) convertendo `toPersistence` e `toDomain`.
   - Crie ou atualize o Repositório (`infrastructure/database/prisma/repositories/prisma-<name>.repository.ts`).
