-- =============================================================================
-- M4 (Bloco 2B): Hardening de option_file_snapshots e players
-- Regras: OPT-VAL-01, SQD-PLY-01, TRN-POS-01, TRN-EVO-03, TRN-AGE-01
-- Achados: A03-02, A03-06, Premissa #30
-- =============================================================================

-- 1. Versionamento da projeção e garantia de template padrão único em option_file_snapshots
-- Regra: OPT-VAL-01 (A03-02)
ALTER TABLE "option_file_snapshots"
    ADD COLUMN "projectionVersion" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "option_file_snapshots"
    ADD CONSTRAINT "option_file_snapshots_projection_version_positive_check"
        CHECK ("projectionVersion" >= 1);

-- Sanitização defensiva caso existam múltiplos defaults legados antes do índice único parcial
WITH ranked_defaults AS (
    SELECT
        "id",
        ROW_NUMBER() OVER (ORDER BY "updatedAt" DESC, "createdAt" DESC, "id" DESC) AS rn
    FROM "option_file_snapshots"
    WHERE "isDefaultTemplate" = TRUE
)
UPDATE "option_file_snapshots" AS s
SET "isDefaultTemplate" = FALSE
FROM ranked_defaults AS r
WHERE s."id" = r."id"
  AND r.rn > 1;

-- Regra: OPT-VAL-01 (A03-02) — No máximo 1 snapshot pode ser template padrão simultaneamente
CREATE UNIQUE INDEX "option_file_snapshots_single_default_key"
    ON "option_file_snapshots" ((1))
    WHERE "isDefaultTemplate" = TRUE;

-- 2. Linha de base de posições jogáveis e marcação de aposentadoria em 2 etapas em players
-- Regra: TRN-POS-01, TRN-EVO-03, TRN-AGE-01 (A03-06, Premissa #30)
ALTER TABLE "players"
    ADD COLUMN "basePlayablePositions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "retiringAtSeasonEnd" BOOLEAN NOT NULL DEFAULT FALSE;

-- Sanitização defensiva pré-backfill para respeitar TRN-POS-01 (GK <-> linha)
UPDATE "players"
SET "playablePositions" = ARRAY['GK']::TEXT[]
WHERE "registeredPosition" = 'GK'
  AND NOT ("playablePositions" <@ ARRAY['GK']::TEXT[]);

UPDATE "players"
SET "playablePositions" = array_remove("playablePositions", 'GK')
WHERE "registeredPosition" <> 'GK'
  AND 'GK' = ANY("playablePositions");

-- Backfill idempotente de basePlayablePositions a partir de playablePositions
UPDATE "players"
SET "basePlayablePositions" = "playablePositions"
WHERE cardinality("basePlayablePositions") = 0
  AND cardinality("playablePositions") > 0;

-- 3. CHECK constraints de defesa em profundidade em players
-- Regra: SQD-PLY-01, OPT-VAL-01, TRN-POS-01 (A03-06)
ALTER TABLE "players"
    ADD CONSTRAINT "players_opt_player_id_range_check"
        CHECK (
            "optPlayerId" IS NULL
            OR ("optPlayerId" BETWEEN 1 AND 4999)
            OR ("optPlayerId" BETWEEN 32768 AND 32951)
        ),
    ADD CONSTRAINT "players_height_cm_range_check"
        CHECK ("heightCm" IS NULL OR ("heightCm" BETWEEN 148 AND 211)),
    ADD CONSTRAINT "players_weight_kg_range_check"
        CHECK ("weightKg" IS NULL OR ("weightKg" BETWEEN 1 AND 127)),
    ADD CONSTRAINT "players_nationality_code_range_check"
        CHECK ("nationalityCode" IS NULL OR ("nationalityCode" BETWEEN 0 AND 105)),
    ADD CONSTRAINT "players_preferred_foot_check"
        CHECK ("preferredFoot" IN ('R', 'L')),
    ADD CONSTRAINT "players_favoured_side_check"
        CHECK ("favouredSide" IN ('S', 'O', 'B')),
    ADD CONSTRAINT "players_injury_tolerance_check"
        CHECK ("injuryTolerance" IN ('A', 'B', 'C')),
    ADD CONSTRAINT "players_registered_position_check"
        CHECK ("registeredPosition" IN ('GK', 'SW', 'CB', 'SB', 'DM', 'WB', 'CM', 'SM', 'AM', 'WF', 'SS', 'CF')),
    ADD CONSTRAINT "players_playable_positions_gk_outfield_check"
        CHECK (
            ("registeredPosition" = 'GK' AND "playablePositions" <@ ARRAY['GK']::TEXT[])
            OR ("registeredPosition" <> 'GK' AND NOT ('GK' = ANY("playablePositions")))
        ),
    ADD CONSTRAINT "players_base_playable_positions_gk_outfield_check"
        CHECK (
            cardinality("basePlayablePositions") = 0
            OR ("registeredPosition" = 'GK' AND "basePlayablePositions" <@ ARRAY['GK']::TEXT[])
            OR ("registeredPosition" <> 'GK' AND NOT ('GK' = ANY("basePlayablePositions")))
        );
