---
trigger: model_decision
description: "Use ao editar packages/database/prisma/schema.prisma ou arquivos do pacote @repo/database: convenções de modelagem Prisma v7, mapeamento de tabelas, índices multi-tenant e geração do client."
---

# Regras de Banco de Dados & Prisma (`@repo/database`)

Ao editar `packages/database/prisma/schema.prisma` ou arquivos relacionados ao banco (em conjunto com `.agents/rules/migracoes-e-schema.md` e `docs/adr/0003-modelo-multi-temporada-clubes-permanentes-e-evolucao.md`):

1. **Convenções de Schema:**
   - Nomes de models em `PascalCase` singular (ex.: `Federation`, `FederationMember`, `SeasonClub`, `ClubPlayer`, `FinancialLedgerEntry`).
   - Campos em `camelCase` e mapeamento de tabela obrigatório em `snake_case` plural com `@@map("nome_da_tabela")`.
   - IDs primários sempre `id String @id` (UUID gerado pela entidade de domínio no backend).
   - Timestamps explícitos sempre em UTC com `@db.Timestamptz(3)` (`createdAt DateTime @db.Timestamptz(3)` e, quando mutável, `updatedAt DateTime @updatedAt @db.Timestamptz(3)`, regra `PLT-TIM-01` / ADR 0006).
2. **Isolamento Multi-Tenant (`Federation`) e Índices:**
   - **`Federation` (`federationId`) é o tenant raiz** (nunca use `Community` ou `Organization`).
   - Toda tabela escopada a uma federação deve possuir `federationId String` com relação explícita e índices compostos começando por `federationId` (ex.: `@@index([federationId, seasonId])`).
   - Adicione `@@index` em todas as chaves estrangeiras usadas em filtros frequentes (`userId`, `clubId`, `seasonId`, `competitionId`, `auctionId`, `playerId`) e constraints `@@unique` compostas respeitando o escopo correto de temporada (ex.: `[federationId, userId]`, `[federationId, optClubIndex]`, `[seasonId, clubId]`, `[seasonId, playerId]`, `[seasonId, clubId, shirtNumber]`).
3. **Valores Monetários (Inteiros — NUNCA `Float` nem `Decimal`):**
   - Para orçamentos, salários, lances, preços de transferência, multas rescisórias e lançamentos do ledger (`initialBudget`, `acquiredPrice`, `salary`, `releaseClause`, `startingBid`, `currentBid`, `amount`, `escrowDelta`), utilize **exclusivamente `BigInt`** (inteiros na unidade da moeda fixa da federação; regra `FIN-LED-03` / `FIN-MOE-01`). Nunca use `Float` nem `Decimal`.
4. **Reforço de Invariantes no PostgreSQL (`CHECK`, FKs e Índices Parciais):**
   - Toda referência a outra entidade deve ter Foreign Key explícita (ex.: `loanFromClubId` → `clubs(id)`, `revokedByUserId` → `users(id)`), nunca string solta.
   - Invariantes de domínio que o banco consegue impor devem existir em SQL na migração com `-- Regra: <ID>`: `CHECK` de faixas (`shirtNumber 1..99`, `optSlotIndex 0..31`, `optClubIndex 0..139`, `age 15..46`, `overall 1..99`, valores monetários `>= 0`), `CHECK` de consistência (`NOT "isOnLoan" OR "loanFromClubId" IS NOT NULL`), índices únicos parciais (ex.: no máximo 1 `Season` `active` por `federationId`; no máximo 1 convite `club_locked` ativo por `targetClubId`; no máximo 1 mandato aberto `endedAt IS NULL` por `clubId` e por `memberId` em `club_manager_tenures`) e triggers de imutabilidade no ledger (`FIN-LED-01`).
5. **Prisma v7 Workflow:**
   - Os scripts do `@repo/database` carregam automaticamente o `.env` da raiz via `dotenv -e ../../.env`.
   - Sempre gere o cliente com `pnpm --filter @repo/database generate` após alterar o `schema.prisma` e revise o SQL em `migration.sql` antes de aplicar.
