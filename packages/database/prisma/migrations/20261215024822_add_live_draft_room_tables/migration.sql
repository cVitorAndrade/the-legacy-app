-- CreateTable
CREATE TABLE "draft_sessions" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'initial',
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "allowVacantClubs" BOOLEAN NOT NULL DEFAULT false,
    "configVersion" INTEGER NOT NULL DEFAULT 1,
    "configSnapshotJson" JSONB NOT NULL,
    "snapshotFingerprint" TEXT NOT NULL,
    "clubOrderJson" JSONB NOT NULL,
    "scheduleJson" JSONB NOT NULL,
    "currentSlotIndex" INTEGER NOT NULL DEFAULT 0,
    "turnStartedAt" TIMESTAMPTZ(3),
    "turnEndsAt" TIMESTAMPTZ(3),
    "pausedRemainingMs" INTEGER,
    "rerollCount" INTEGER NOT NULL DEFAULT 0,
    "balancedPreviewJson" JSONB,
    "sequence" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "draft_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "draft_picks" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "slotIndex" INTEGER,
    "overallPickNumber" INTEGER NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "clubId" TEXT NOT NULL,
    "playerId" TEXT,
    "origin" TEXT NOT NULL,
    "winningBid" BIGINT,
    "ruleVersion" INTEGER NOT NULL,
    "validationSummaryJson" JSONB NOT NULL DEFAULT '{}',
    "idempotencyKey" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorName" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "draft_picks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "draft_auction_lots" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "overallPickNumber" INTEGER NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "nominatedByClubId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "openingBid" BIGINT NOT NULL,
    "currentBid" BIGINT NOT NULL,
    "minIncrement" BIGINT NOT NULL,
    "leaderClubId" TEXT NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "antiSnipingCount" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "settledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "draft_auction_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "draft_auction_bids" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "lotId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "bidderName" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "isInitialNomination" BOOLEAN NOT NULL DEFAULT false,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "draft_auction_bids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "draft_shortlists" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "playerIdsJson" JSONB NOT NULL DEFAULT '[]',
    "updatedByUserId" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "draft_shortlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "draft_room_events" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorName" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "configVersion" INTEGER NOT NULL,
    "ruleWarningsCount" INTEGER NOT NULL DEFAULT 0,
    "payloadJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "draft_room_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "draft_sessions_federationId_seasonId_idx" ON "draft_sessions"("federationId", "seasonId");

-- CreateIndex
CREATE INDEX "draft_sessions_federationId_status_idx" ON "draft_sessions"("federationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "draft_sessions_seasonId_kind_key" ON "draft_sessions"("seasonId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "draft_picks_idempotencyKey_key" ON "draft_picks"("idempotencyKey");

-- CreateIndex
CREATE INDEX "draft_picks_federationId_sessionId_overallPickNumber_idx" ON "draft_picks"("federationId", "sessionId", "overallPickNumber");

-- CreateIndex
CREATE INDEX "draft_picks_sessionId_clubId_idx" ON "draft_picks"("sessionId", "clubId");

-- CreateIndex
CREATE INDEX "draft_picks_seasonId_clubId_idx" ON "draft_picks"("seasonId", "clubId");

-- CreateIndex
CREATE INDEX "draft_picks_playerId_idx" ON "draft_picks"("playerId");

-- CreateIndex
CREATE INDEX "draft_picks_actorUserId_idx" ON "draft_picks"("actorUserId");

-- CreateIndex
CREATE INDEX "draft_auction_lots_federationId_sessionId_status_idx" ON "draft_auction_lots"("federationId", "sessionId", "status");

-- CreateIndex
CREATE INDEX "draft_auction_lots_sessionId_slotIndex_idx" ON "draft_auction_lots"("sessionId", "slotIndex");

-- CreateIndex
CREATE INDEX "draft_auction_lots_playerId_idx" ON "draft_auction_lots"("playerId");

-- CreateIndex
CREATE INDEX "draft_auction_lots_nominatedByClubId_idx" ON "draft_auction_lots"("nominatedByClubId");

-- CreateIndex
CREATE INDEX "draft_auction_lots_leaderClubId_idx" ON "draft_auction_lots"("leaderClubId");

-- CreateIndex
CREATE UNIQUE INDEX "draft_auction_bids_idempotencyKey_key" ON "draft_auction_bids"("idempotencyKey");

-- CreateIndex
CREATE INDEX "draft_auction_bids_federationId_lotId_createdAt_idx" ON "draft_auction_bids"("federationId", "lotId", "createdAt");

-- CreateIndex
CREATE INDEX "draft_auction_bids_sessionId_clubId_idx" ON "draft_auction_bids"("sessionId", "clubId");

-- CreateIndex
CREATE INDEX "draft_auction_bids_actorUserId_idx" ON "draft_auction_bids"("actorUserId");

-- CreateIndex
CREATE INDEX "draft_shortlists_federationId_sessionId_idx" ON "draft_shortlists"("federationId", "sessionId");

-- CreateIndex
CREATE INDEX "draft_shortlists_clubId_idx" ON "draft_shortlists"("clubId");

-- CreateIndex
CREATE INDEX "draft_shortlists_updatedByUserId_idx" ON "draft_shortlists"("updatedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "draft_shortlists_sessionId_clubId_key" ON "draft_shortlists"("sessionId", "clubId");

-- CreateIndex
CREATE INDEX "draft_room_events_federationId_sessionId_sequence_idx" ON "draft_room_events"("federationId", "sessionId", "sequence");

-- CreateIndex
CREATE INDEX "draft_room_events_actorUserId_idx" ON "draft_room_events"("actorUserId");

-- CreateIndex
CREATE UNIQUE INDEX "draft_room_events_sessionId_sequence_key" ON "draft_room_events"("sessionId", "sequence");

-- AddForeignKey
ALTER TABLE "draft_sessions" ADD CONSTRAINT "draft_sessions_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_sessions" ADD CONSTRAINT "draft_sessions_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_picks" ADD CONSTRAINT "draft_picks_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_picks" ADD CONSTRAINT "draft_picks_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "draft_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_picks" ADD CONSTRAINT "draft_picks_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_picks" ADD CONSTRAINT "draft_picks_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_picks" ADD CONSTRAINT "draft_picks_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_picks" ADD CONSTRAINT "draft_picks_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_lots" ADD CONSTRAINT "draft_auction_lots_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_lots" ADD CONSTRAINT "draft_auction_lots_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "draft_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_lots" ADD CONSTRAINT "draft_auction_lots_nominatedByClubId_fkey" FOREIGN KEY ("nominatedByClubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_lots" ADD CONSTRAINT "draft_auction_lots_leaderClubId_fkey" FOREIGN KEY ("leaderClubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_lots" ADD CONSTRAINT "draft_auction_lots_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_bids" ADD CONSTRAINT "draft_auction_bids_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_bids" ADD CONSTRAINT "draft_auction_bids_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "draft_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_bids" ADD CONSTRAINT "draft_auction_bids_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "draft_auction_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_bids" ADD CONSTRAINT "draft_auction_bids_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_auction_bids" ADD CONSTRAINT "draft_auction_bids_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_shortlists" ADD CONSTRAINT "draft_shortlists_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_shortlists" ADD CONSTRAINT "draft_shortlists_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "draft_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_shortlists" ADD CONSTRAINT "draft_shortlists_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_shortlists" ADD CONSTRAINT "draft_shortlists_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_room_events" ADD CONSTRAINT "draft_room_events_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_room_events" ADD CONSTRAINT "draft_room_events_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "draft_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_room_events" ADD CONSTRAINT "draft_room_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- Reforço de Invariantes SQL (CHECK constraints e Índices Únicos Parciais)
-- Regras: DRF-CFG-01, DRF-VAL-01, DRF-AUD-01, AUC-CON-01, AUC-BID-05, AUC-RT-01
-- ============================================================================

-- Regra: DRF-CFG-01 — tipos, modos, estados e contadores válidos em draft_sessions
ALTER TABLE "draft_sessions"
  ADD CONSTRAINT "draft_sessions_kind_check"
    CHECK ("kind" IN ('initial', 'expansion')),
  ADD CONSTRAINT "draft_sessions_mode_check"
    CHECK ("mode" IN ('balanced_auto', 'snake', 'position_snake', 'opening_auction')),
  ADD CONSTRAINT "draft_sessions_status_check"
    CHECK ("status" IN ('lobby', 'live', 'paused', 'completed')),
  ADD CONSTRAINT "draft_sessions_counters_check"
    CHECK (
      "configVersion" >= 1
      AND "currentSlotIndex" >= 0
      AND "rerollCount" >= 0
      AND "sequence" >= 0
      AND "version" >= 1
      AND ("pausedRemainingMs" IS NULL OR "pausedRemainingMs" >= 0)
    ),
  ADD CONSTRAINT "draft_sessions_lifecycle_check"
    CHECK (
      ("status" = 'lobby' AND "completedAt" IS NULL)
      OR ("status" IN ('live', 'paused') AND "startedAt" IS NOT NULL AND "completedAt" IS NULL)
      OR ("status" = 'completed' AND "completedAt" IS NOT NULL)
    ),
  ADD CONSTRAINT "draft_sessions_json_shapes_check"
    CHECK (
      jsonb_typeof("configSnapshotJson") = 'object'
      AND jsonb_typeof("clubOrderJson") = 'array'
      AND jsonb_typeof("scheduleJson") = 'array'
    );

-- Regra: DRF-VAL-01 / DRF-AUD-01 — integridade de draft_picks e unicidade por slot/jogador
ALTER TABLE "draft_picks"
  ADD CONSTRAINT "draft_picks_origin_check"
    CHECK ("origin" IN (
      'pre_allocated',
      'manual_pick',
      'auto_pick_shortlist',
      'auto_pick_best',
      'auto_pick_random',
      'auction_win',
      'balanced_draw',
      'skipped'
    )),
  ADD CONSTRAINT "draft_picks_player_consistency_check"
    CHECK (
      ("origin" = 'skipped' AND "playerId" IS NULL)
      OR ("origin" <> 'skipped' AND "playerId" IS NOT NULL)
    ),
  ADD CONSTRAINT "draft_picks_slot_consistency_check"
    CHECK (
      ("origin" = 'pre_allocated' AND "slotIndex" IS NULL AND "overallPickNumber" = 0)
      OR ("origin" <> 'pre_allocated' AND "slotIndex" IS NOT NULL AND "slotIndex" >= 0 AND "overallPickNumber" >= 1)
    ),
  ADD CONSTRAINT "draft_picks_bid_and_version_check"
    CHECK (
      ("winningBid" IS NULL OR "winningBid" >= 0)
      AND "ruleVersion" >= 1
    );

-- Regra: DRF-VAL-01 — no máximo 1 pick por slot agendado e no máximo 1 pick por jogador na mesma sessão
CREATE UNIQUE INDEX "draft_picks_session_slot_unique_idx"
  ON "draft_picks" ("sessionId", "slotIndex")
  WHERE "slotIndex" IS NOT NULL;

CREATE UNIQUE INDEX "draft_picks_session_player_unique_idx"
  ON "draft_picks" ("sessionId", "playerId")
  WHERE "playerId" IS NOT NULL;

-- Regra: AUC-CON-01 / AUC-BID-02 — integridade de lotes do leilão de abertura e no máximo 1 lote aberto por sessão
ALTER TABLE "draft_auction_lots"
  ADD CONSTRAINT "draft_auction_lots_status_check"
    CHECK ("status" IN ('open', 'settled', 'cancelled')),
  ADD CONSTRAINT "draft_auction_lots_amounts_check"
    CHECK (
      "openingBid" > 0
      AND "currentBid" >= "openingBid"
      AND "minIncrement" > 0
      AND "antiSnipingCount" >= 0
      AND "version" >= 1
    ),
  ADD CONSTRAINT "draft_auction_lots_settled_lifecycle_check"
    CHECK (
      ("status" = 'settled' AND "settledAt" IS NOT NULL)
      OR ("status" <> 'settled' AND "settledAt" IS NULL)
    );

CREATE UNIQUE INDEX "draft_auction_lots_one_open_per_session_idx"
  ON "draft_auction_lots" ("sessionId")
  WHERE "status" = 'open';

-- Regra: AUC-BID-02 / AUC-BID-05 — lance positivo inteiro
ALTER TABLE "draft_auction_bids"
  ADD CONSTRAINT "draft_auction_bids_amount_positive_check"
    CHECK ("amount" > 0);

-- Regra: DRF-TMO-01 — shortlist sempre array JSON
ALTER TABLE "draft_shortlists"
  ADD CONSTRAINT "draft_shortlists_player_ids_array_check"
    CHECK (jsonb_typeof("playerIdsJson") = 'array');

-- Regra: AUC-RT-01 / DRF-AUD-01 — trilha de eventos com sequence >= 1 e versão válida
ALTER TABLE "draft_room_events"
  ADD CONSTRAINT "draft_room_events_counters_check"
    CHECK ("sequence" >= 1 AND "configVersion" >= 1 AND "ruleWarningsCount" >= 0);
