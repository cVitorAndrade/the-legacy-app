-- =============================================================================
-- Migração M9 (Bloco 7A): Endurecimento de Constraints de Elenco, Táticas 364B,
-- Mandatos e Clubes + Remoção de `club_players.releaseClause`
-- Regras: SQD-ELE-01, SQD-ELE-03, SQD-TAC-01, FED-MEM-11, FED-CLB-01, MKT-TRF-02
-- Achados: A10-11, A16-06, A16-08, A16-10
--
-- Plano de rollback (se necessário):
--   1. DROP TRIGGER IF EXISTS "trg_club_players_max_squad_size" ON "club_players";
--   2. DROP FUNCTION IF EXISTS "enforce_club_players_max_squad_size"();
--   3. DROP INDEX IF EXISTS "club_players_season_club_opt_slot_key";
--   4. ALTER TABLE "club_players" ADD COLUMN "releaseClause" BIGINT;
--   5. Restaurar CHECKs anteriores em squad_game_plans, club_players, club_manager_tenures e dropar CHECKs de clubs.
-- =============================================================================

-- =============================================================================
-- 1. Sanitização defensiva idempotente de registros legados antes dos CHECKs
-- =============================================================================

WITH duplicated_slots AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "seasonId", "clubId", "optSlotIndex"
      ORDER BY "id" ASC
    ) AS rn
  FROM "club_players"
  WHERE "optSlotIndex" IS NOT NULL
)
UPDATE "club_players" cp
SET "optSlotIndex" = NULL
FROM duplicated_slots d
WHERE cp."id" = d."id"
  AND d.rn > 1;

UPDATE "club_players"
SET "loanFromClubId" = NULL
WHERE "isOnLoan" = FALSE
  AND "loanFromClubId" IS NOT NULL;

UPDATE "club_manager_tenures"
SET "endReason" = 'admin_unassigned'
WHERE "endedAt" IS NOT NULL
  AND (
    "endReason" IS NULL
    OR "endReason" NOT IN (
      'club_change_approved',
      'club_release_approved',
      'admin_unassigned',
      'member_removed',
      'federation_archived'
    )
  );

UPDATE "clubs"
SET "primaryColor" = NULL
WHERE "primaryColor" IS NOT NULL
  AND "primaryColor" !~ '^#[0-9A-Fa-f]{6}$';

UPDATE "clubs"
SET "secondaryColor" = NULL
WHERE "secondaryColor" IS NOT NULL
  AND "secondaryColor" !~ '^#[0-9A-Fa-f]{6}$';

-- =============================================================================
-- 2. squad_game_plans — exatamente 11 titulares e chaves plan_a/b/c (SQD-TAC-01, A16-10)
-- =============================================================================

-- Regra: SQD-TAC-01 (A16-10) — exatamente 11 titulares em starterPlayerIdsJson
ALTER TABLE "squad_game_plans"
  DROP CONSTRAINT IF EXISTS "squad_game_plans_starters_array_check";

ALTER TABLE "squad_game_plans"
  ADD CONSTRAINT "squad_game_plans_starters_array_check"
  CHECK (
    jsonb_typeof("starterPlayerIdsJson") = 'array'
    AND jsonb_array_length("starterPlayerIdsJson") = 11
  );

-- Regra: SQD-TAC-01 (A16-10) — plansJson deve conter obrigatoriamente plan_a, plan_b e plan_c
ALTER TABLE "squad_game_plans"
  DROP CONSTRAINT IF EXISTS "squad_game_plans_plans_object_check";

ALTER TABLE "squad_game_plans"
  ADD CONSTRAINT "squad_game_plans_plans_object_check"
  CHECK (
    jsonb_typeof("plansJson") = 'object'
    AND "plansJson" ?& ARRAY['plan_a', 'plan_b', 'plan_c']
  );

-- =============================================================================
-- 3. club_players — DROP releaseClause, equivalência isOnLoan, optSlotIndex único
--    e trigger SQL <= 32 atletas por (seasonId, clubId) (SQD-ELE-01, SQD-ELE-03, MKT-TRF-02)
-- =============================================================================

-- Regra: MKT-TRF-02 (A10-11, A16-08) — remoção definitiva de releaseClause (fora do escopo)
ALTER TABLE "club_players"
  DROP CONSTRAINT IF EXISTS "club_players_money_non_negative_check";

ALTER TABLE "club_players"
  DROP COLUMN "releaseClause";

-- Regra: FIN-LED-03 — acquiredPrice e salary sempre não negativos
ALTER TABLE "club_players"
  ADD CONSTRAINT "club_players_money_non_negative_check"
  CHECK ("acquiredPrice" >= 0 AND "salary" >= 0);

-- Regra: SQD-ELE-03 (A16-10) — equivalência estrita isOnLoan <-> loanFromClubId IS NOT NULL
ALTER TABLE "club_players"
  DROP CONSTRAINT IF EXISTS "club_players_loan_origin_required_check";

ALTER TABLE "club_players"
  ADD CONSTRAINT "club_players_loan_origin_required_check"
  CHECK ("isOnLoan" = ("loanFromClubId" IS NOT NULL));

-- Regra: SQD-TAC-01, OPT-EXP-01 (A16-06) — unicidade de optSlotIndex por (seasonId, clubId)
CREATE UNIQUE INDEX "club_players_season_club_opt_slot_key"
  ON "club_players"("seasonId", "clubId", "optSlotIndex")
  WHERE "optSlotIndex" IS NOT NULL;

-- Regra: SQD-ELE-01 (A16-06) — limite máximo inviolável de 32 atletas por (seasonId, clubId) no PES 6
CREATE OR REPLACE FUNCTION "enforce_club_players_max_squad_size"()
RETURNS TRIGGER AS $$
DECLARE
  current_count INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW."seasonId" || ':' || NEW."clubId", 0)
  );

  IF TG_OP = 'UPDATE'
    AND NEW."seasonId" = OLD."seasonId"
    AND NEW."clubId" = OLD."clubId"
  THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*)
  INTO current_count
  FROM "club_players"
  WHERE "seasonId" = NEW."seasonId"
    AND "clubId" = NEW."clubId";

  IF current_count >= 32 THEN
    RAISE EXCEPTION
      'SQD-ELE-01: o elenco do clube (%) na temporada (%) excede o limite máximo de 32 atletas do PES 6.',
      NEW."clubId",
      NEW."seasonId"
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_club_players_max_squad_size"
  BEFORE INSERT OR UPDATE OF "seasonId", "clubId" ON "club_players"
  FOR EACH ROW
  EXECUTE FUNCTION "enforce_club_players_max_squad_size"();

-- =============================================================================
-- 4. club_manager_tenures — lifecycle com endReason obrigatório + enums (FED-MEM-11, A16-10)
-- =============================================================================

-- Regra: FED-MEM-11 (A16-10) — mandato encerrado exige endReason preenchido
ALTER TABLE "club_manager_tenures"
  DROP CONSTRAINT IF EXISTS "club_manager_tenures_lifecycle_check";

ALTER TABLE "club_manager_tenures"
  ADD CONSTRAINT "club_manager_tenures_lifecycle_check"
  CHECK (
    ("endedAt" IS NULL AND "endedSeasonId" IS NULL AND "endReason" IS NULL)
    OR (
      "endedAt" IS NOT NULL
      AND "endedAt" >= "startedAt"
      AND "endReason" IS NOT NULL
    )
  );

-- Regra: FED-MEM-11 (A16-10) — enum estrito de bindingOrigin e endReason
ALTER TABLE "club_manager_tenures"
  ADD CONSTRAINT "club_manager_tenures_binding_origin_check"
  CHECK ("bindingOrigin" IN ('self_pick', 'admin_assign', 'club_draw', 'club_invite')),
  ADD CONSTRAINT "club_manager_tenures_end_reason_check"
  CHECK (
    "endReason" IS NULL
    OR "endReason" IN (
      'club_change_approved',
      'club_release_approved',
      'admin_unassigned',
      'member_removed',
      'federation_archived'
    )
  );

-- =============================================================================
-- 5. clubs — CHECKs de nome, sigla, versão e cores hexadecimais (FED-CLB-01, A16-10)
-- =============================================================================

-- Regra: FED-CLB-01 (A16-10)
ALTER TABLE "clubs"
  ADD CONSTRAINT "clubs_name_not_empty_check"
  CHECK (char_length(btrim("name")) >= 1),
  ADD CONSTRAINT "clubs_abbreviation_length_check"
  CHECK (char_length(btrim("abbreviation")) BETWEEN 2 AND 5),
  ADD CONSTRAINT "clubs_version_positive_check"
  CHECK ("version" >= 1),
  ADD CONSTRAINT "clubs_colors_hex_check"
  CHECK (
    ("primaryColor" IS NULL OR "primaryColor" ~ '^#[0-9A-Fa-f]{6}$')
    AND ("secondaryColor" IS NULL OR "secondaryColor" ~ '^#[0-9A-Fa-f]{6}$')
  );
