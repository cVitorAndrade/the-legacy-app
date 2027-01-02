-- =============================================================================
-- Migração M10 (Bloco 8A): Schema da Fase 5 — Competições Vivas, Copas,
-- Rodadas, Partidas, Provas PES 6, Participação/Notas, Conflitos, Disciplina,
-- Telemetria IA (Append-Only) e Sala de Troféus
-- Regras: PLT-TEN-01, PLT-TIM-01, IDN-DEL-01, CMP-FMT-01, CMP-STG-01,
--         CMP-STG-02, CMP-QLF-01, CMP-QLF-02, CMP-QLF-03, MAT-RPT-01,
--         MAT-EVT-01, MAT-PRZ-01, MAT-WO-01, MAT-DIS-01, MAT-RET-01,
--         MAT-AUT-01, FIN-CAP-01, FIN-SAL-01, GAM-TRF-01
-- Achados: A17-12, A18-12, A06-07, A07-11, A09-06
--
-- Plano de rollback (100% aditiva — apenas tabelas novas, índices únicos
-- auxiliares e triggers das novas tabelas):
--   1. Dropar triggers/funções de competition_stages (no_type_mutation),
--      match_ai_extraction_telemetry, matches, knockout_rounds, stage_standings e stage_groups;
--   2. Dropar as 17 novas tabelas em ordem reversa de FK;
--   3. Dropar os 5 índices únicos auxiliares em clubs, players,
--      competition_series, competition_stages e competition_qualification_rules.
-- =============================================================================

-- CreateTable
CREATE TABLE "stage_groups" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stage_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stage_standings" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "groupId" TEXT,
    "clubId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "previousRank" INTEGER,
    "played" INTEGER NOT NULL DEFAULT 0,
    "won" INTEGER NOT NULL DEFAULT 0,
    "drawn" INTEGER NOT NULL DEFAULT 0,
    "lost" INTEGER NOT NULL DEFAULT 0,
    "goalsFor" INTEGER NOT NULL DEFAULT 0,
    "goalsAgainst" INTEGER NOT NULL DEFAULT 0,
    "goalDifference" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "pointsDeduction" INTEGER NOT NULL DEFAULT 0,
    "yellowCards" INTEGER NOT NULL DEFAULT 0,
    "secondYellowCards" INTEGER NOT NULL DEFAULT 0,
    "redCards" INTEGER NOT NULL DEFAULT 0,
    "formJson" JSONB NOT NULL DEFAULT '[]',
    "homePlayed" INTEGER NOT NULL DEFAULT 0,
    "homeWon" INTEGER NOT NULL DEFAULT 0,
    "homeDrawn" INTEGER NOT NULL DEFAULT 0,
    "homeLost" INTEGER NOT NULL DEFAULT 0,
    "homeGoalsFor" INTEGER NOT NULL DEFAULT 0,
    "homeGoalsAgainst" INTEGER NOT NULL DEFAULT 0,
    "homePoints" INTEGER NOT NULL DEFAULT 0,
    "homeFormJson" JSONB NOT NULL DEFAULT '[]',
    "awayPlayed" INTEGER NOT NULL DEFAULT 0,
    "awayWon" INTEGER NOT NULL DEFAULT 0,
    "awayDrawn" INTEGER NOT NULL DEFAULT 0,
    "awayLost" INTEGER NOT NULL DEFAULT 0,
    "awayGoalsFor" INTEGER NOT NULL DEFAULT 0,
    "awayGoalsAgainst" INTEGER NOT NULL DEFAULT 0,
    "awayPoints" INTEGER NOT NULL DEFAULT 0,
    "awayFormJson" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stage_standings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knockout_rounds" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "roundOrder" INTEGER NOT NULL,
    "roundType" TEXT NOT NULL,
    "legsFormat" TEXT NOT NULL,
    "isThirdPlace" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "knockout_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knockout_ties" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "tieCode" TEXT NOT NULL,
    "slotOrder" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'tbd',
    "isBye" BOOLEAN NOT NULL DEFAULT false,
    "homeClubId" TEXT,
    "awayClubId" TEXT,
    "homeSeedLabel" TEXT NOT NULL,
    "awaySeedLabel" TEXT NOT NULL,
    "nextTieId" TEXT,
    "nextTieSlot" TEXT,
    "loserNextTieId" TEXT,
    "loserNextTieSlot" TEXT,
    "aggregateHome" INTEGER,
    "aggregateAway" INTEGER,
    "penaltiesHome" INTEGER,
    "penaltiesAway" INTEGER,
    "winnerClubId" TEXT,
    "loserClubId" TEXT,
    "decidedBy" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "knockout_ties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_participants" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "qualificationRuleId" TEXT,
    "originType" TEXT NOT NULL,
    "originPosition" INTEGER,
    "manualOrder" INTEGER,
    "seedRank" INTEGER,
    "entryStage" TEXT NOT NULL DEFAULT 'initial',
    "drawSeed" TEXT,
    "confirmedByUserId" TEXT,
    "confirmedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "competition_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trophies" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionSeriesId" TEXT,
    "competitionId" TEXT,
    "clubId" TEXT,
    "managerMemberId" TEXT,
    "userId" TEXT,
    "playerId" TEXT,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "trophyAssetUrl" TEXT,
    "snapshotMeta" JSONB NOT NULL DEFAULT '{}',
    "awardedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "trophies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_rounds" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "opensAt" TIMESTAMPTZ(3),
    "closesAt" TIMESTAMPTZ(3),
    "graceEndsAt" TIMESTAMPTZ(3),
    "extendedClosesAt" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "closedAt" TIMESTAMPTZ(3),
    "payrollBilledAt" TIMESTAMPTZ(3),
    "trainingProcessedAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "competition_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "competitionRoundId" TEXT,
    "groupId" TEXT,
    "knockoutTieId" TEXT,
    "legNumber" INTEGER,
    "roundNumber" INTEGER,
    "homeClubId" TEXT NOT NULL,
    "awayClubId" TEXT NOT NULL,
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "penaltiesHome" INTEGER,
    "penaltiesAway" INTEGER,
    "outcomeKind" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "registrationMethod" TEXT,
    "scheduleStatus" TEXT NOT NULL DEFAULT 'unscheduled',
    "scheduledAt" TIMESTAMPTZ(3),
    "proposedByClubId" TEXT,
    "serverRoom" TEXT,
    "scheduleNote" TEXT,
    "autoApprovalAt" TIMESTAMPTZ(3),
    "complementSubmittedAt" TIMESTAMPTZ(3),
    "complementSubmittedByUserId" TEXT,
    "confirmedAt" TIMESTAMPTZ(3),
    "rectifiedAt" TIMESTAMPTZ(3),
    "rectifiedByUserId" TEXT,
    "motmPlayerId" TEXT,
    "technicalStatsJson" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_reports" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "submittedByUserId" TEXT NOT NULL,
    "submittedByClubId" TEXT,
    "reportRole" TEXT NOT NULL,
    "homeScore" INTEGER NOT NULL,
    "awayScore" INTEGER NOT NULL,
    "penaltiesHome" INTEGER,
    "penaltiesAway" INTEGER,
    "proposedEventsJson" JSONB NOT NULL DEFAULT '[]',
    "proposedAppearancesJson" JSONB,
    "motmPlayerId" TEXT,
    "technicalStatsJson" JSONB,
    "note" TEXT,
    "isWalkoverRequest" BOOLEAN NOT NULL DEFAULT false,
    "walkoverWinnerSide" TEXT,
    "method" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "submittedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_report_attachments" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "reportId" TEXT,
    "uploadedByUserId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "screenType" TEXT NOT NULL,
    "classifiedBy" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "originalFileName" TEXT,
    "expiresAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_report_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_events" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "playerId" TEXT,
    "relatedPlayerId" TEXT,
    "type" TEXT NOT NULL,
    "goalStyle" TEXT,
    "minute" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_player_appearances" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "isStarter" BOOLEAN NOT NULL DEFAULT false,
    "participated" BOOLEAN NOT NULL DEFAULT true,
    "playedPosition" TEXT,
    "isGoalkeeperAppearance" BOOLEAN NOT NULL DEFAULT false,
    "rating" DECIMAL(4,2),
    "isMotm" BOOLEAN NOT NULL DEFAULT false,
    "flaggedSuspendedIrregular" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_player_appearances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_conflicts" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "homeReportId" TEXT,
    "awayReportId" TEXT,
    "openedByUserId" TEXT NOT NULL,
    "openedByClubId" TEXT,
    "reason" TEXT,
    "discrepanciesJson" JSONB NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolvedByUserId" TEXT,
    "isSelfArbitration" BOOLEAN NOT NULL DEFAULT false,
    "verdict" TEXT,
    "officialEventsJson" JSONB,
    "justification" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "openedAt" TIMESTAMPTZ(3) NOT NULL,
    "resolvedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_conflicts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_conflict_evidence_requests" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "conflictId" TEXT NOT NULL,
    "requestedByUserId" TEXT NOT NULL,
    "targetClubId" TEXT,
    "targetSide" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "dueAt" TIMESTAMPTZ(3),
    "fulfilledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_conflict_evidence_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_conflict_attachments" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "conflictId" TEXT NOT NULL,
    "evidenceRequestId" TEXT,
    "uploadedByUserId" TEXT NOT NULL,
    "uploadedByClubId" TEXT,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "originalFileName" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_conflict_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_suspensions" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "competitionId" TEXT,
    "playerId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "sourceMatchId" TEXT,
    "sourceEventId" TEXT,
    "reason" TEXT NOT NULL,
    "cardScopeApplied" TEXT NOT NULL,
    "matchesRequired" INTEGER NOT NULL,
    "matchesServed" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "resetRuleApplied" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "resolvedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "player_suspensions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_ai_extraction_telemetry" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "screenType" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "fieldDiffsJson" JSONB NOT NULL DEFAULT '{}',
    "editRate" DECIMAL(5,4) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "match_ai_extraction_telemetry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stage_groups_tenant_season_comp_idx" ON "stage_groups"("federationId", "seasonId", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "stage_groups_tenant_stage_id_key" ON "stage_groups"("federationId", "stageId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "stage_groups_stageId_order_key" ON "stage_groups"("stageId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "stage_groups_stageId_name_key" ON "stage_groups"("stageId", "name");

-- CreateIndex
CREATE INDEX "stage_standings_tenant_stage_pos_idx" ON "stage_standings"("federationId", "stageId", "groupId", "position");

-- CreateIndex
CREATE INDEX "stage_standings_tenant_season_comp_idx" ON "stage_standings"("federationId", "seasonId", "competitionId");

-- CreateIndex
CREATE INDEX "stage_standings_federationId_clubId_idx" ON "stage_standings"("federationId", "clubId");

-- CreateIndex
CREATE UNIQUE INDEX "stage_standings_stageId_clubId_key" ON "stage_standings"("stageId", "clubId");

-- CreateIndex
CREATE INDEX "ko_rounds_tenant_season_comp_idx" ON "knockout_rounds"("federationId", "seasonId", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "ko_rounds_tenant_stage_id_key" ON "knockout_rounds"("federationId", "stageId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "knockout_rounds_stageId_roundOrder_key" ON "knockout_rounds"("stageId", "roundOrder");

-- CreateIndex
CREATE INDEX "ko_ties_tenant_season_comp_idx" ON "knockout_ties"("federationId", "seasonId", "competitionId");

-- CreateIndex
CREATE INDEX "knockout_ties_roundId_idx" ON "knockout_ties"("roundId");

-- CreateIndex
CREATE INDEX "knockout_ties_nextTieId_idx" ON "knockout_ties"("nextTieId");

-- CreateIndex
CREATE INDEX "knockout_ties_loserNextTieId_idx" ON "knockout_ties"("loserNextTieId");

-- CreateIndex
CREATE UNIQUE INDEX "ko_ties_tenant_stage_id_key" ON "knockout_ties"("federationId", "stageId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "knockout_ties_stageId_tieCode_key" ON "knockout_ties"("stageId", "tieCode");

-- CreateIndex
CREATE UNIQUE INDEX "knockout_ties_roundId_slotOrder_key" ON "knockout_ties"("roundId", "slotOrder");

-- CreateIndex
CREATE INDEX "comp_part_tenant_season_comp_idx" ON "competition_participants"("federationId", "seasonId", "competitionId");

-- CreateIndex
CREATE INDEX "competition_participants_federationId_clubId_idx" ON "competition_participants"("federationId", "clubId");

-- CreateIndex
CREATE INDEX "competition_participants_qualificationRuleId_idx" ON "competition_participants"("qualificationRuleId");

-- CreateIndex
CREATE INDEX "competition_participants_confirmedByUserId_idx" ON "competition_participants"("confirmedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_participants_competitionId_clubId_key" ON "competition_participants"("competitionId", "clubId");

-- CreateIndex
CREATE INDEX "trophies_userId_awardedAt_desc_idx" ON "trophies"("userId", "awardedAt" DESC);

-- CreateIndex
CREATE INDEX "trophies_federationId_seasonId_idx" ON "trophies"("federationId", "seasonId");

-- CreateIndex
CREATE INDEX "trophies_federationId_competitionSeriesId_idx" ON "trophies"("federationId", "competitionSeriesId");

-- CreateIndex
CREATE INDEX "trophies_tenant_comp_cat_idx" ON "trophies"("federationId", "competitionId", "category");

-- CreateIndex
CREATE INDEX "trophies_federationId_clubId_idx" ON "trophies"("federationId", "clubId");

-- CreateIndex
CREATE INDEX "trophies_federationId_playerId_idx" ON "trophies"("federationId", "playerId");

-- CreateIndex
CREATE INDEX "trophies_managerMemberId_idx" ON "trophies"("managerMemberId");

-- CreateIndex
CREATE INDEX "comp_rounds_tenant_season_comp_idx" ON "competition_rounds"("federationId", "seasonId", "competitionId");

-- CreateIndex
CREATE INDEX "comp_rounds_tenant_status_closes_idx" ON "competition_rounds"("federationId", "status", "closesAt");

-- CreateIndex
CREATE UNIQUE INDEX "comp_rounds_tenant_stage_id_key" ON "competition_rounds"("federationId", "stageId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "competition_rounds_stageId_roundNumber_key" ON "competition_rounds"("stageId", "roundNumber");

-- CreateIndex
CREATE INDEX "matches_tenant_season_comp_status_idx" ON "matches"("federationId", "seasonId", "competitionId", "status");

-- CreateIndex
CREATE INDEX "matches_tenant_stage_round_idx" ON "matches"("federationId", "stageId", "roundNumber");

-- CreateIndex
CREATE INDEX "matches_federationId_competitionRoundId_idx" ON "matches"("federationId", "competitionRoundId");

-- CreateIndex
CREATE INDEX "matches_federationId_homeClubId_idx" ON "matches"("federationId", "homeClubId");

-- CreateIndex
CREATE INDEX "matches_federationId_awayClubId_idx" ON "matches"("federationId", "awayClubId");

-- CreateIndex
CREATE INDEX "matches_status_autoApprovalAt_idx" ON "matches"("status", "autoApprovalAt");

-- CreateIndex
CREATE INDEX "matches_groupId_idx" ON "matches"("groupId");

-- CreateIndex
CREATE INDEX "matches_knockoutTieId_idx" ON "matches"("knockoutTieId");

-- CreateIndex
CREATE INDEX "matches_motmPlayerId_idx" ON "matches"("motmPlayerId");

-- CreateIndex
CREATE UNIQUE INDEX "matches_tenant_season_id_key" ON "matches"("federationId", "seasonId", "id");

-- CreateIndex
CREATE INDEX "mrep_tenant_match_submitted_idx" ON "match_reports"("federationId", "matchId", "submittedAt");

-- CreateIndex
CREATE INDEX "match_reports_submittedByUserId_idx" ON "match_reports"("submittedByUserId");

-- CreateIndex
CREATE INDEX "match_reports_submittedByClubId_idx" ON "match_reports"("submittedByClubId");

-- CreateIndex
CREATE INDEX "match_reports_motmPlayerId_idx" ON "match_reports"("motmPlayerId");

-- CreateIndex
CREATE UNIQUE INDEX "mrep_tenant_match_id_key" ON "match_reports"("federationId", "matchId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "match_reports_federationId_idempotencyKey_key" ON "match_reports"("federationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "matt_tenant_match_status_idx" ON "match_report_attachments"("federationId", "matchId", "status");

-- CreateIndex
CREATE INDEX "match_report_attachments_federationId_reportId_idx" ON "match_report_attachments"("federationId", "reportId");

-- CreateIndex
CREATE INDEX "match_report_attachments_uploadedByUserId_idx" ON "match_report_attachments"("uploadedByUserId");

-- CreateIndex
CREATE INDEX "mevt_tenant_season_match_idx" ON "match_events"("federationId", "seasonId", "matchId");

-- CreateIndex
CREATE INDEX "mevt_tenant_season_player_type_idx" ON "match_events"("federationId", "seasonId", "playerId", "type");

-- CreateIndex
CREATE INDEX "mevt_tenant_season_rel_player_idx" ON "match_events"("federationId", "seasonId", "relatedPlayerId");

-- CreateIndex
CREATE INDEX "mevt_tenant_season_club_type_idx" ON "match_events"("federationId", "seasonId", "clubId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "mevt_tenant_match_id_key" ON "match_events"("federationId", "matchId", "id");

-- CreateIndex
CREATE INDEX "mapp_tenant_season_club_idx" ON "match_player_appearances"("federationId", "seasonId", "clubId");

-- CreateIndex
CREATE INDEX "mapp_tenant_season_player_idx" ON "match_player_appearances"("federationId", "seasonId", "playerId");

-- CreateIndex
CREATE INDEX "mapp_tenant_match_club_idx" ON "match_player_appearances"("federationId", "matchId", "clubId");

-- CreateIndex
CREATE UNIQUE INDEX "match_player_appearances_matchId_playerId_key" ON "match_player_appearances"("matchId", "playerId");

-- CreateIndex
CREATE INDEX "mcnf_tenant_season_status_idx" ON "match_conflicts"("federationId", "seasonId", "status");

-- CreateIndex
CREATE INDEX "match_conflicts_federationId_matchId_idx" ON "match_conflicts"("federationId", "matchId");

-- CreateIndex
CREATE INDEX "match_conflicts_openedByUserId_idx" ON "match_conflicts"("openedByUserId");

-- CreateIndex
CREATE INDEX "match_conflicts_resolvedByUserId_idx" ON "match_conflicts"("resolvedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "mcnf_tenant_match_id_key" ON "match_conflicts"("federationId", "matchId", "id");

-- CreateIndex
CREATE INDEX "mcer_tenant_conflict_status_idx" ON "match_conflict_evidence_requests"("federationId", "conflictId", "status");

-- CreateIndex
CREATE INDEX "match_conflict_evidence_requests_federationId_matchId_idx" ON "match_conflict_evidence_requests"("federationId", "matchId");

-- CreateIndex
CREATE INDEX "match_conflict_evidence_requests_requestedByUserId_idx" ON "match_conflict_evidence_requests"("requestedByUserId");

-- CreateIndex
CREATE INDEX "match_conflict_evidence_requests_targetClubId_idx" ON "match_conflict_evidence_requests"("targetClubId");

-- CreateIndex
CREATE UNIQUE INDEX "mcer_tenant_conflict_id_key" ON "match_conflict_evidence_requests"("federationId", "conflictId", "id");

-- CreateIndex
CREATE INDEX "mcat_tenant_conflict_created_idx" ON "match_conflict_attachments"("federationId", "conflictId", "createdAt");

-- CreateIndex
CREATE INDEX "match_conflict_attachments_federationId_matchId_idx" ON "match_conflict_attachments"("federationId", "matchId");

-- CreateIndex
CREATE INDEX "match_conflict_attachments_evidenceRequestId_idx" ON "match_conflict_attachments"("evidenceRequestId");

-- CreateIndex
CREATE INDEX "match_conflict_attachments_uploadedByUserId_idx" ON "match_conflict_attachments"("uploadedByUserId");

-- CreateIndex
CREATE INDEX "psus_tenant_season_player_st_idx" ON "player_suspensions"("federationId", "seasonId", "playerId", "status");

-- CreateIndex
CREATE INDEX "psus_tenant_season_club_st_idx" ON "player_suspensions"("federationId", "seasonId", "clubId", "status");

-- CreateIndex
CREATE INDEX "psus_tenant_comp_status_idx" ON "player_suspensions"("federationId", "competitionId", "status");

-- CreateIndex
CREATE INDEX "player_suspensions_sourceMatchId_idx" ON "player_suspensions"("sourceMatchId");

-- CreateIndex
CREATE INDEX "player_suspensions_sourceEventId_idx" ON "player_suspensions"("sourceEventId");

-- CreateIndex
CREATE INDEX "mait_tenant_created_desc_idx" ON "match_ai_extraction_telemetry"("federationId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "match_ai_extraction_telemetry_federationId_matchId_idx" ON "match_ai_extraction_telemetry"("federationId", "matchId");

-- CreateIndex
CREATE INDEX "match_ai_extraction_telemetry_federationId_reportId_idx" ON "match_ai_extraction_telemetry"("federationId", "reportId");

-- CreateIndex
CREATE INDEX "mait_screen_prompt_created_idx" ON "match_ai_extraction_telemetry"("screenType", "promptVersion", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "clubs_federationId_id_key" ON "clubs"("federationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "cqr_tenant_target_id_key" ON "competition_qualification_rules"("federationId", "targetCompetitionId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "competition_series_federationId_id_key" ON "competition_series"("federationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "competition_stages_federationId_competitionId_id_key" ON "competition_stages"("federationId", "competitionId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "players_federationId_id_key" ON "players"("federationId", "id");

-- AddForeignKey
ALTER TABLE "stage_groups" ADD CONSTRAINT "stage_groups_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_groups" ADD CONSTRAINT "stage_groups_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_groups" ADD CONSTRAINT "stage_groups_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_groups" ADD CONSTRAINT "stage_groups_tenant_stage_fkey" FOREIGN KEY ("federationId", "competitionId", "stageId") REFERENCES "competition_stages"("federationId", "competitionId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_standings" ADD CONSTRAINT "stage_standings_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_standings" ADD CONSTRAINT "stage_standings_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_standings" ADD CONSTRAINT "stage_standings_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_standings" ADD CONSTRAINT "stage_standings_tenant_stage_fkey" FOREIGN KEY ("federationId", "competitionId", "stageId") REFERENCES "competition_stages"("federationId", "competitionId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_standings" ADD CONSTRAINT "stage_standings_tenant_group_fkey" FOREIGN KEY ("federationId", "stageId", "groupId") REFERENCES "stage_groups"("federationId", "stageId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_standings" ADD CONSTRAINT "stage_standings_tenant_club_fkey" FOREIGN KEY ("federationId", "clubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_rounds" ADD CONSTRAINT "knockout_rounds_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_rounds" ADD CONSTRAINT "ko_rounds_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_rounds" ADD CONSTRAINT "ko_rounds_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_rounds" ADD CONSTRAINT "ko_rounds_tenant_stage_fkey" FOREIGN KEY ("federationId", "competitionId", "stageId") REFERENCES "competition_stages"("federationId", "competitionId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "knockout_ties_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_stage_fkey" FOREIGN KEY ("federationId", "competitionId", "stageId") REFERENCES "competition_stages"("federationId", "competitionId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_round_fkey" FOREIGN KEY ("federationId", "stageId", "roundId") REFERENCES "knockout_rounds"("federationId", "stageId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_home_club_fkey" FOREIGN KEY ("federationId", "homeClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_away_club_fkey" FOREIGN KEY ("federationId", "awayClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_winner_club_fkey" FOREIGN KEY ("federationId", "winnerClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_loser_club_fkey" FOREIGN KEY ("federationId", "loserClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_next_tie_fkey" FOREIGN KEY ("federationId", "stageId", "nextTieId") REFERENCES "knockout_ties"("federationId", "stageId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "knockout_ties" ADD CONSTRAINT "ko_ties_tenant_loser_next_fkey" FOREIGN KEY ("federationId", "stageId", "loserNextTieId") REFERENCES "knockout_ties"("federationId", "stageId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "competition_participants_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "comp_part_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "comp_part_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "comp_part_tenant_club_fkey" FOREIGN KEY ("federationId", "clubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey (PG 15+: preserva federationId/competitionId NOT NULL ao remover regra)
ALTER TABLE "competition_participants" ADD CONSTRAINT "comp_part_tenant_qrule_fkey" FOREIGN KEY ("federationId", "competitionId", "qualificationRuleId") REFERENCES "competition_qualification_rules"("federationId", "targetCompetitionId", "id") ON DELETE SET NULL ("qualificationRuleId") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "competition_participants_confirmedByUserId_fkey" FOREIGN KEY ("confirmedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_tenant_series_fkey" FOREIGN KEY ("federationId", "competitionSeriesId") REFERENCES "competition_series"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_tenant_club_fkey" FOREIGN KEY ("federationId", "clubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_tenant_member_fkey" FOREIGN KEY ("federationId", "managerMemberId") REFERENCES "federation_members"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trophies" ADD CONSTRAINT "trophies_tenant_player_fkey" FOREIGN KEY ("federationId", "playerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_rounds" ADD CONSTRAINT "competition_rounds_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_rounds" ADD CONSTRAINT "comp_rounds_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_rounds" ADD CONSTRAINT "comp_rounds_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_rounds" ADD CONSTRAINT "comp_rounds_tenant_stage_fkey" FOREIGN KEY ("federationId", "competitionId", "stageId") REFERENCES "competition_stages"("federationId", "competitionId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_stage_fkey" FOREIGN KEY ("federationId", "competitionId", "stageId") REFERENCES "competition_stages"("federationId", "competitionId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey (PG 15+: preserva federationId/stageId NOT NULL ao remover rodada)
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_round_fkey" FOREIGN KEY ("federationId", "stageId", "competitionRoundId") REFERENCES "competition_rounds"("federationId", "stageId", "id") ON DELETE SET NULL ("competitionRoundId") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_group_fkey" FOREIGN KEY ("federationId", "stageId", "groupId") REFERENCES "stage_groups"("federationId", "stageId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_ko_tie_fkey" FOREIGN KEY ("federationId", "stageId", "knockoutTieId") REFERENCES "knockout_ties"("federationId", "stageId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_home_club_fkey" FOREIGN KEY ("federationId", "homeClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_away_club_fkey" FOREIGN KEY ("federationId", "awayClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_prop_club_fkey" FOREIGN KEY ("federationId", "proposedByClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_motm_player_fkey" FOREIGN KEY ("federationId", "motmPlayerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_complementSubmittedByUserId_fkey" FOREIGN KEY ("complementSubmittedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_rectifiedByUserId_fkey" FOREIGN KEY ("rectifiedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_reports" ADD CONSTRAINT "match_reports_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_reports" ADD CONSTRAINT "mrep_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_reports" ADD CONSTRAINT "mrep_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_reports" ADD CONSTRAINT "match_reports_submittedByUserId_fkey" FOREIGN KEY ("submittedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_reports" ADD CONSTRAINT "mrep_tenant_club_fkey" FOREIGN KEY ("federationId", "submittedByClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_reports" ADD CONSTRAINT "mrep_tenant_motm_player_fkey" FOREIGN KEY ("federationId", "motmPlayerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_report_attachments" ADD CONSTRAINT "match_report_attachments_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_report_attachments" ADD CONSTRAINT "matt_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_report_attachments" ADD CONSTRAINT "matt_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_report_attachments" ADD CONSTRAINT "matt_tenant_report_fkey" FOREIGN KEY ("federationId", "matchId", "reportId") REFERENCES "match_reports"("federationId", "matchId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_report_attachments" ADD CONSTRAINT "match_report_attachments_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "mevt_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "mevt_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "mevt_tenant_club_fkey" FOREIGN KEY ("federationId", "clubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "mevt_tenant_player_fkey" FOREIGN KEY ("federationId", "playerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "mevt_tenant_rel_player_fkey" FOREIGN KEY ("federationId", "relatedPlayerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_player_appearances" ADD CONSTRAINT "match_player_appearances_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_player_appearances" ADD CONSTRAINT "mapp_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_player_appearances" ADD CONSTRAINT "mapp_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_player_appearances" ADD CONSTRAINT "mapp_tenant_club_fkey" FOREIGN KEY ("federationId", "clubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_player_appearances" ADD CONSTRAINT "mapp_tenant_player_fkey" FOREIGN KEY ("federationId", "playerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflicts" ADD CONSTRAINT "match_conflicts_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflicts" ADD CONSTRAINT "mcnf_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflicts" ADD CONSTRAINT "mcnf_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey (PG 15+: preserva federationId/matchId NOT NULL ao remover report)
ALTER TABLE "match_conflicts" ADD CONSTRAINT "mcnf_tenant_home_rep_fkey" FOREIGN KEY ("federationId", "matchId", "homeReportId") REFERENCES "match_reports"("federationId", "matchId", "id") ON DELETE SET NULL ("homeReportId") ON UPDATE CASCADE;

-- AddForeignKey (PG 15+: preserva federationId/matchId NOT NULL ao remover report)
ALTER TABLE "match_conflicts" ADD CONSTRAINT "mcnf_tenant_away_rep_fkey" FOREIGN KEY ("federationId", "matchId", "awayReportId") REFERENCES "match_reports"("federationId", "matchId", "id") ON DELETE SET NULL ("awayReportId") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflicts" ADD CONSTRAINT "match_conflicts_openedByUserId_fkey" FOREIGN KEY ("openedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflicts" ADD CONSTRAINT "mcnf_tenant_open_club_fkey" FOREIGN KEY ("federationId", "openedByClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflicts" ADD CONSTRAINT "match_conflicts_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_evidence_requests" ADD CONSTRAINT "match_conflict_evidence_requests_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_evidence_requests" ADD CONSTRAINT "mcer_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_evidence_requests" ADD CONSTRAINT "mcer_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_evidence_requests" ADD CONSTRAINT "mcer_tenant_conflict_fkey" FOREIGN KEY ("federationId", "matchId", "conflictId") REFERENCES "match_conflicts"("federationId", "matchId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_evidence_requests" ADD CONSTRAINT "match_conflict_evidence_requests_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_evidence_requests" ADD CONSTRAINT "mcer_tenant_target_club_fkey" FOREIGN KEY ("federationId", "targetClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "match_conflict_attachments_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "mcat_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "mcat_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "mcat_tenant_conflict_fkey" FOREIGN KEY ("federationId", "matchId", "conflictId") REFERENCES "match_conflicts"("federationId", "matchId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey (PG 15+: preserva federationId/conflictId NOT NULL ao remover pedido)
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "mcat_tenant_evreq_fkey" FOREIGN KEY ("federationId", "conflictId", "evidenceRequestId") REFERENCES "match_conflict_evidence_requests"("federationId", "conflictId", "id") ON DELETE SET NULL ("evidenceRequestId") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "match_conflict_attachments_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_conflict_attachments" ADD CONSTRAINT "mcat_tenant_club_fkey" FOREIGN KEY ("federationId", "uploadedByClubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_suspensions" ADD CONSTRAINT "player_suspensions_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_suspensions" ADD CONSTRAINT "psus_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_suspensions" ADD CONSTRAINT "psus_tenant_comp_fkey" FOREIGN KEY ("federationId", "seasonId", "competitionId") REFERENCES "competitions"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_suspensions" ADD CONSTRAINT "psus_tenant_player_fkey" FOREIGN KEY ("federationId", "playerId") REFERENCES "players"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_suspensions" ADD CONSTRAINT "psus_tenant_club_fkey" FOREIGN KEY ("federationId", "clubId") REFERENCES "clubs"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_suspensions" ADD CONSTRAINT "psus_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "sourceMatchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey (PG 15+: preserva federationId/sourceMatchId NOT NULL ao remover evento)
ALTER TABLE "player_suspensions" ADD CONSTRAINT "psus_tenant_event_fkey" FOREIGN KEY ("federationId", "sourceMatchId", "sourceEventId") REFERENCES "match_events"("federationId", "matchId", "id") ON DELETE SET NULL ("sourceEventId") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_ai_extraction_telemetry" ADD CONSTRAINT "match_ai_extraction_telemetry_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_ai_extraction_telemetry" ADD CONSTRAINT "mait_tenant_season_fkey" FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_ai_extraction_telemetry" ADD CONSTRAINT "mait_tenant_match_fkey" FOREIGN KEY ("federationId", "seasonId", "matchId") REFERENCES "matches"("federationId", "seasonId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_ai_extraction_telemetry" ADD CONSTRAINT "mait_tenant_report_fkey" FOREIGN KEY ("federationId", "matchId", "reportId") REFERENCES "match_reports"("federationId", "matchId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- =============================================================================
-- 2. Índices Únicos Parciais & Índices Operacionais Parciais (M10)
-- =============================================================================

-- Regra: CMP-FMT-01 (A17-12) — no máximo 1 Final e 1 Disputa de 3º Lugar por stage KNOCKOUT
CREATE UNIQUE INDEX "ko_rounds_single_final_key"
  ON "knockout_rounds"("stageId")
  WHERE "roundType" = 'final';

CREATE UNIQUE INDEX "ko_rounds_single_third_place_key"
  ON "knockout_rounds"("stageId")
  WHERE "roundType" = 'third_place';

-- Regra: CMP-QLF-01, CMP-FMT-01 (A06-07, A17-12) — ordem manual e seedRank únicos por competição
CREATE UNIQUE INDEX "comp_part_manual_order_key"
  ON "competition_participants"("competitionId", "manualOrder")
  WHERE "manualOrder" IS NOT NULL;

CREATE UNIQUE INDEX "comp_part_seed_rank_key"
  ON "competition_participants"("competitionId", "seedRank")
  WHERE "seedRank" IS NOT NULL;

-- Regra: CMP-STG-02 (A18-12) — no máximo 1 jogo por (knockoutTieId, legNumber)
CREATE UNIQUE INDEX "matches_ko_tie_leg_key"
  ON "matches"("knockoutTieId", "legNumber")
  WHERE "knockoutTieId" IS NOT NULL AND "legNumber" IS NOT NULL;

-- Regra: MAT-RPT-01 (A18-12) — fluxo "Confirmar e complementar" permitido no máximo 1x por partida
CREATE UNIQUE INDEX "mrep_single_complement_per_match_key"
  ON "match_reports"("matchId")
  WHERE "reportRole" = 'complement';

-- Regra: MAT-RPT-01 (8A, 8C-2) — índice parcial para job BullMQ de limpeza de anexos órfãos (TTL 24h)
CREATE INDEX "matt_pending_expires_idx"
  ON "match_report_attachments"("expiresAt")
  WHERE "status" = 'pending' AND "expiresAt" IS NOT NULL;

-- Regra: MAT-RPT-01 (8A, 8C-2) — unicidade de MOTM em match_player_appearances (no máximo 1 por partida)
CREATE UNIQUE INDEX "mapp_single_motm_per_match_key"
  ON "match_player_appearances"("matchId")
  WHERE "isMotm" = TRUE;

-- Regra: MAT-RPT-01, MAT-AUT-01 (A18-12) — no máximo 1 conflito aberto simultâneo por partida
CREATE UNIQUE INDEX "mcnf_single_open_per_match_key"
  ON "match_conflicts"("matchId")
  WHERE "status" = 'open';

-- =============================================================================
-- 3. CHECK Constraints — Grupo A (Competições, Tabelas, Copas, Participantes & Troféus)
-- =============================================================================

-- Regra: CMP-FMT-01, CMP-STG-01 (A17-12)
ALTER TABLE "stage_groups"
  ADD CONSTRAINT "stage_groups_name_len_check"
    CHECK (char_length(btrim("name")) BETWEEN 1 AND 60),
  ADD CONSTRAINT "stage_groups_short_name_len_check"
    CHECK (char_length(btrim("shortName")) BETWEEN 1 AND 16),
  ADD CONSTRAINT "stage_groups_order_positive_check"
    CHECK ("order" >= 1);

-- Regra: CMP-STG-01, FIN-CAP-01, MAT-DIS-01 (A17-12)
ALTER TABLE "stage_standings"
  ADD CONSTRAINT "stage_standings_rank_bounds_check"
    CHECK ("position" >= 1 AND ("previousRank" IS NULL OR "previousRank" >= 1)),
  ADD CONSTRAINT "stage_standings_counters_non_neg_check"
    CHECK (
      "played" >= 0
      AND "won" >= 0
      AND "drawn" >= 0
      AND "lost" >= 0
      AND "goalsFor" >= 0
      AND "goalsAgainst" >= 0
      AND "pointsDeduction" >= 0
      AND "yellowCards" >= 0
      AND "secondYellowCards" >= 0
      AND "redCards" >= 0
      AND "homePlayed" >= 0
      AND "homeWon" >= 0
      AND "homeDrawn" >= 0
      AND "homeLost" >= 0
      AND "homeGoalsFor" >= 0
      AND "homeGoalsAgainst" >= 0
      AND "homePoints" >= 0
      AND "awayPlayed" >= 0
      AND "awayWon" >= 0
      AND "awayDrawn" >= 0
      AND "awayLost" >= 0
      AND "awayGoalsFor" >= 0
      AND "awayGoalsAgainst" >= 0
      AND "awayPoints" >= 0
    ),
  ADD CONSTRAINT "stage_standings_splits_math_check"
    CHECK (
      "played" = "won" + "drawn" + "lost"
      AND "homePlayed" = "homeWon" + "homeDrawn" + "homeLost"
      AND "awayPlayed" = "awayWon" + "awayDrawn" + "awayLost"
      AND "played" = "homePlayed" + "awayPlayed"
      AND "won" = "homeWon" + "awayWon"
      AND "drawn" = "homeDrawn" + "awayDrawn"
      AND "lost" = "homeLost" + "awayLost"
      AND "goalsFor" = "homeGoalsFor" + "awayGoalsFor"
      AND "goalsAgainst" = "homeGoalsAgainst" + "awayGoalsAgainst"
      AND "goalDifference" = "goalsFor" - "goalsAgainst"
      AND "points" = ("homePoints" + "awayPoints") - "pointsDeduction"
    ),
  ADD CONSTRAINT "stage_standings_forms_array_check"
    CHECK (
      jsonb_typeof("formJson") = 'array'
      AND jsonb_typeof("homeFormJson") = 'array'
      AND jsonb_typeof("awayFormJson") = 'array'
    ),
  ADD CONSTRAINT "stage_standings_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: CMP-FMT-01 (A17-12)
ALTER TABLE "knockout_rounds"
  ADD CONSTRAINT "ko_rounds_name_len_check"
    CHECK (char_length(btrim("name")) BETWEEN 1 AND 80),
  ADD CONSTRAINT "ko_rounds_short_name_len_check"
    CHECK (char_length(btrim("shortName")) BETWEEN 1 AND 20),
  ADD CONSTRAINT "ko_rounds_order_positive_check"
    CHECK ("roundOrder" >= 1),
  ADD CONSTRAINT "ko_rounds_type_check"
    CHECK ("roundType" IN ('preliminary', 'regular', 'third_place', 'final')),
  ADD CONSTRAINT "ko_rounds_legs_format_check"
    CHECK ("legsFormat" IN ('single_leg', 'two_legs')),
  ADD CONSTRAINT "ko_rounds_third_place_sync_check"
    CHECK ("isThirdPlace" = ("roundType" = 'third_place')),
  ADD CONSTRAINT "ko_rounds_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: CMP-FMT-01, MAT-WO-01 (A17-12)
ALTER TABLE "knockout_ties"
  ADD CONSTRAINT "ko_ties_code_len_check"
    CHECK (char_length(btrim("tieCode")) BETWEEN 1 AND 24),
  ADD CONSTRAINT "ko_ties_slot_order_positive_check"
    CHECK ("slotOrder" >= 1),
  ADD CONSTRAINT "ko_ties_seed_labels_non_empty_check"
    CHECK (
      char_length(btrim("homeSeedLabel")) BETWEEN 1 AND 80
      AND char_length(btrim("awaySeedLabel")) BETWEEN 1 AND 80
    ),
  ADD CONSTRAINT "ko_ties_status_check"
    CHECK ("status" IN ('tbd', 'scheduled', 'in_progress', 'finished')),
  ADD CONSTRAINT "ko_ties_distinct_clubs_check"
    CHECK (
      ("homeClubId" IS NULL OR "awayClubId" IS NULL OR "homeClubId" <> "awayClubId")
      AND ("winnerClubId" IS NULL OR "loserClubId" IS NULL OR "winnerClubId" <> "loserClubId")
    ),
  ADD CONSTRAINT "ko_ties_outcome_clubs_member_check"
    CHECK (
      (
        "winnerClubId" IS NULL
        OR ("homeClubId" IS NOT NULL AND "winnerClubId" = "homeClubId")
        OR ("awayClubId" IS NOT NULL AND "winnerClubId" = "awayClubId")
      )
      AND (
        "loserClubId" IS NULL
        OR ("homeClubId" IS NOT NULL AND "loserClubId" = "homeClubId")
        OR ("awayClubId" IS NOT NULL AND "loserClubId" = "awayClubId")
      )
    ),
  ADD CONSTRAINT "ko_ties_no_self_next_check"
    CHECK (
      ("nextTieId" IS NULL OR "nextTieId" <> "id")
      AND ("loserNextTieId" IS NULL OR "loserNextTieId" <> "id")
    ),
  ADD CONSTRAINT "ko_ties_next_slots_check"
    CHECK (
      ("nextTieId" IS NULL) = ("nextTieSlot" IS NULL)
      AND ("nextTieSlot" IS NULL OR "nextTieSlot" IN ('home', 'away'))
      AND ("loserNextTieId" IS NULL) = ("loserNextTieSlot" IS NULL)
      AND ("loserNextTieSlot" IS NULL OR "loserNextTieSlot" IN ('home', 'away'))
    ),
  ADD CONSTRAINT "ko_ties_decided_by_check"
    CHECK (
      "decidedBy" IS NULL
      OR "decidedBy" IN ('regular', 'extra_time', 'penalties', 'away_goals', 'walkover', 'admin_decision', 'bye')
    ),
  ADD CONSTRAINT "ko_ties_lifecycle_check"
    CHECK (
      (
        "status" = 'finished'
        AND "winnerClubId" IS NOT NULL
        AND "decidedBy" IS NOT NULL
        AND ("isBye" = TRUE OR ("homeClubId" IS NOT NULL AND "awayClubId" IS NOT NULL AND "loserClubId" IS NOT NULL))
      )
      OR ("status" <> 'finished' AND "winnerClubId" IS NULL AND "loserClubId" IS NULL AND "decidedBy" IS NULL)
    ),
  ADD CONSTRAINT "ko_ties_bye_consistency_check"
    CHECK (
      (
        NOT "isBye"
        OR (
          ("homeClubId" IS NULL OR "awayClubId" IS NULL)
          AND "loserClubId" IS NULL
          AND ("decidedBy" IS NULL OR "decidedBy" = 'bye')
        )
      )
      AND ("decidedBy" IS NULL OR "decidedBy" <> 'bye' OR "isBye" = TRUE)
    ),
  ADD CONSTRAINT "ko_ties_scores_bounds_check"
    CHECK (
      ("aggregateHome" IS NULL) = ("aggregateAway" IS NULL)
      AND ("aggregateHome" IS NULL OR ("aggregateHome" >= 0 AND "aggregateAway" >= 0))
      AND ("penaltiesHome" IS NULL) = ("penaltiesAway" IS NULL)
      AND (
        "penaltiesHome" IS NULL
        OR (
          "penaltiesHome" BETWEEN 0 AND 50
          AND "penaltiesAway" BETWEEN 0 AND 50
          AND "penaltiesHome" <> "penaltiesAway"
        )
      )
      AND (
        "decidedBy" IS NULL
        OR "decidedBy" <> 'penalties'
        OR ("penaltiesHome" IS NOT NULL AND "penaltiesAway" IS NOT NULL)
      )
    ),
  ADD CONSTRAINT "ko_ties_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: CMP-QLF-01, CMP-QLF-02, CMP-QLF-03 (A06-07, A17-12)
ALTER TABLE "competition_participants"
  ADD CONSTRAINT "comp_part_origin_type_check"
    CHECK (
      "originType" IN (
        'division_member',
        'qualification_rule',
        'manual_invite',
        'contingency_manual',
        'contingency_random',
        'duplicate_fallback'
      )
    ),
  ADD CONSTRAINT "comp_part_entry_stage_check"
    CHECK ("entryStage" IN ('initial', 'knockout_bye')),
  ADD CONSTRAINT "comp_part_orders_positive_check"
    CHECK (
      ("originPosition" IS NULL OR "originPosition" >= 1)
      AND ("manualOrder" IS NULL OR "manualOrder" >= 1)
      AND ("seedRank" IS NULL OR "seedRank" >= 1)
    ),
  ADD CONSTRAINT "comp_part_draw_seed_non_empty_check"
    CHECK ("drawSeed" IS NULL OR char_length(btrim("drawSeed")) >= 1);

-- Regra: GAM-TRF-01, IDN-DEL-01 (A17-12, ADR 0005)
ALTER TABLE "trophies"
  ADD CONSTRAINT "trophies_category_check"
    CHECK (
      "category" IN (
        'champion',
        'runner_up',
        'top_scorer',
        'top_assister',
        'best_goalkeeper',
        'mvp',
        'highest_avg_rating',
        'fair_play',
        'mission',
        'custom'
      )
    ),
  ADD CONSTRAINT "trophies_title_len_check"
    CHECK (char_length(btrim("title")) BETWEEN 1 AND 120),
  ADD CONSTRAINT "trophies_snapshot_meta_obj_check"
    CHECK (jsonb_typeof("snapshotMeta") = 'object'),
  ADD CONSTRAINT "trophies_recipient_present_check"
    CHECK (
      "clubId" IS NOT NULL
      OR "userId" IS NOT NULL
      OR "playerId" IS NOT NULL
      OR "managerMemberId" IS NOT NULL
    );

-- =============================================================================
-- 4. CHECK Constraints — Grupo B (Rodadas, Partidas, Provas, Eventos, Notas,
--    Conflitos, Disciplina & Telemetria IA)
-- =============================================================================

-- Regra: MAT-PRZ-01, FIN-SAL-01, PLT-TIM-01 (A07-11, A18-12)
ALTER TABLE "competition_rounds"
  ADD CONSTRAINT "comp_rounds_number_positive_check"
    CHECK ("roundNumber" >= 1),
  ADD CONSTRAINT "comp_rounds_label_len_check"
    CHECK (char_length(btrim("label")) BETWEEN 1 AND 80),
  ADD CONSTRAINT "comp_rounds_status_check"
    CHECK ("status" IN ('pending', 'open', 'grace', 'extended', 'closed')),
  ADD CONSTRAINT "comp_rounds_timeline_check"
    CHECK (
      ("status" = 'pending' OR "opensAt" IS NOT NULL)
      AND ("closesAt" IS NULL OR "opensAt" IS NULL OR "closesAt" > "opensAt")
      AND ("graceEndsAt" IS NULL OR ("closesAt" IS NOT NULL AND "graceEndsAt" >= "closesAt"))
      AND (
        "extendedClosesAt" IS NULL
        OR ("closesAt" IS NOT NULL AND "extendedClosesAt" > COALESCE("graceEndsAt", "closesAt"))
      )
      AND ("status" <> 'grace' OR ("closesAt" IS NOT NULL AND "graceEndsAt" IS NOT NULL))
      AND ("status" <> 'extended' OR "extendedClosesAt" IS NOT NULL)
      AND (("status" = 'closed') = ("closedAt" IS NOT NULL))
      AND ("closedAt" IS NULL OR "opensAt" IS NULL OR "closedAt" >= "opensAt")
    ),
  ADD CONSTRAINT "comp_rounds_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: CMP-STG-02, MAT-RPT-01, MAT-WO-01, MAT-RET-01 (A18-12)
ALTER TABLE "matches"
  ADD CONSTRAINT "matches_distinct_clubs_check"
    CHECK ("homeClubId" <> "awayClubId"),
  ADD CONSTRAINT "matches_stage_context_check"
    CHECK (
      NOT ("groupId" IS NOT NULL AND "knockoutTieId" IS NOT NULL)
      AND (
        ("knockoutTieId" IS NULL AND "legNumber" IS NULL)
        OR ("knockoutTieId" IS NOT NULL AND "legNumber" IS NOT NULL AND "legNumber" IN (1, 2))
      )
      AND ("roundNumber" IS NULL OR "roundNumber" >= 1)
    ),
  ADD CONSTRAINT "matches_scores_bounds_check"
    CHECK (
      ("homeScore" IS NULL) = ("awayScore" IS NULL)
      AND (
        "homeScore" IS NULL
        OR ("homeScore" BETWEEN 0 AND 30 AND "awayScore" BETWEEN 0 AND 30)
      )
      AND ("penaltiesHome" IS NULL) = ("penaltiesAway" IS NULL)
      AND (
        "penaltiesHome" IS NULL
        OR (
          "penaltiesHome" BETWEEN 0 AND 50
          AND "penaltiesAway" BETWEEN 0 AND 50
          AND "penaltiesHome" <> "penaltiesAway"
        )
      )
      AND ("outcomeKind" <> 'penalties' OR ("penaltiesHome" IS NOT NULL AND "penaltiesAway" IS NOT NULL))
      AND (
        "knockoutTieId" IS NOT NULL
        OR (
          "outcomeKind" NOT IN ('extra_time', 'penalties')
          AND "penaltiesHome" IS NULL
          AND "penaltiesAway" IS NULL
        )
      )
    ),
  ADD CONSTRAINT "matches_outcome_kind_check"
    CHECK (
      "outcomeKind" IN (
        'normal',
        'extra_time',
        'penalties',
        'wo_home',
        'wo_away',
        'wo_double',
        'not_played'
      )
    ),
  ADD CONSTRAINT "matches_no_ko_wo_double_check"
    CHECK (NOT ("knockoutTieId" IS NOT NULL AND "outcomeKind" = 'wo_double')),
  ADD CONSTRAINT "matches_status_check"
    CHECK ("status" IN ('scheduled', 'pending_approval', 'confirmed', 'conflict')),
  ADD CONSTRAINT "matches_reg_method_check"
    CHECK (
      "registrationMethod" IS NULL
      OR "registrationMethod" IN ('ai_image', 'ai_text', 'manual')
    ),
  ADD CONSTRAINT "matches_schedule_check"
    CHECK (
      "scheduleStatus" IN ('unscheduled', 'proposed', 'agreed')
      AND (
        ("scheduleStatus" = 'unscheduled' AND "scheduledAt" IS NULL AND "proposedByClubId" IS NULL)
        OR ("scheduleStatus" IN ('proposed', 'agreed') AND "scheduledAt" IS NOT NULL)
      )
      AND ("proposedByClubId" IS NULL OR "proposedByClubId" IN ("homeClubId", "awayClubId"))
    ),
  ADD CONSTRAINT "matches_confirmed_lifecycle_check"
    CHECK (
      (("status" = 'confirmed') = ("confirmedAt" IS NOT NULL))
      AND (
        "status" <> 'confirmed'
        OR "outcomeKind" = 'not_played'
        OR ("homeScore" IS NOT NULL AND "awayScore" IS NOT NULL)
      )
      AND (("complementSubmittedAt" IS NULL) = ("complementSubmittedByUserId" IS NULL))
      AND (("rectifiedAt" IS NULL) = ("rectifiedByUserId" IS NULL))
    ),
  ADD CONSTRAINT "matches_tech_stats_obj_check"
    CHECK ("technicalStatsJson" IS NULL OR jsonb_typeof("technicalStatsJson") = 'object'),
  ADD CONSTRAINT "matches_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: MAT-RPT-01, PLT-TEN-01 (A18-12)
ALTER TABLE "match_reports"
  ADD CONSTRAINT "mrep_role_check"
    CHECK ("reportRole" IN ('primary', 'counter', 'complement')),
  ADD CONSTRAINT "mrep_scores_bounds_check"
    CHECK (
      "homeScore" BETWEEN 0 AND 30
      AND "awayScore" BETWEEN 0 AND 30
      AND ("penaltiesHome" IS NULL) = ("penaltiesAway" IS NULL)
      AND (
        "penaltiesHome" IS NULL
        OR (
          "penaltiesHome" BETWEEN 0 AND 50
          AND "penaltiesAway" BETWEEN 0 AND 50
          AND "penaltiesHome" <> "penaltiesAway"
        )
      )
    ),
  ADD CONSTRAINT "mrep_json_shapes_check"
    CHECK (
      jsonb_typeof("proposedEventsJson") = 'array'
      AND ("proposedAppearancesJson" IS NULL OR jsonb_typeof("proposedAppearancesJson") = 'array')
      AND ("technicalStatsJson" IS NULL OR jsonb_typeof("technicalStatsJson") = 'object')
    ),
  ADD CONSTRAINT "mrep_wo_consistency_check"
    CHECK (
      ("isWalkoverRequest" = TRUE AND "walkoverWinnerSide" IS NOT NULL AND "walkoverWinnerSide" IN ('home', 'away'))
      OR ("isWalkoverRequest" = FALSE AND "walkoverWinnerSide" IS NULL)
    ),
  ADD CONSTRAINT "mrep_method_check"
    CHECK ("method" IN ('ai_image', 'ai_text', 'manual')),
  ADD CONSTRAINT "mrep_idempotency_key_len_check"
    CHECK (char_length(btrim("idempotencyKey")) BETWEEN 4 AND 160);

-- Regra: MAT-RPT-01 (8A, 8C-2)
ALTER TABLE "match_report_attachments"
  ADD CONSTRAINT "matt_status_lifecycle_check"
    CHECK (
      ("status" = 'pending' AND "reportId" IS NULL AND "expiresAt" IS NOT NULL)
      OR ("status" = 'linked' AND "reportId" IS NOT NULL AND "expiresAt" IS NULL)
    ),
  ADD CONSTRAINT "matt_screen_type_check"
    CHECK (
      "screenType" IN (
        'match_details',
        'assists',
        'individual_ratings_home',
        'individual_ratings_away',
        'match_stats',
        'own_goal_events',
        'motm_highlight'
      )
    ),
  ADD CONSTRAINT "matt_classified_by_check"
    CHECK ("classifiedBy" IN ('ai', 'manual')),
  ADD CONSTRAINT "matt_storage_meta_check"
    CHECK (
      char_length(btrim("storageKey")) >= 1
      AND "mimeType" IN ('image/webp', 'image/jpeg', 'image/png')
      AND "sizeBytes" BETWEEN 1 AND 10485760
      AND "sha256" ~ '^[a-f0-9]{64}$'
      AND ("expiresAt" IS NULL OR "expiresAt" > "createdAt")
    );

-- Regra: MAT-EVT-01, MAT-DIS-01 (A09-06, A18-12, T04-09)
ALTER TABLE "match_events"
  ADD CONSTRAINT "mevt_type_check"
    CHECK ("type" IN ('goal', 'assist', 'yellow', 'second_yellow', 'red', 'own_goal')),
  ADD CONSTRAINT "mevt_player_required_except_og_check"
    CHECK ("type" = 'own_goal' OR "playerId" IS NOT NULL),
  ADD CONSTRAINT "mevt_minute_bounds_check"
    CHECK ("minute" IS NULL OR "minute" BETWEEN 1 AND 120),
  ADD CONSTRAINT "mevt_goal_style_check"
    CHECK (
      ("type" = 'goal' AND ("goalStyle" IS NULL OR "goalStyle" IN ('normal', 'penalty', 'free_kick')))
      OR ("type" <> 'goal' AND "goalStyle" IS NULL)
    ),
  ADD CONSTRAINT "mevt_assist_eligibility_check"
    CHECK (
      "relatedPlayerId" IS NULL
      OR (
        "type" = 'goal'
        AND ("goalStyle" IS NULL OR "goalStyle" IN ('normal', 'free_kick'))
        AND "relatedPlayerId" <> "playerId"
      )
    );

-- Regra: MAT-RPT-01, FIN-PRZ-01, MAT-DIS-01 (8A — faixa rígida 1.0..10.0 sem exigir passo 0.5)
ALTER TABLE "match_player_appearances"
  ADD CONSTRAINT "mapp_rating_bounds_check"
    CHECK ("rating" IS NULL OR ("rating" >= 1.0 AND "rating" <= 10.0)),
  ADD CONSTRAINT "mapp_participation_consistency_check"
    CHECK (
      (NOT "isStarter" OR "participated" = TRUE)
      AND (
        "participated" = TRUE
        OR ("rating" IS NULL AND "isMotm" = FALSE AND "isGoalkeeperAppearance" = FALSE)
      )
    ),
  ADD CONSTRAINT "mapp_played_position_check"
    CHECK (
      "playedPosition" IS NULL
      OR "playedPosition" IN ('GK', 'SW', 'CB', 'SB', 'DM', 'WB', 'CM', 'SM', 'AM', 'WF', 'SS', 'CF')
    ),
  ADD CONSTRAINT "mapp_source_check"
    CHECK ("source" IN ('ai', 'manual'));

-- Regra: MAT-RPT-01, MAT-AUT-01 (A18-12, ADR 0005)
ALTER TABLE "match_conflicts"
  ADD CONSTRAINT "mcnf_scope_check"
    CHECK ("scope" IN ('layer1', 'layer2')),
  ADD CONSTRAINT "mcnf_status_check"
    CHECK ("status" IN ('open', 'resolved', 'dismissed')),
  ADD CONSTRAINT "mcnf_json_shapes_check"
    CHECK (
      jsonb_typeof("discrepanciesJson") = 'array'
      AND ("officialEventsJson" IS NULL OR jsonb_typeof("officialEventsJson") = 'array')
    ),
  ADD CONSTRAINT "mcnf_verdict_check"
    CHECK (
      (
        "verdict" IS NULL
        OR "verdict" IN (
          'accept_home',
          'accept_away',
          'custom_score',
          'wo_home',
          'wo_away',
          'wo_double',
          'homologate_without_complement'
        )
      )
      AND ("verdict" IS NULL OR "verdict" <> 'homologate_without_complement' OR "scope" = 'layer2')
    ),
  ADD CONSTRAINT "mcnf_lifecycle_check"
    CHECK (
      ("justification" IS NULL OR char_length(btrim("justification")) <= 1000)
      AND (
        (
          "status" = 'open'
          AND "resolvedByUserId" IS NULL
          AND "resolvedAt" IS NULL
          AND "verdict" IS NULL
          AND "isSelfArbitration" = FALSE
        )
        OR (
          "status" = 'resolved'
          AND "resolvedByUserId" IS NOT NULL
          AND "resolvedAt" IS NOT NULL
          AND "verdict" IS NOT NULL
          AND "justification" IS NOT NULL
          AND char_length(btrim("justification")) BETWEEN 3 AND 1000
        )
        OR (
          "status" = 'dismissed'
          AND "resolvedByUserId" IS NOT NULL
          AND "resolvedAt" IS NOT NULL
          AND "verdict" IS NULL
        )
      )
    ),
  ADD CONSTRAINT "mcnf_distinct_reports_check"
    CHECK ("homeReportId" IS NULL OR "awayReportId" IS NULL OR "homeReportId" <> "awayReportId"),
  ADD CONSTRAINT "mcnf_resolved_after_opened_check"
    CHECK ("resolvedAt" IS NULL OR "resolvedAt" >= "openedAt"),
  ADD CONSTRAINT "mcnf_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: MAT-RPT-01, MAT-AUT-01 (ADR 0005, 8A)
ALTER TABLE "match_conflict_evidence_requests"
  ADD CONSTRAINT "mcer_target_side_check"
    CHECK (
      ("targetSide" = 'both' AND "targetClubId" IS NULL)
      OR ("targetSide" IN ('home', 'away') AND "targetClubId" IS NOT NULL)
    ),
  ADD CONSTRAINT "mcer_message_len_check"
    CHECK (char_length(btrim("message")) BETWEEN 3 AND 1000),
  ADD CONSTRAINT "mcer_status_lifecycle_check"
    CHECK (
      "status" IN ('pending', 'fulfilled', 'cancelled')
      AND (("status" = 'fulfilled') = ("fulfilledAt" IS NOT NULL))
      AND ("dueAt" IS NULL OR "dueAt" > "createdAt")
      AND ("fulfilledAt" IS NULL OR "fulfilledAt" >= "createdAt")
    );

-- Regra: MAT-RPT-01 (ADR 0005, 8A)
ALTER TABLE "match_conflict_attachments"
  ADD CONSTRAINT "mcat_storage_meta_check"
    CHECK (
      char_length(btrim("storageKey")) >= 1
      AND "mimeType" IN ('image/webp', 'image/jpeg', 'image/png')
      AND "sizeBytes" BETWEEN 1 AND 10485760
      AND "sha256" ~ '^[a-f0-9]{64}$'
    );

-- Regra: MAT-DIS-01 (A09-06, A18-12, ADR 0005)
ALTER TABLE "player_suspensions"
  ADD CONSTRAINT "psus_reason_check"
    CHECK ("reason" IN ('yellow_accumulation', 'second_yellow', 'direct_red', 'admin_discipline')),
  ADD CONSTRAINT "psus_scope_comp_check"
    CHECK (
      ("cardScopeApplied" = 'per_competition' AND "competitionId" IS NOT NULL)
      OR ("cardScopeApplied" = 'federation_wide' AND "competitionId" IS NULL)
    ),
  ADD CONSTRAINT "psus_source_match_check"
    CHECK (
      ("reason" = 'admin_discipline' OR "sourceMatchId" IS NOT NULL)
      AND ("sourceEventId" IS NULL OR "sourceMatchId" IS NOT NULL)
    ),
  ADD CONSTRAINT "psus_matches_bounds_check"
    CHECK (
      "matchesRequired" BETWEEN 1 AND 20
      AND "matchesServed" >= 0
      AND "matchesServed" <= "matchesRequired"
      AND ("reason" <> 'second_yellow' OR "matchesRequired" = 1)
    ),
  ADD CONSTRAINT "psus_lifecycle_check"
    CHECK (
      "status" IN ('active', 'served', 'reset', 'revoked')
      AND (("status" = 'active') = ("resolvedAt" IS NULL))
      AND ("status" <> 'served' OR "matchesServed" = "matchesRequired")
      AND (("status" = 'reset') = ("resetRuleApplied" IS NOT NULL))
      AND ("resetRuleApplied" IS NULL OR "resetRuleApplied" IN ('season_rollover', 'admin_override'))
      AND ("resolvedAt" IS NULL OR "resolvedAt" >= "createdAt")
    ),
  ADD CONSTRAINT "psus_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: MAT-RPT-01 (8A, 8C-2)
ALTER TABLE "match_ai_extraction_telemetry"
  ADD CONSTRAINT "mait_screen_type_check"
    CHECK (
      "screenType" IN (
        'match_details',
        'assists',
        'individual_ratings_home',
        'individual_ratings_away',
        'match_stats',
        'own_goal_events',
        'motm_highlight'
      )
    ),
  ADD CONSTRAINT "mait_metadata_check"
    CHECK (
      char_length(btrim("promptVersion")) BETWEEN 1 AND 40
      AND char_length(btrim("model")) BETWEEN 1 AND 80
      AND jsonb_typeof("fieldDiffsJson") = 'object'
      AND "editRate" >= 0
      AND "editRate" <= 1
    );

-- =============================================================================
-- 5. Triggers SQL — Imutabilidade Append-Only da Telemetria IA e Integridade
--    de Tipo de Estágio (CMP-STG-01, CMP-STG-02, CMP-FMT-01, MAT-WO-01, MAT-RPT-01)
-- =============================================================================

-- Regra: MAT-RPT-01 (8A, 8C-2) — proíbe UPDATE, DELETE e TRUNCATE em match_ai_extraction_telemetry
CREATE OR REPLACE FUNCTION prevent_match_ai_telemetry_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'MAT-RPT-01: match_ai_extraction_telemetry is append-only; % is prohibited', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "mait_no_update_delete_row_trg"
  BEFORE UPDATE OR DELETE ON "match_ai_extraction_telemetry"
  FOR EACH ROW EXECUTE FUNCTION prevent_match_ai_telemetry_mutation();

CREATE TRIGGER "mait_no_update_delete_stmt_trg"
  BEFORE UPDATE OR DELETE ON "match_ai_extraction_telemetry"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_match_ai_telemetry_mutation();

CREATE TRIGGER "mait_no_truncate_trg"
  BEFORE TRUNCATE ON "match_ai_extraction_telemetry"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_match_ai_telemetry_mutation();

-- Regra: CMP-FMT-01, CMP-STG-01 — stage_groups só pode existir em stage do tipo GROUP_STAGE
CREATE OR REPLACE FUNCTION enforce_stage_groups_stage_type()
RETURNS trigger AS $$
DECLARE
  stage_type TEXT;
BEGIN
  SELECT "type" INTO stage_type
  FROM "competition_stages"
  WHERE "id" = NEW."stageId"
    AND "federationId" = NEW."federationId";

  IF stage_type IS DISTINCT FROM 'GROUP_STAGE' THEN
    RAISE EXCEPTION 'CMP-STG-01: stage_groups exige competition_stages.type = GROUP_STAGE (recebido: %)', stage_type
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_stage_groups_stage_type"
  BEFORE INSERT OR UPDATE OF "stageId" ON "stage_groups"
  FOR EACH ROW EXECUTE FUNCTION enforce_stage_groups_stage_type();

-- Regra: CMP-STG-01 — stage_standings exige groupId IS NULL em LEAGUE e groupId IS NOT NULL em GROUP_STAGE
CREATE OR REPLACE FUNCTION enforce_stage_standings_stage_type()
RETURNS trigger AS $$
DECLARE
  stage_type TEXT;
BEGIN
  SELECT "type" INTO stage_type
  FROM "competition_stages"
  WHERE "id" = NEW."stageId"
    AND "federationId" = NEW."federationId";

  IF stage_type = 'LEAGUE' AND NEW."groupId" IS NOT NULL THEN
    RAISE EXCEPTION 'CMP-STG-01: stage_standings em stage LEAGUE exige groupId IS NULL'
      USING ERRCODE = 'check_violation';
  ELSIF stage_type = 'GROUP_STAGE' AND NEW."groupId" IS NULL THEN
    RAISE EXCEPTION 'CMP-STG-01: stage_standings em stage GROUP_STAGE exige groupId IS NOT NULL'
      USING ERRCODE = 'check_violation';
  ELSIF stage_type IS DISTINCT FROM 'LEAGUE' AND stage_type IS DISTINCT FROM 'GROUP_STAGE' THEN
    RAISE EXCEPTION 'CMP-STG-01: stage_standings não é permitido em stage do tipo %', stage_type
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_stage_standings_stage_type"
  BEFORE INSERT OR UPDATE OF "stageId", "groupId" ON "stage_standings"
  FOR EACH ROW EXECUTE FUNCTION enforce_stage_standings_stage_type();

-- Regra: CMP-FMT-01 — knockout_rounds só pode existir em stage do tipo KNOCKOUT
CREATE OR REPLACE FUNCTION enforce_knockout_rounds_stage_type()
RETURNS trigger AS $$
DECLARE
  stage_type TEXT;
BEGIN
  SELECT "type" INTO stage_type
  FROM "competition_stages"
  WHERE "id" = NEW."stageId"
    AND "federationId" = NEW."federationId";

  IF stage_type IS DISTINCT FROM 'KNOCKOUT' THEN
    RAISE EXCEPTION 'CMP-FMT-01: knockout_rounds exige competition_stages.type = KNOCKOUT (recebido: %)', stage_type
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_knockout_rounds_stage_type"
  BEFORE INSERT OR UPDATE OF "stageId" ON "knockout_rounds"
  FOR EACH ROW EXECUTE FUNCTION enforce_knockout_rounds_stage_type();

-- Regra: CMP-STG-02, MAT-WO-01 — integridade de stageId × groupId × knockoutTieId × outcomeKind em matches
CREATE OR REPLACE FUNCTION enforce_matches_stage_integrity()
RETURNS trigger AS $$
DECLARE
  stage_type TEXT;
BEGIN
  SELECT "type" INTO stage_type
  FROM "competition_stages"
  WHERE "id" = NEW."stageId"
    AND "federationId" = NEW."federationId";

  IF stage_type = 'LEAGUE' THEN
    IF NEW."groupId" IS NOT NULL OR NEW."knockoutTieId" IS NOT NULL THEN
      RAISE EXCEPTION 'CMP-STG-02: partida em stage LEAGUE exige groupId IS NULL e knockoutTieId IS NULL'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSIF stage_type = 'GROUP_STAGE' THEN
    IF NEW."groupId" IS NULL OR NEW."knockoutTieId" IS NOT NULL THEN
      RAISE EXCEPTION 'CMP-STG-02: partida em stage GROUP_STAGE exige groupId IS NOT NULL e knockoutTieId IS NULL'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSIF stage_type = 'KNOCKOUT' THEN
    IF NEW."groupId" IS NOT NULL OR NEW."knockoutTieId" IS NULL THEN
      RAISE EXCEPTION 'CMP-STG-02: partida em stage KNOCKOUT exige knockoutTieId IS NOT NULL e groupId IS NULL'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW."outcomeKind" = 'wo_double' THEN
      RAISE EXCEPTION 'MAT-WO-01: wo_double é proibido em fases eliminatórias (KNOCKOUT)'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    RAISE EXCEPTION 'CMP-STG-02: tipo de estágio inválido (%) para partida', stage_type
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_matches_stage_integrity"
  BEFORE INSERT OR UPDATE OF "stageId", "groupId", "knockoutTieId", "outcomeKind" ON "matches"
  FOR EACH ROW EXECUTE FUNCTION enforce_matches_stage_integrity();

-- Regra: CMP-FMT-01, CMP-STG-01, CMP-STG-02 — proíbe alterar competition_stages.type quando já há filhos dependentes
CREATE OR REPLACE FUNCTION prevent_stage_type_mutation_with_children()
RETURNS trigger AS $$
BEGIN
  IF NEW."type" IS NOT DISTINCT FROM OLD."type" THEN
    RETURN NEW;
  END IF;

  IF EXISTS (SELECT 1 FROM "stage_groups" WHERE "stageId" = OLD."id")
     OR EXISTS (SELECT 1 FROM "stage_standings" WHERE "stageId" = OLD."id")
     OR EXISTS (SELECT 1 FROM "knockout_rounds" WHERE "stageId" = OLD."id")
     OR EXISTS (SELECT 1 FROM "matches" WHERE "stageId" = OLD."id")
  THEN
    RAISE EXCEPTION 'CMP-STG-01: não é permitido alterar competition_stages.type enquanto houver grupos, classificações, fases eliminatórias ou partidas vinculadas'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_comp_stages_no_type_mutation"
  BEFORE UPDATE OF "type" ON "competition_stages"
  FOR EACH ROW EXECUTE FUNCTION prevent_stage_type_mutation_with_children();

