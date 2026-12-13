-- Consolidate Multi-Season Foundation (ADRs 0003, 0004, 0005, 0006)
-- Expand -> Backfill -> Contract com preservação integral dos dados existentes.

-- 1. Novas tabelas estruturais
CREATE TABLE "club_manager_tenures" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "startedSeasonId" TEXT NOT NULL,
    "endedSeasonId" TEXT,
    "bindingOrigin" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL,
    "endedAt" TIMESTAMPTZ(3),
    "endReason" TEXT,

    CONSTRAINT "club_manager_tenures_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "federation_invite_redemptions" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "assignedClubId" TEXT,
    "assignedRole" TEXT NOT NULL,
    "redeemedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "federation_invite_redemptions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "competition_series" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "category" TEXT,
    "name" TEXT NOT NULL,
    "acronym" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "divisionLevel" INTEGER,
    "trophyName" TEXT,
    "trophyAssetUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "competition_series_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "season_clubs" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "divisionCompetitionId" TEXT,
    "initialBudget" BIGINT NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "season_clubs_pkey" PRIMARY KEY ("id")
);

-- 2. Expandir colunas e converter datas para TIMESTAMPTZ(3) em UTC
-- Regra: PLT-TIM-01
ALTER TABLE "users"
    ADD COLUMN "deletedAt" TIMESTAMPTZ(3),
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "identities"
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "refresh_tokens_sessions"
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "expiresAt" SET DATA TYPE TIMESTAMPTZ(3) USING "expiresAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "revokedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "revokedAt" AT TIME ZONE 'UTC';

ALTER TABLE "audit_logs"
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE "outbox_events"
    ALTER COLUMN "availableAt" SET DATA TYPE TIMESTAMPTZ(3) USING "availableAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "processedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "processedAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE "option_file_snapshots"
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "federations"
    ADD COLUMN "baseOptContainerMeta" JSONB,
    ADD COLUMN "baseOptPlatform" TEXT,
    ADD COLUMN "baseOptSha256" TEXT,
    ADD COLUMN "baseOptStorageKey" TEXT,
    ADD COLUMN "currencyPreset" TEXT NOT NULL DEFAULT 'EUR',
    ADD COLUMN "currencySymbol" TEXT NOT NULL DEFAULT '€',
    ADD COLUMN "optSnapshotId" TEXT,
    ADD COLUMN "patchUsed" TEXT NOT NULL DEFAULT 'PES 6 Vanilla',
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "federation_members"
    ALTER COLUMN "joinedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "joinedAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "federation_invites"
    ADD COLUMN "label" TEXT NOT NULL DEFAULT 'Convite',
    ADD COLUMN "revokedByUserId" TEXT,
    ALTER COLUMN "expiresAt" SET DATA TYPE TIMESTAMPTZ(3) USING "expiresAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "revokedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "revokedAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "competition_stages"
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "competitions"
    ADD COLUMN "seriesId" TEXT,
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "competition_qualification_rules"
    ADD COLUMN "sourceSeriesId" TEXT,
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE "players"
    ADD COLUMN "baseAttributes8" JSONB,
    ADD COLUMN "baseAttributes99" JSONB,
    ADD COLUMN "baseOverall" INTEGER,
    ADD COLUMN "baseSpecialSkills" TEXT[],
    ADD COLUMN "growthType" INTEGER,
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "club_players"
    ADD COLUMN "closingAge" INTEGER,
    ADD COLUMN "closingOverall" INTEGER,
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

-- 3. Backfill seguro dos dados existentes

-- 3a. Migrar OPT base e moeda de Season -> Federation (Regra: FED-OPT-01, FIN-MOE-01)
UPDATE "federations" f
SET
    "patchUsed" = s."patchUsed",
    "optSnapshotId" = s."optSnapshotId",
    "baseOptPlatform" = s."baseOptPlatform",
    "baseOptStorageKey" = s."baseOptStorageKey",
    "baseOptSha256" = s."baseOptSha256",
    "baseOptContainerMeta" = s."baseOptContainerMeta",
    "currencySymbol" = s."currencySymbol",
    "currencyPreset" = s."currencyPreset"
FROM (
    SELECT DISTINCT ON ("federationId")
        "federationId",
        "patchUsed",
        "optSnapshotId",
        "baseOptPlatform",
        "baseOptStorageKey",
        "baseOptSha256",
        "baseOptContainerMeta",
        "currencySymbol",
        "currencyPreset"
    FROM "seasons"
    ORDER BY "federationId", "number" ASC
) s
WHERE f."id" = s."federationId";

-- 3b. Criar SeasonClub para todos os clubes existentes (Regra: FED-CLB-01)
INSERT INTO "season_clubs" (
    "id",
    "federationId",
    "seasonId",
    "clubId",
    "divisionCompetitionId",
    "initialBudget",
    "createdAt",
    "updatedAt"
)
SELECT
    'sc-' || c."id",
    c."federationId",
    c."seasonId",
    c."id",
    c."divisionCompetitionId",
    c."initialBudget",
    c."createdAt" AT TIME ZONE 'UTC',
    c."updatedAt" AT TIME ZONE 'UTC'
FROM "clubs" c;

-- 3c. Criar CompetitionSeries para cada competição existente e vincular seriesId (Regra: CMP-SER-01)
INSERT INTO "competition_series" (
    "id",
    "federationId",
    "kind",
    "category",
    "name",
    "acronym",
    "color",
    "divisionLevel",
    "isActive",
    "createdAt",
    "updatedAt"
)
SELECT
    'series-' || comp."id",
    comp."federationId",
    comp."kind",
    comp."category",
    comp."name",
    comp."acronym",
    comp."color",
    comp."divisionLevel",
    true,
    comp."createdAt",
    comp."updatedAt"
FROM "competitions" comp;

UPDATE "competitions"
SET "seriesId" = 'series-' || "id"
WHERE "seriesId" IS NULL;

ALTER TABLE "competitions"
    ALTER COLUMN "seriesId" SET NOT NULL;

UPDATE "competition_qualification_rules" r
SET "sourceSeriesId" = c."seriesId"
FROM "competitions" c
WHERE r."sourceCompetitionId" = c."id"
  AND r."sourceSeriesId" IS NULL;

-- Sanitizar destinos órfãos antes de aplicar FK de promoção/rebaixamento
UPDATE "competitions"
SET "promotionDestinationId" = NULL
WHERE "promotionDestinationId" IS NOT NULL
  AND "promotionDestinationId" NOT IN (SELECT "id" FROM "competitions");

UPDATE "competitions"
SET "relegationDestinationId" = NULL
WHERE "relegationDestinationId" IS NOT NULL
  AND "relegationDestinationId" NOT IN (SELECT "id" FROM "competitions");

-- 3d. Preencher linha de base dos jogadores existentes (Regra: TRN-EVO-03)
UPDATE "players"
SET
    "baseOverall" = "overall",
    "baseAttributes99" = "attributes99",
    "baseAttributes8" = "attributes8",
    "baseSpecialSkills" = "specialSkills";

ALTER TABLE "players"
    ALTER COLUMN "baseOverall" SET NOT NULL,
    ALTER COLUMN "baseAttributes99" SET NOT NULL,
    ALTER COLUMN "baseAttributes8" SET NOT NULL;

-- Sanitizar loanFromClubId órfão antes da FK
UPDATE "club_players"
SET "loanFromClubId" = NULL, "isOnLoan" = false
WHERE "loanFromClubId" IS NOT NULL
  AND "loanFromClubId" NOT IN (SELECT "id" FROM "clubs");

-- 3e. Backfill de mandatos ativos em club_manager_tenures para membros já vinculados (Regra: FED-MEM-11)
INSERT INTO "club_manager_tenures" (
    "id",
    "federationId",
    "clubId",
    "memberId",
    "startedSeasonId",
    "bindingOrigin",
    "startedAt"
)
SELECT
    'tenure-' || m."id",
    m."federationId",
    m."clubId",
    m."id",
    s."id",
    COALESCE(m."bindingOrigin", 'admin_assign'),
    m."joinedAt"
FROM "federation_members" m
JOIN LATERAL (
    SELECT "id"
    FROM "seasons"
    WHERE "federationId" = m."federationId"
    ORDER BY "number" DESC
    LIMIT 1
) s ON true
WHERE m."clubId" IS NOT NULL;

-- 4. Contract: remover constraints/índices/colunas obsoletos após backfill
ALTER TABLE "clubs" DROP CONSTRAINT "clubs_divisionCompetitionId_fkey";
ALTER TABLE "clubs" DROP CONSTRAINT "clubs_seasonId_fkey";
ALTER TABLE "federation_members" DROP CONSTRAINT "federation_members_userId_fkey";
ALTER TABLE "seasons" DROP CONSTRAINT "seasons_optSnapshotId_fkey";

DROP INDEX "club_players_clubId_shirtNumber_key";
DROP INDEX "clubs_divisionCompetitionId_idx";
DROP INDEX "clubs_federationId_seasonId_idx";
DROP INDEX "clubs_seasonId_optClubIndex_key";
DROP INDEX "seasons_optSnapshotId_idx";

ALTER TABLE "clubs"
    DROP COLUMN "divisionCompetitionId",
    DROP COLUMN "initialBudget",
    DROP COLUMN "seasonId",
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE "seasons"
    DROP COLUMN "baseOptContainerMeta",
    DROP COLUMN "baseOptPlatform",
    DROP COLUMN "baseOptSha256",
    DROP COLUMN "baseOptStorageKey",
    DROP COLUMN "currencyPreset",
    DROP COLUMN "currencySymbol",
    DROP COLUMN "optSnapshotId",
    DROP COLUMN "patchUsed",
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';

-- 5. Novos índices e unicidades padrão Prisma
CREATE INDEX "club_manager_tenures_federationId_clubId_idx" ON "club_manager_tenures"("federationId", "clubId");
CREATE INDEX "club_manager_tenures_federationId_memberId_idx" ON "club_manager_tenures"("federationId", "memberId");
CREATE INDEX "club_manager_tenures_startedSeasonId_idx" ON "club_manager_tenures"("startedSeasonId");

CREATE INDEX "federation_invite_redemptions_federationId_inviteId_idx" ON "federation_invite_redemptions"("federationId", "inviteId");
CREATE INDEX "federation_invite_redemptions_userId_idx" ON "federation_invite_redemptions"("userId");
CREATE INDEX "federation_invite_redemptions_memberId_idx" ON "federation_invite_redemptions"("memberId");

CREATE INDEX "competition_series_federationId_kind_idx" ON "competition_series"("federationId", "kind");
CREATE INDEX "competition_series_federationId_divisionLevel_idx" ON "competition_series"("federationId", "divisionLevel");

CREATE INDEX "season_clubs_federationId_seasonId_idx" ON "season_clubs"("federationId", "seasonId");
CREATE INDEX "season_clubs_divisionCompetitionId_idx" ON "season_clubs"("divisionCompetitionId");
CREATE UNIQUE INDEX "season_clubs_seasonId_clubId_key" ON "season_clubs"("seasonId", "clubId");

CREATE INDEX "club_players_loanFromClubId_idx" ON "club_players"("loanFromClubId");
-- Regra: SQD-ELE-03
CREATE UNIQUE INDEX "club_players_seasonId_clubId_shirtNumber_key" ON "club_players"("seasonId", "clubId", "shirtNumber");

CREATE INDEX "clubs_federationId_idx" ON "clubs"("federationId");
-- Regra: FED-CLB-01
CREATE UNIQUE INDEX "clubs_federationId_optClubIndex_key" ON "clubs"("federationId", "optClubIndex");

CREATE INDEX "competition_qualification_rules_sourceSeriesId_idx" ON "competition_qualification_rules"("sourceSeriesId");

CREATE INDEX "competitions_seriesId_idx" ON "competitions"("seriesId");
-- Regra: CMP-SER-01
CREATE UNIQUE INDEX "competitions_seasonId_seriesId_key" ON "competitions"("seasonId", "seriesId");

CREATE INDEX "federations_optSnapshotId_idx" ON "federations"("optSnapshotId");

-- 6. Foreign Keys
ALTER TABLE "federations" ADD CONSTRAINT "federations_optSnapshotId_fkey" FOREIGN KEY ("optSnapshotId") REFERENCES "option_file_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- Regra: IDN-DEL-01
ALTER TABLE "federation_members" ADD CONSTRAINT "federation_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "club_manager_tenures" ADD CONSTRAINT "club_manager_tenures_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_manager_tenures" ADD CONSTRAINT "club_manager_tenures_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_manager_tenures" ADD CONSTRAINT "club_manager_tenures_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "federation_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "club_manager_tenures" ADD CONSTRAINT "club_manager_tenures_startedSeasonId_fkey" FOREIGN KEY ("startedSeasonId") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "club_manager_tenures" ADD CONSTRAINT "club_manager_tenures_endedSeasonId_fkey" FOREIGN KEY ("endedSeasonId") REFERENCES "seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "federation_invites" ADD CONSTRAINT "federation_invites_revokedByUserId_fkey" FOREIGN KEY ("revokedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "federation_invite_redemptions" ADD CONSTRAINT "federation_invite_redemptions_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "federation_invite_redemptions" ADD CONSTRAINT "federation_invite_redemptions_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "federation_invites"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "federation_invite_redemptions" ADD CONSTRAINT "federation_invite_redemptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "federation_invite_redemptions" ADD CONSTRAINT "federation_invite_redemptions_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "federation_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "federation_invite_redemptions" ADD CONSTRAINT "federation_invite_redemptions_assignedClubId_fkey" FOREIGN KEY ("assignedClubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "competition_series" ADD CONSTRAINT "competition_series_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "competition_series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_promotionDestinationId_fkey" FOREIGN KEY ("promotionDestinationId") REFERENCES "competitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_relegationDestinationId_fkey" FOREIGN KEY ("relegationDestinationId") REFERENCES "competitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "competition_qualification_rules" ADD CONSTRAINT "competition_qualification_rules_sourceSeriesId_fkey" FOREIGN KEY ("sourceSeriesId") REFERENCES "competition_series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "season_clubs" ADD CONSTRAINT "season_clubs_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "season_clubs" ADD CONSTRAINT "season_clubs_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "season_clubs" ADD CONSTRAINT "season_clubs_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "season_clubs" ADD CONSTRAINT "season_clubs_divisionCompetitionId_fkey" FOREIGN KEY ("divisionCompetitionId") REFERENCES "competitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Regra: SQD-ELE-03
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_loanFromClubId_fkey" FOREIGN KEY ("loanFromClubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. Índices únicos parciais e CHECK constraints de domínio no PostgreSQL

-- Regra: CMP-TEM-01 (no máximo 1 temporada ativa por federação)
CREATE UNIQUE INDEX "seasons_active_federation_key"
    ON "seasons"("federationId")
    WHERE "status" = 'active';

-- Regra: FED-MEM-11 (no máximo 1 mandato aberto por clube e por membro)
CREATE UNIQUE INDEX "club_manager_tenures_active_club_key"
    ON "club_manager_tenures"("clubId")
    WHERE "endedAt" IS NULL;

CREATE UNIQUE INDEX "club_manager_tenures_active_member_key"
    ON "club_manager_tenures"("memberId")
    WHERE "endedAt" IS NULL;

-- Regra: FED-INV-01 (no máximo 1 convite club_locked ativo por clube)
CREATE UNIQUE INDEX "federation_invites_active_club_locked_key"
    ON "federation_invites"("targetClubId")
    WHERE "kind" = 'club_locked' AND "revokedAt" IS NULL AND "usedCount" < 1;

-- Regra: FED-CLB-01
ALTER TABLE "clubs"
    ADD CONSTRAINT "clubs_opt_club_index_range_check"
    CHECK ("optClubIndex" IS NULL OR ("optClubIndex" >= 0 AND "optClubIndex" <= 139));

-- Regra: FIN-LED-03
ALTER TABLE "season_clubs"
    ADD CONSTRAINT "season_clubs_initial_budget_non_negative_check"
    CHECK ("initialBudget" >= 0);

-- Regra: SQD-PLY-01
ALTER TABLE "players"
    ADD CONSTRAINT "players_age_range_check"
    CHECK ("age" >= 15 AND "age" <= 46),
    ADD CONSTRAINT "players_overall_range_check"
    CHECK ("overall" >= 1 AND "overall" <= 99),
    ADD CONSTRAINT "players_base_overall_range_check"
    CHECK ("baseOverall" >= 1 AND "baseOverall" <= 99);

-- Regra: SQD-ELE-01, SQD-ELE-02, SQD-ELE-03, FIN-LED-03
ALTER TABLE "club_players"
    ADD CONSTRAINT "club_players_shirt_number_range_check"
    CHECK ("shirtNumber" >= 1 AND "shirtNumber" <= 99),
    ADD CONSTRAINT "club_players_opt_slot_index_range_check"
    CHECK ("optSlotIndex" IS NULL OR ("optSlotIndex" >= 0 AND "optSlotIndex" <= 31)),
    ADD CONSTRAINT "club_players_money_non_negative_check"
    CHECK ("acquiredPrice" >= 0 AND "salary" >= 0 AND ("releaseClause" IS NULL OR "releaseClause" >= 0)),
    ADD CONSTRAINT "club_players_loan_origin_required_check"
    CHECK (NOT "isOnLoan" OR "loanFromClubId" IS NOT NULL),
    ADD CONSTRAINT "club_players_closing_age_range_check"
    CHECK ("closingAge" IS NULL OR ("closingAge" >= 15 AND "closingAge" <= 46)),
    ADD CONSTRAINT "club_players_closing_overall_range_check"
    CHECK ("closingOverall" IS NULL OR ("closingOverall" >= 1 AND "closingOverall" <= 99));

-- Regra: FED-INV-01, FED-INV-05
ALTER TABLE "federation_invites"
    ADD CONSTRAINT "federation_invites_uses_valid_check"
    CHECK ("usedCount" >= 0 AND ("maxUses" IS NULL OR "maxUses" >= 1));
