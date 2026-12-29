-- =============================================================================
-- Migração M7 (Bloco 5A): Isolamento Multi-Tenant de Idempotência Financeira,
-- FK Composta de Estorno e Rastreamento de Folha por (federationId, seasonId, divisionCompetitionId)
-- Regras: FIN-LED-02, FIN-LED-04, FIN-SAL-01, PLT-TEN-01, PLT-TIM-01
-- Achados: A15-03, A15-04, A15-12
--
-- Plano de rollback (se necessário antes de haver colisões cross-tenant):
--   1. DROP TABLE "season_division_payroll_billings";
--   2. DROP INDEX "financial_ledger_entries_tenant_season_club_payroll_round_idx";
--   3. DROP INDEX "competitions_federationId_seasonId_id_key";
--   4. Restaurar FK simples financial_ledger_entries_reversedEntryId_fkey e DROP INDEX financial_ledger_entries_federationId_clubId_id_key;
--   5. Restaurar PK simples em finance_idempotency_records(idempotencyKey) e índice único global em financial_ledger_entries(idempotencyKey).
-- =============================================================================

-- =============================================================================
-- 1. Idempotência escopada por tenant em financial_ledger_entries (FIN-LED-04, PLT-TEN-01, A15-03)
-- =============================================================================

-- Regra: FIN-LED-04, PLT-TEN-01 (A15-03) — elimina colisão/oráculo/DoS cross-tenant em idempotencyKey
DROP INDEX "financial_ledger_entries_idempotencyKey_key";

CREATE UNIQUE INDEX "financial_ledger_entries_federationId_idempotencyKey_key"
  ON "financial_ledger_entries"("federationId", "idempotencyKey");

-- =============================================================================
-- 2. Idempotência escopada por tenant em finance_idempotency_records (FIN-LED-04, PLT-TEN-01, A15-03)
-- =============================================================================

-- Regra: FIN-LED-04, PLT-TEN-01 (A15-03) — chave primária composta (federationId, idempotencyKey)
ALTER TABLE "finance_idempotency_records"
  DROP CONSTRAINT "finance_idempotency_records_pkey",
  ADD CONSTRAINT "finance_idempotency_records_pkey" PRIMARY KEY ("federationId", "idempotencyKey");

-- =============================================================================
-- 3. FK composta (federationId, clubId, reversedEntryId) em financial_ledger_entries (FIN-LED-02, PLT-TEN-01, A15-12)
-- =============================================================================

-- Regra: FIN-LED-02, PLT-TEN-01 (A15-12) — impede no nível SQL estorno cross-clube ou cross-tenant (NOT VALID + VALIDATE)
CREATE UNIQUE INDEX "financial_ledger_entries_federationId_clubId_id_key"
  ON "financial_ledger_entries"("federationId", "clubId", "id");

ALTER TABLE "financial_ledger_entries"
  DROP CONSTRAINT "financial_ledger_entries_reversedEntryId_fkey",
  ADD CONSTRAINT "financial_ledger_entries_federationId_clubId_reversedEntry_fkey"
    FOREIGN KEY ("federationId", "clubId", "reversedEntryId")
    REFERENCES "financial_ledger_entries"("federationId", "clubId", "id")
    ON DELETE RESTRICT ON UPDATE RESTRICT NOT VALID;

ALTER TABLE "financial_ledger_entries"
  VALIDATE CONSTRAINT "financial_ledger_entries_federationId_clubId_reversedEntry_fkey";

-- =============================================================================
-- 4. Índice parcial de rodadas de folha salarial por (federationId, seasonId, clubId, roundNumber) (A15-04)
-- =============================================================================

-- Regra: FIN-SAL-01, FIN-LED-08 (A15-04) — predicado restrito a folha salarial (>= 1) sem contaminação por opening_balance/fine/bonus
CREATE INDEX "financial_ledger_entries_tenant_season_club_payroll_round_idx"
  ON "financial_ledger_entries"("federationId", "seasonId", "clubId", "roundNumber")
  WHERE "roundNumber" >= 1
    AND ("category" = 'salary_payroll' OR "metadata"->>'source' = 'payroll_round_billing');

-- =============================================================================
-- 5. Chave composta em competitions para impedir vínculo cross-season em FKs multi-tenant (PLT-TEN-01, FIN-SAL-01)
-- =============================================================================

-- Regra: PLT-TEN-01, FIN-SAL-01 (A15-04) — garante que divisionCompetitionId pertence ao mesmo (federationId, seasonId)
CREATE UNIQUE INDEX "competitions_federationId_seasonId_id_key"
  ON "competitions"("federationId", "seasonId", "id");

-- =============================================================================
-- 6. Tabela season_division_payroll_billings — rastreamento por (federationId, seasonId, divisionCompetitionId) (FIN-SAL-01, A15-04)
-- =============================================================================

-- Regra: FIN-SAL-01, PLT-TEN-01, PLT-TIM-01 (A15-04) — folha salarial isolada por tenant, temporada e divisão
CREATE TABLE "season_division_payroll_billings" (
  "id" TEXT NOT NULL,
  "federationId" TEXT NOT NULL,
  "seasonId" TEXT NOT NULL,
  "divisionCompetitionId" TEXT NOT NULL,
  "roundNumber" INTEGER NOT NULL,
  "billedClubsCount" INTEGER NOT NULL DEFAULT 0,
  "skippedFrozenCount" INTEGER NOT NULL DEFAULT 0,
  "totalEntriesPosted" INTEGER NOT NULL DEFAULT 0,
  "source" TEXT NOT NULL DEFAULT 'manual_admin',
  "billedByUserId" TEXT,
  "billedAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "season_division_payroll_billings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "season_division_payroll_billings_round_bounds_check"
    CHECK ("roundNumber" BETWEEN 1 AND 62),
  CONSTRAINT "season_division_payroll_billings_counts_non_negative_check"
    CHECK ("billedClubsCount" >= 0 AND "skippedFrozenCount" >= 0 AND "totalEntriesPosted" >= 0),
  CONSTRAINT "season_division_payroll_billings_source_check"
    CHECK ("source" IN ('auto_round_close', 'manual_admin'))
);

CREATE UNIQUE INDEX "sdpr_tenant_season_div_round_key"
  ON "season_division_payroll_billings"("federationId", "seasonId", "divisionCompetitionId", "roundNumber");

CREATE INDEX "sdpr_tenant_season_div_idx"
  ON "season_division_payroll_billings"("federationId", "seasonId", "divisionCompetitionId");

CREATE INDEX "season_division_payroll_billings_billedByUserId_idx"
  ON "season_division_payroll_billings"("billedByUserId");

ALTER TABLE "season_division_payroll_billings"
  ADD CONSTRAINT "season_division_payroll_billings_federationId_fkey"
    FOREIGN KEY ("federationId") REFERENCES "federations"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "season_division_payroll_billings_federationId_seasonId_fkey"
    FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "sdpr_tenant_season_div_fkey"
    FOREIGN KEY ("federationId", "seasonId", "divisionCompetitionId") REFERENCES "competitions"("federationId", "seasonId", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "season_division_payroll_billings_billedByUserId_fkey"
    FOREIGN KEY ("billedByUserId") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill idempotente de rodadas de folha já cobradas no ledger (ID em formato UUID determinístico)
INSERT INTO "season_division_payroll_billings" (
  "id",
  "federationId",
  "seasonId",
  "divisionCompetitionId",
  "roundNumber",
  "billedClubsCount",
  "skippedFrozenCount",
  "totalEntriesPosted",
  "source",
  "billedByUserId",
  "billedAt"
)
SELECT
  md5(
    e."federationId" || ':' || e."seasonId" || ':' || sc."divisionCompetitionId" || ':' || e."roundNumber"::text
  )::uuid::text,
  e."federationId",
  e."seasonId",
  sc."divisionCompetitionId",
  e."roundNumber",
  COUNT(DISTINCT e."clubId")::int,
  0,
  COUNT(*)::int,
  'manual_admin',
  MIN(e."actorUserId"),
  MIN(e."createdAt")
FROM "financial_ledger_entries" e
INNER JOIN "season_clubs" sc
  ON sc."seasonId" = e."seasonId"
 AND sc."clubId" = e."clubId"
 AND sc."federationId" = e."federationId"
INNER JOIN "competitions" c
  ON c."id" = sc."divisionCompetitionId"
 AND c."seasonId" = e."seasonId"
 AND c."federationId" = e."federationId"
WHERE (e."category" = 'salary_payroll' OR e."metadata"->>'source' = 'payroll_round_billing')
  AND e."roundNumber" IS NOT NULL
  AND e."roundNumber" BETWEEN 1 AND 62
  AND sc."divisionCompetitionId" IS NOT NULL
GROUP BY e."federationId", e."seasonId", sc."divisionCompetitionId", e."roundNumber"
ON CONFLICT ("federationId", "seasonId", "divisionCompetitionId", "roundNumber") DO NOTHING;
