-- CreateTable
CREATE TABLE "option_file_snapshots" (
    "id" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "storageKey" TEXT,
    "containerMeta" JSONB,
    "isOfficialTemplate" BOOLEAN NOT NULL DEFAULT false,
    "isDefaultTemplate" BOOLEAN NOT NULL DEFAULT false,
    "clubsCount" INTEGER NOT NULL,
    "playersCount" INTEGER NOT NULL,
    "clubsJson" JSONB NOT NULL,
    "playersJson" JSONB NOT NULL,
    "squadsJson" JSONB NOT NULL,
    "warningsJson" JSONB NOT NULL,
    "uploadedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "option_file_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "federations" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "logoUrl" TEXT,
    "coverImageUrl" TEXT,
    "planTier" TEXT NOT NULL DEFAULT 'free',
    "visibility" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL,
    "status" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "formatLabel" TEXT,
    "connectionType" TEXT,
    "economyModel" TEXT,
    "scheduleCadence" TEXT,
    "clubAssignmentMode" TEXT NOT NULL,
    "clubAssignmentPolicy" JSONB NOT NULL,
    "manifestFingerprint" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "federations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "federation_members" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clubId" TEXT,
    "role" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "bindingOrigin" TEXT,
    "waitlistPosition" INTEGER,
    "joinedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "federation_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "federation_invites" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "targetClubId" TEXT,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "federation_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "launchMode" TEXT NOT NULL,
    "patchUsed" TEXT NOT NULL,
    "optSnapshotId" TEXT,
    "baseOptPlatform" TEXT,
    "baseOptStorageKey" TEXT,
    "baseOptSha256" TEXT,
    "baseOptContainerMeta" JSONB,
    "currencySymbol" TEXT NOT NULL DEFAULT '€',
    "currencyPreset" TEXT NOT NULL DEFAULT 'EUR',
    "rulesVersion" INTEGER NOT NULL DEFAULT 1,
    "setupConfig" JSONB NOT NULL,
    "financesConfig" JSONB NOT NULL,
    "operationsConfig" JSONB NOT NULL,
    "draftConfig" JSONB NOT NULL,
    "manifestSnapshot" JSONB,
    "manifestFingerprint" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competitions" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "sourceClientId" TEXT,
    "kind" TEXT NOT NULL,
    "category" TEXT,
    "name" TEXT NOT NULL,
    "acronym" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "divisionLevel" INTEGER,
    "clubsCount" INTEGER NOT NULL,
    "format" TEXT NOT NULL,
    "scheduleConfig" JSONB NOT NULL,
    "promotionSlots" INTEGER NOT NULL DEFAULT 0,
    "relegationSlots" INTEGER NOT NULL DEFAULT 0,
    "promotionPlayoffSlots" INTEGER NOT NULL DEFAULT 0,
    "relegationPlayoffSlots" INTEGER NOT NULL DEFAULT 0,
    "promotionDestinationId" TEXT,
    "relegationDestinationId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_stages" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "config" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competition_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_qualification_rules" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "targetCompetitionId" TEXT NOT NULL,
    "sourceCompetitionId" TEXT,
    "sourceType" TEXT NOT NULL,
    "positionFrom" INTEGER NOT NULL DEFAULT 1,
    "slotsCount" INTEGER NOT NULL,
    "entryStage" TEXT NOT NULL,
    "targetStageOrder" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competition_qualification_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clubs" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "divisionCompetitionId" TEXT,
    "optClubIndex" INTEGER,
    "name" TEXT NOT NULL,
    "abbreviation" TEXT NOT NULL,
    "logoUrl" TEXT,
    "primaryColor" TEXT,
    "secondaryColor" TEXT,
    "initialBudget" BIGINT NOT NULL DEFAULT 0,
    "isEconomyFrozen" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clubs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "players" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "optPlayerId" INTEGER,
    "name" TEXT NOT NULL,
    "shirtName" TEXT,
    "originalClubName" TEXT,
    "nationality" TEXT NOT NULL,
    "nationalityCode" INTEGER,
    "age" INTEGER NOT NULL,
    "heightCm" INTEGER,
    "weightKg" INTEGER,
    "preferredFoot" TEXT NOT NULL,
    "favouredSide" TEXT NOT NULL,
    "injuryTolerance" TEXT NOT NULL,
    "registeredPosition" TEXT NOT NULL,
    "playablePositions" TEXT[],
    "overall" INTEGER NOT NULL,
    "attributes99" JSONB NOT NULL,
    "attributes8" JSONB NOT NULL,
    "specialSkills" TEXT[],
    "isRetired" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_players" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "optSlotIndex" INTEGER,
    "shirtNumber" INTEGER NOT NULL,
    "acquiredPrice" BIGINT NOT NULL DEFAULT 0,
    "salary" BIGINT NOT NULL DEFAULT 0,
    "isPreAllocated" BOOLEAN NOT NULL DEFAULT false,
    "isOnLoan" BOOLEAN NOT NULL DEFAULT false,
    "loanFromClubId" TEXT,
    "releaseClause" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "club_players_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "option_file_snapshots_sha256_key" ON "option_file_snapshots"("sha256");

-- CreateIndex
CREATE INDEX "option_file_snapshots_isDefaultTemplate_idx" ON "option_file_snapshots"("isDefaultTemplate");

-- CreateIndex
CREATE INDEX "option_file_snapshots_isOfficialTemplate_idx" ON "option_file_snapshots"("isOfficialTemplate");

-- CreateIndex
CREATE INDEX "option_file_snapshots_uploadedByUserId_idx" ON "option_file_snapshots"("uploadedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "federations_slug_key" ON "federations"("slug");

-- CreateIndex
CREATE INDEX "federations_ownerId_idx" ON "federations"("ownerId");

-- CreateIndex
CREATE INDEX "federations_isPublic_status_idx" ON "federations"("isPublic", "status");

-- CreateIndex
CREATE INDEX "federation_members_userId_idx" ON "federation_members"("userId");

-- CreateIndex
CREATE INDEX "federation_members_federationId_clubId_idx" ON "federation_members"("federationId", "clubId");

-- CreateIndex
CREATE INDEX "federation_members_federationId_role_idx" ON "federation_members"("federationId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "federation_members_federationId_userId_key" ON "federation_members"("federationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "federation_members_federationId_clubId_key" ON "federation_members"("federationId", "clubId");

-- CreateIndex
CREATE UNIQUE INDEX "federation_invites_code_key" ON "federation_invites"("code");

-- CreateIndex
CREATE INDEX "federation_invites_federationId_idx" ON "federation_invites"("federationId");

-- CreateIndex
CREATE INDEX "federation_invites_federationId_kind_idx" ON "federation_invites"("federationId", "kind");

-- CreateIndex
CREATE INDEX "federation_invites_targetClubId_idx" ON "federation_invites"("targetClubId");

-- CreateIndex
CREATE INDEX "seasons_federationId_status_idx" ON "seasons"("federationId", "status");

-- CreateIndex
CREATE INDEX "seasons_optSnapshotId_idx" ON "seasons"("optSnapshotId");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_federationId_number_key" ON "seasons"("federationId", "number");

-- CreateIndex
CREATE INDEX "competitions_federationId_seasonId_idx" ON "competitions"("federationId", "seasonId");

-- CreateIndex
CREATE INDEX "competitions_seasonId_kind_idx" ON "competitions"("seasonId", "kind");

-- CreateIndex
CREATE INDEX "competition_stages_federationId_competitionId_idx" ON "competition_stages"("federationId", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_stages_competitionId_order_key" ON "competition_stages"("competitionId", "order");

-- CreateIndex
CREATE INDEX "competition_qualification_rules_federationId_targetCompetit_idx" ON "competition_qualification_rules"("federationId", "targetCompetitionId");

-- CreateIndex
CREATE INDEX "competition_qualification_rules_sourceCompetitionId_idx" ON "competition_qualification_rules"("sourceCompetitionId");

-- CreateIndex
CREATE INDEX "clubs_federationId_seasonId_idx" ON "clubs"("federationId", "seasonId");

-- CreateIndex
CREATE INDEX "clubs_divisionCompetitionId_idx" ON "clubs"("divisionCompetitionId");

-- CreateIndex
CREATE UNIQUE INDEX "clubs_seasonId_optClubIndex_key" ON "clubs"("seasonId", "optClubIndex");

-- CreateIndex
CREATE INDEX "players_federationId_registeredPosition_idx" ON "players"("federationId", "registeredPosition");

-- CreateIndex
CREATE INDEX "players_federationId_overall_idx" ON "players"("federationId", "overall");

-- CreateIndex
CREATE UNIQUE INDEX "players_federationId_optPlayerId_key" ON "players"("federationId", "optPlayerId");

-- CreateIndex
CREATE INDEX "club_players_federationId_seasonId_clubId_idx" ON "club_players"("federationId", "seasonId", "clubId");

-- CreateIndex
CREATE UNIQUE INDEX "club_players_seasonId_playerId_key" ON "club_players"("seasonId", "playerId");

-- CreateIndex
CREATE UNIQUE INDEX "club_players_clubId_shirtNumber_key" ON "club_players"("clubId", "shirtNumber");

-- AddForeignKey
ALTER TABLE "option_file_snapshots" ADD CONSTRAINT "option_file_snapshots_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federations" ADD CONSTRAINT "federations_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federation_members" ADD CONSTRAINT "federation_members_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federation_members" ADD CONSTRAINT "federation_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federation_members" ADD CONSTRAINT "federation_members_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federation_invites" ADD CONSTRAINT "federation_invites_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federation_invites" ADD CONSTRAINT "federation_invites_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "federation_invites" ADD CONSTRAINT "federation_invites_targetClubId_fkey" FOREIGN KEY ("targetClubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_optSnapshotId_fkey" FOREIGN KEY ("optSnapshotId") REFERENCES "option_file_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_stages" ADD CONSTRAINT "competition_stages_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_stages" ADD CONSTRAINT "competition_stages_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_qualification_rules" ADD CONSTRAINT "competition_qualification_rules_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_qualification_rules" ADD CONSTRAINT "competition_qualification_rules_targetCompetitionId_fkey" FOREIGN KEY ("targetCompetitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_qualification_rules" ADD CONSTRAINT "competition_qualification_rules_sourceCompetitionId_fkey" FOREIGN KEY ("sourceCompetitionId") REFERENCES "competitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_divisionCompetitionId_fkey" FOREIGN KEY ("divisionCompetitionId") REFERENCES "competitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_players" ADD CONSTRAINT "club_players_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
