-- =============================================================================
-- Migração M5 (Bloco 3A): Endurecimento de Federação, Temporadas, Competições,
-- Zero Playoffs, balance_cap_adjustment no Ledger e Tabela de Idempotência de Deploy
-- Regras: PLT-TIM-01, FED-CAD-01, CMP-DIV-01, CMP-FMT-01, CMP-QLF-01..03,
--         CMP-SER-01, CMP-TEM-01, CMP-ZON-01, FIN-MOE-01, FIN-ROL-01
-- =============================================================================

-- 1. Sanitização defensiva idempotente de registros legados antes de ativar CHECKs
UPDATE "federations"
SET "status" = 'open'
WHERE "status" = 'pending';

UPDATE "federations"
SET "currencyPreset" = 'CUSTOM'
WHERE "currencyPreset" NOT IN ('EUR', 'BRL', 'USD', 'GBP', 'LC', 'CUSTOM');

UPDATE "federations"
SET "currencySymbol" = '€'
WHERE char_length(btrim("currencySymbol")) NOT BETWEEN 1 AND 10;

UPDATE "seasons"
SET "launchMode" = 'open_registrations'
WHERE "launchMode" = 'draft_only';

UPDATE "season_clubs"
SET "initialBudget" = 0
WHERE "initialBudget" < 0;

UPDATE "competition_series"
SET "color" = '#9cff93'
WHERE "color" !~ '^#[0-9A-Fa-f]{6}$';

UPDATE "competition_series"
SET "category" = NULL
WHERE "kind" = 'league' AND "category" IS NOT NULL;

UPDATE "competition_series"
SET "divisionLevel" = LEAST(5, GREATEST(1, COALESCE("divisionLevel", 1)))
WHERE "kind" = 'league'
  AND ("divisionLevel" IS NULL OR "divisionLevel" NOT BETWEEN 1 AND 5);

UPDATE "competition_series"
SET "category" = CASE
    WHEN "category" IN ('main', 'secondary', 'supercup', 'special') THEN "category"
    ELSE 'main'
  END,
  "divisionLevel" = NULL
WHERE "kind" = 'cup'
  AND (
    "category" IS NULL
    OR "category" NOT IN ('main', 'secondary', 'supercup', 'special')
    OR "divisionLevel" IS NOT NULL
  );

UPDATE "competitions"
SET "color" = '#9cff93'
WHERE "color" !~ '^#[0-9A-Fa-f]{6}$';

UPDATE "competitions"
SET "category" = NULL
WHERE "kind" = 'league' AND "category" IS NOT NULL;

UPDATE "competitions"
SET "divisionLevel" = LEAST(5, GREATEST(1, COALESCE("divisionLevel", 1)))
WHERE "kind" = 'league'
  AND ("divisionLevel" IS NULL OR "divisionLevel" NOT BETWEEN 1 AND 5);

UPDATE "competitions"
SET "clubsCount" = LEAST(32, GREATEST(2, "clubsCount"))
WHERE "kind" = 'league' AND "clubsCount" NOT BETWEEN 2 AND 32;

UPDATE "competitions"
SET "clubsCount" = LEAST(140, GREATEST(2, "clubsCount"))
WHERE "kind" = 'cup' AND "clubsCount" NOT BETWEEN 2 AND 140;

UPDATE "competitions"
SET "promotionSlots" = 0, "promotionDestinationId" = NULL
WHERE "kind" = 'league'
  AND "divisionLevel" = 1
  AND ("promotionSlots" <> 0 OR "promotionDestinationId" IS NOT NULL);

UPDATE "competitions"
SET "promotionSlots" = 0, "relegationSlots" = 0
WHERE "kind" = 'league'
  AND ("promotionSlots" + "relegationSlots") >= "clubsCount";

UPDATE "competitions"
SET
  "category" = CASE
    WHEN "category" IN ('main', 'secondary', 'supercup', 'special') THEN "category"
    ELSE 'main'
  END,
  "divisionLevel" = NULL,
  "promotionSlots" = 0,
  "relegationSlots" = 0,
  "promotionDestinationId" = NULL,
  "relegationDestinationId" = NULL
WHERE "kind" = 'cup'
  AND (
    "category" IS NULL
    OR "category" NOT IN ('main', 'secondary', 'supercup', 'special')
    OR "divisionLevel" IS NOT NULL
    OR "promotionSlots" <> 0
    OR "relegationSlots" <> 0
    OR "promotionDestinationId" IS NOT NULL
    OR "relegationDestinationId" IS NOT NULL
  );

DELETE FROM "competition_qualification_rules"
WHERE "sourceCompetitionId" IS NOT NULL
  AND "sourceCompetitionId" = "targetCompetitionId";

DELETE FROM "competition_qualification_rules"
WHERE "sourceType" IN ('league_positions', 'league_all', 'cup_champion')
  AND "sourceCompetitionId" IS NULL;

UPDATE "competition_qualification_rules"
SET "sourceCompetitionId" = NULL
WHERE "sourceType" IN ('all_federation', 'manual_invite')
  AND "sourceCompetitionId" IS NOT NULL;

UPDATE "competition_qualification_rules"
SET "positionFrom" = 1
WHERE "sourceType" <> 'league_positions'
  AND "positionFrom" <> 1;

UPDATE "competition_qualification_rules"
SET "slotsCount" = 2
WHERE "sourceType" = 'cup_champion'
  AND "slotsCount" > 2;

-- =============================================================================
-- 2. Alterações Estruturais (colunas, drop playoffs, FK RESTRICT, nova tabela)
-- =============================================================================

-- Regra: PLT-TIM-01, FED-CAD-01 (A07-03, A11-08) — fuso horário IANA da federação
ALTER TABLE "federations"
  ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo';

-- Regra: CMP-ZON-01 (A05-01, Premissa #1 — Zero Playoffs)
ALTER TABLE "competitions"
  DROP COLUMN "promotionPlayoffSlots",
  DROP COLUMN "relegationPlayoffSlots";

-- Regra: CMP-QLF-01, CMP-QLF-03 (A06-06, A06-11) — ordem de precedência e FK RESTRICT
ALTER TABLE "competition_qualification_rules"
  ADD COLUMN "priority" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "competition_qualification_rules"
  DROP CONSTRAINT "competition_qualification_rules_sourceCompetitionId_fkey";

ALTER TABLE "competition_qualification_rules"
  ADD CONSTRAINT "competition_qualification_rules_sourceCompetitionId_fkey"
  FOREIGN KEY ("sourceCompetitionId") REFERENCES "competitions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Regra: A11-06 — registro persistido de idempotência do POST /federations/deploy por ownerUserId
CREATE TABLE "deploy_idempotency_records" (
  "idempotencyKey" TEXT NOT NULL,
  "ownerUserId" TEXT NOT NULL,
  "federationId" TEXT NOT NULL,
  "requestPayloadHash" TEXT NOT NULL,
  "responseJson" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "deploy_idempotency_records_pkey" PRIMARY KEY ("ownerUserId", "idempotencyKey"),
  CONSTRAINT "deploy_idempotency_records_key_length_check" CHECK (char_length(btrim("idempotencyKey")) BETWEEN 4 AND 160),
  CONSTRAINT "deploy_idempotency_records_hash_length_check" CHECK ("requestPayloadHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "deploy_idempotency_records_response_object_check" CHECK (jsonb_typeof("responseJson") = 'object')
);

CREATE INDEX "deploy_idempotency_records_federationId_idx"
  ON "deploy_idempotency_records"("federationId");

CREATE INDEX "deploy_idempotency_records_ownerUserId_createdAt_idx"
  ON "deploy_idempotency_records"("ownerUserId", "createdAt");

ALTER TABLE "deploy_idempotency_records"
  ADD CONSTRAINT "deploy_idempotency_records_ownerUserId_fkey"
  FOREIGN KEY ("ownerUserId") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "deploy_idempotency_records"
  ADD CONSTRAINT "deploy_idempotency_records_federationId_fkey"
  FOREIGN KEY ("federationId") REFERENCES "federations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- =============================================================================
-- 3. CHECK Constraints & Índices Parciais — federations, seasons, season_clubs
-- =============================================================================

-- Regra: FED-CAD-01, FIN-MOE-01, PLT-TIM-01 (A07-03, A08-13, A11-08, A11-13)
ALTER TABLE "federations"
  ADD CONSTRAINT "federations_name_length_check"
    CHECK (char_length(btrim("name")) BETWEEN 3 AND 60),
  ADD CONSTRAINT "federations_slug_format_check"
    CHECK (char_length(btrim("slug")) BETWEEN 3 AND 48 AND "slug" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  ADD CONSTRAINT "federations_visibility_check"
    CHECK ("visibility" IN ('public', 'request', 'private')),
  ADD CONSTRAINT "federations_status_check"
    CHECK ("status" IN ('open', 'request', 'closed')),
  ADD CONSTRAINT "federations_club_assignment_mode_check"
    CHECK ("clubAssignmentMode" IN ('self_pick', 'admin_assign', 'club_draw')),
  ADD CONSTRAINT "federations_club_assignment_policy_object_check"
    CHECK (jsonb_typeof("clubAssignmentPolicy") = 'object'),
  ADD CONSTRAINT "federations_plan_tier_check"
    CHECK ("planTier" IN ('free', 'pro', 'club')),
  ADD CONSTRAINT "federations_currency_preset_check"
    CHECK ("currencyPreset" IN ('EUR', 'BRL', 'USD', 'GBP', 'LC', 'CUSTOM')),
  ADD CONSTRAINT "federations_currency_symbol_length_check"
    CHECK (char_length(btrim("currencySymbol")) BETWEEN 1 AND 10),
  ADD CONSTRAINT "federations_timezone_format_check"
    CHECK (char_length(btrim("timezone")) BETWEEN 1 AND 64 AND "timezone" ~ '^[A-Za-z0-9_+-]+(?:/[A-Za-z0-9_+-]+)*$'),
  ADD CONSTRAINT "federations_patch_used_not_empty_check"
    CHECK (char_length(btrim("patchUsed")) >= 1);

-- Regra: FED-CAD-01, CMP-TEM-01 (A07-11, A11-13)
ALTER TABLE "seasons"
  ADD CONSTRAINT "seasons_name_length_check"
    CHECK (char_length(btrim("name")) BETWEEN 2 AND 50),
  ADD CONSTRAINT "seasons_status_check"
    CHECK ("status" IN ('draft', 'active', 'finished')),
  ADD CONSTRAINT "seasons_launch_mode_check"
    CHECK ("launchMode" IN ('open_registrations', 'active_season')),
  ADD CONSTRAINT "seasons_number_positive_check"
    CHECK ("number" >= 1),
  ADD CONSTRAINT "seasons_rules_version_positive_check"
    CHECK ("rulesVersion" >= 1),
  ADD CONSTRAINT "seasons_configs_object_check"
    CHECK (
      jsonb_typeof("setupConfig") = 'object'
      AND jsonb_typeof("financesConfig") = 'object'
      AND jsonb_typeof("operationsConfig") = 'object'
      AND jsonb_typeof("draftConfig") = 'object'
    );

-- Nota: o índice único parcial "seasons_active_federation_key" (CMP-TEM-01) e o CHECK
-- "season_clubs_initial_budget_non_negative_check" (FIN-MOE-01) já foram criados em
-- 20261213171000_consolidate_multi_season_foundation e permanecem ativos (cobertos no E2E).

-- =============================================================================
-- 4. CHECK Constraints & Índice Parcial — competition_series, competitions,
--    competition_stages, competition_qualification_rules
-- =============================================================================

-- Regra: CMP-SER-01, CMP-DIV-01 (A05-10, A06-11)
ALTER TABLE "competition_series"
  ADD CONSTRAINT "competition_series_kind_check"
    CHECK ("kind" IN ('league', 'cup')),
  ADD CONSTRAINT "competition_series_name_acronym_check"
    CHECK (char_length(btrim("name")) >= 2 AND char_length(btrim("acronym")) >= 2),
  ADD CONSTRAINT "competition_series_color_hex_check"
    CHECK ("color" ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT "competition_series_kind_invariants_check"
    CHECK (
      ("kind" = 'league' AND "category" IS NULL AND "divisionLevel" BETWEEN 1 AND 5)
      OR ("kind" = 'cup' AND "category" IN ('main', 'secondary', 'supercup', 'special') AND "divisionLevel" IS NULL)
    );

-- Regra: CMP-FMT-01, CMP-DIV-01, CMP-ZON-01, CMP-QLF-02, CMP-CAL-02 (A05-10, A05-13, A06-11, A07-11)
ALTER TABLE "competitions"
  ADD CONSTRAINT "competitions_kind_check"
    CHECK ("kind" IN ('league', 'cup')),
  ADD CONSTRAINT "competitions_status_check"
    CHECK ("status" IN ('pending', 'active', 'finished', 'skipped')),
  ADD CONSTRAINT "competitions_name_acronym_check"
    CHECK (char_length(btrim("name")) >= 2 AND char_length(btrim("acronym")) >= 2),
  ADD CONSTRAINT "competitions_color_hex_check"
    CHECK ("color" ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT "competitions_schedule_config_object_check"
    CHECK (jsonb_typeof("scheduleConfig") = 'object'),
  ADD CONSTRAINT "competitions_clubs_count_check"
    CHECK (
      ("kind" = 'league' AND "clubsCount" BETWEEN 2 AND 32)
      OR ("kind" = 'cup' AND "clubsCount" BETWEEN 2 AND 140)
    ),
  ADD CONSTRAINT "competitions_kind_format_category_level_check"
    CHECK (
      (
        "kind" = 'league'
        AND "format" IN ('points', 'points_knockout')
        AND "category" IS NULL
        AND "divisionLevel" BETWEEN 1 AND 5
      )
      OR (
        "kind" = 'cup'
        AND "format" IN ('knockout', 'groups_knockout', 'league_knockout')
        AND "category" IN ('main', 'secondary', 'supercup', 'special')
        AND "divisionLevel" IS NULL
      )
    ),
  ADD CONSTRAINT "competitions_zones_check"
    CHECK (
      "promotionSlots" >= 0
      AND "relegationSlots" >= 0
      AND (
        (
          "kind" = 'cup'
          AND "promotionSlots" = 0
          AND "relegationSlots" = 0
          AND "promotionDestinationId" IS NULL
          AND "relegationDestinationId" IS NULL
        )
        OR (
          "kind" = 'league'
          AND ("promotionSlots" + "relegationSlots") < "clubsCount"
          AND NOT (
            "divisionLevel" = 1
            AND ("promotionSlots" > 0 OR "promotionDestinationId" IS NOT NULL)
          )
        )
      )
    );

-- Regra: CMP-DIV-01 (A05-10) — no máximo 1 liga por divisionLevel na mesma temporada
CREATE UNIQUE INDEX "competitions_season_league_division_level_key"
  ON "competitions"("seasonId", "divisionLevel")
  WHERE "kind" = 'league';

-- Regra: CMP-FMT-01, CMP-QLF-02 (A05-10, A06-11)
ALTER TABLE "competition_stages"
  ADD CONSTRAINT "competition_stages_order_positive_check"
    CHECK ("order" >= 1),
  ADD CONSTRAINT "competition_stages_name_not_empty_check"
    CHECK (char_length(btrim("name")) >= 1),
  ADD CONSTRAINT "competition_stages_type_check"
    CHECK ("type" IN ('LEAGUE', 'GROUP_STAGE', 'KNOCKOUT')),
  ADD CONSTRAINT "competition_stages_status_check"
    CHECK ("status" IN ('pending', 'active', 'finished', 'skipped')),
  ADD CONSTRAINT "competition_stages_config_object_check"
    CHECK (jsonb_typeof("config") = 'object');

-- Regra: CMP-QLF-01, CMP-QLF-02, CMP-QLF-03 (A06-02, A06-06, A06-11)
ALTER TABLE "competition_qualification_rules"
  ADD CONSTRAINT "competition_qualification_rules_no_self_source_check"
    CHECK ("sourceCompetitionId" IS NULL OR "sourceCompetitionId" <> "targetCompetitionId"),
  ADD CONSTRAINT "competition_qualification_rules_source_type_check"
    CHECK ("sourceType" IN ('league_positions', 'league_all', 'cup_champion', 'all_federation', 'manual_invite')),
  ADD CONSTRAINT "competition_qualification_rules_entry_stage_check"
    CHECK ("entryStage" IN ('initial', 'knockout_bye')),
  ADD CONSTRAINT "competition_qualification_rules_bounds_check"
    CHECK (
      "positionFrom" >= 1
      AND "slotsCount" >= 1
      AND "targetStageOrder" >= 1
      AND "priority" >= 0
    ),
  ADD CONSTRAINT "competition_qualification_rules_source_consistency_check"
    CHECK (
      (
        "sourceType" IN ('league_positions', 'league_all', 'cup_champion')
        AND "sourceCompetitionId" IS NOT NULL
      )
      OR (
        "sourceType" IN ('all_federation', 'manual_invite')
        AND "sourceCompetitionId" IS NULL
      )
    ),
  ADD CONSTRAINT "competition_qualification_rules_position_and_slots_check"
    CHECK (
      ("sourceType" = 'league_positions')
      OR ("sourceType" = 'cup_champion' AND "positionFrom" = 1 AND "slotsCount" <= 2)
      OR ("sourceType" IN ('league_all', 'all_federation', 'manual_invite') AND "positionFrom" = 1)
    );

-- =============================================================================
-- 5. Ledger — incluir categoria append-only balance_cap_adjustment (FIN-ROL-01)
-- =============================================================================

-- Regra: FIN-ROL-01, FIN-LED-01 (A08-10)
ALTER TABLE "financial_ledger_entries"
  DROP CONSTRAINT "financial_ledger_entries_category_check";

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_category_check"
  CHECK (
    "category" IN (
      'opening_balance',
      'auction_win',
      'transfer_in',
      'transfer_out',
      'salary_payroll',
      'match_bonus',
      'match_penalty',
      'season_prize',
      'cup_prize',
      'fixed_revenue',
      'market_tax',
      'release_refund',
      'escrow_hold',
      'escrow_release',
      'admin_adjustment',
      'fine',
      'reversal',
      'season_rollover_injection',
      'division_movement_adjustment',
      'balance_cap_adjustment'
    )
  );
