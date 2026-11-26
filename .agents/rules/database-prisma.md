---
trigger: glob
globs: "packages/database/**/*, **/prisma/**/*"
description: "Regras de modelagem Prisma v7, migrations, convenções de tabela e integridade financeira/multi-tenant em packages/database."
---

# Regras de Banco de Dados & Prisma (`@repo/database`)

Ao editar `packages/database/prisma/schema.prisma` ou arquivos relacionados ao banco:

1. **Convenções de Schema:**
   - Nomes de models em `PascalCase` singular (ex.: `Community`, `CommunityMember`, `ClubPlayer`, `FinancialTransaction`).
   - Campos em `camelCase` e mapeamento de tabela obrigatório em `snake_case` plural com `@@map("nome_da_tabela")`.
   - IDs primários sempre `id String @id` (UUID gerado pela entidade de domínio no backend).
   - Timestamps explícitos: `createdAt DateTime` e, quando mutável, `updatedAt DateTime @updatedAt`.
2. **Isolamento Multi-Tenant e Índices:**
   - Tabelas pertencentes a uma federação/comunidade devem possuir `communityId String` (ou vínculo estrito via `seasonId` / `competitionId` / `clubId`) com relação explícita e `@@index([communityId])`.
   - Adicione `@@index` em todas as chaves estrangeiras usadas em filtros frequentes (`userId`, `clubId`, `seasonId`, `competitionId`, `auctionId`, `playerId`) e constraints `@@unique` compostas quando aplicável (ex.: membro único por `[communityId, userId]`, classificação única por `[competitionId, clubId]`).
3. **Valores Monetários:**
   - Para orçamentos, lances, salários, multas rescisórias e transações financeiras (`startingBid`, `currentBid`, `salary`, `currentBudget`, `amount`), utilize `Decimal` do Prisma (`@db.Decimal(15, 2)`) ou inteiro em centavos/unidades inteiras de forma consistente — nunca `Float`, para evitar erros de arredondamento em leilões e saldos de clubes.
4. **Prisma v7 Workflow:**
   - Os scripts do `@repo/database` carregam automaticamente o `.env` da raiz via `dotenv -e ../../.env`.
   - Sempre gere o cliente com `pnpm --filter @repo/database generate` após alterar o `schema.prisma`.
