-- Migration: 20261214001000_add_onboarding_requests_and_club_draw
-- ADR 0004: Pedidos de entrada, preferências de clube, solicitações de troca/liberação e sorteio persistido.

-- CreateTable
CREATE TABLE "federation_join_requests" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "message" TEXT,
    "status" TEXT NOT NULL,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "federation_join_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_preference_requests" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "preferredClubIds" TEXT[],
    "anyAvailableClub" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "status" TEXT NOT NULL,
    "assignedClubId" TEXT,
    "resolvedByUserId" TEXT,
    "resolvedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "club_preference_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_change_requests" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "currentClubId" TEXT NOT NULL,
    "requestedClubId" TEXT,
    "reason" TEXT,
    "status" TEXT NOT NULL,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "club_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_draw_sessions" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "seed" TEXT NOT NULL,
    "fingerprint" TEXT,
    "respectDivisions" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL,
    "pairsJson" JSONB NOT NULL DEFAULT '[]',
    "executedByUserId" TEXT,
    "executedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "club_draw_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_draw_checkins" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "checkedInAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "club_draw_checkins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "federation_join_requests_federationId_status_idx" ON "federation_join_requests"("federationId", "status");

-- CreateIndex
CREATE INDEX "federation_join_requests_userId_idx" ON "federation_join_requests"("userId");

-- CreateIndex
CREATE INDEX "club_preference_requests_federationId_seasonId_status_idx" ON "club_preference_requests"("federationId", "seasonId", "status");

-- CreateIndex
CREATE INDEX "club_preference_requests_memberId_idx" ON "club_preference_requests"("memberId");

-- CreateIndex
CREATE INDEX "club_change_requests_federationId_seasonId_status_idx" ON "club_change_requests"("federationId", "seasonId", "status");

-- CreateIndex
CREATE INDEX "club_change_requests_memberId_idx" ON "club_change_requests"("memberId");

-- CreateIndex
CREATE INDEX "club_draw_sessions_federationId_seasonId_idx" ON "club_draw_sessions"("federationId", "seasonId");

-- CreateIndex
CREATE INDEX "club_draw_checkins_federationId_sessionId_idx" ON "club_draw_checkins"("federationId", "sessionId");

-- CreateIndex
CREATE INDEX "club_draw_checkins_memberId_idx" ON "club_draw_checkins"("memberId");

-- Regra: FED-MEM-05 — no máximo 1 check-in por membro em cada sessão de sorteio
CREATE UNIQUE INDEX "club_draw_checkins_sessionId_memberId_key" ON "club_draw_checkins"("sessionId", "memberId");

-- Regra: FED-INV-06 — impede resgate duplicado do mesmo convite pelo mesmo usuário
CREATE UNIQUE INDEX "federation_invite_redemptions_inviteId_userId_key" ON "federation_invite_redemptions"("inviteId", "userId");

-- AddForeignKey
ALTER TABLE "federation_join_requests" ADD CONSTRAINT "federation_join_requests_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "federation_join_requests" ADD CONSTRAINT "federation_join_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "federation_join_requests" ADD CONSTRAINT "federation_join_requests_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "club_preference_requests" ADD CONSTRAINT "club_preference_requests_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_preference_requests" ADD CONSTRAINT "club_preference_requests_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_preference_requests" ADD CONSTRAINT "club_preference_requests_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "federation_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_preference_requests" ADD CONSTRAINT "club_preference_requests_assignedClubId_fkey" FOREIGN KEY ("assignedClubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "club_preference_requests" ADD CONSTRAINT "club_preference_requests_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "club_change_requests" ADD CONSTRAINT "club_change_requests_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_change_requests" ADD CONSTRAINT "club_change_requests_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_change_requests" ADD CONSTRAINT "club_change_requests_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "federation_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_change_requests" ADD CONSTRAINT "club_change_requests_currentClubId_fkey" FOREIGN KEY ("currentClubId") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "club_change_requests" ADD CONSTRAINT "club_change_requests_requestedClubId_fkey" FOREIGN KEY ("requestedClubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "club_change_requests" ADD CONSTRAINT "club_change_requests_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "club_draw_sessions" ADD CONSTRAINT "club_draw_sessions_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_draw_sessions" ADD CONSTRAINT "club_draw_sessions_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_draw_sessions" ADD CONSTRAINT "club_draw_sessions_executedByUserId_fkey" FOREIGN KEY ("executedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "club_draw_checkins" ADD CONSTRAINT "club_draw_checkins_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_draw_checkins" ADD CONSTRAINT "club_draw_checkins_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "club_draw_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_draw_checkins" ADD CONSTRAINT "club_draw_checkins_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "federation_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =====================================================================
-- CHECK constraints & índices únicos parciais (ADR 0004)
-- =====================================================================

-- Regra: FED-MEM-12 — pedidos de entrada em federação visibility = 'request'
ALTER TABLE "federation_join_requests"
  ADD CONSTRAINT "federation_join_requests_status_check"
  CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled'));

ALTER TABLE "federation_join_requests"
  ADD CONSTRAINT "federation_join_requests_message_length_check"
  CHECK ("message" IS NULL OR char_length("message") <= 240);

ALTER TABLE "federation_join_requests"
  ADD CONSTRAINT "federation_join_requests_review_lifecycle_check"
  CHECK (
    ("status" IN ('approved', 'rejected') AND "reviewedAt" IS NOT NULL)
    OR ("status" IN ('pending', 'cancelled') AND "reviewedAt" IS NULL AND "reviewedByUserId" IS NULL)
  );

CREATE UNIQUE INDEX "federation_join_requests_one_pending_per_user_idx"
  ON "federation_join_requests"("federationId", "userId")
  WHERE "status" = 'pending';

-- Regra: FED-MEM-04, FED-MEM-12 — pedidos de preferência no modo admin_assign
ALTER TABLE "club_preference_requests"
  ADD CONSTRAINT "club_preference_requests_status_check"
  CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled'));

ALTER TABLE "club_preference_requests"
  ADD CONSTRAINT "club_preference_requests_prefs_limit_check"
  CHECK (coalesce(array_length("preferredClubIds", 1), 0) <= 3);

ALTER TABLE "club_preference_requests"
  ADD CONSTRAINT "club_preference_requests_prefs_presence_check"
  CHECK ("anyAvailableClub" = TRUE OR coalesce(array_length("preferredClubIds", 1), 0) >= 1);

ALTER TABLE "club_preference_requests"
  ADD CONSTRAINT "club_preference_requests_note_length_check"
  CHECK ("note" IS NULL OR char_length("note") <= 240);

ALTER TABLE "club_preference_requests"
  ADD CONSTRAINT "club_preference_requests_resolution_lifecycle_check"
  CHECK (
    ("status" = 'approved' AND "assignedClubId" IS NOT NULL AND "resolvedAt" IS NOT NULL)
    OR ("status" = 'rejected' AND "assignedClubId" IS NULL AND "resolvedAt" IS NOT NULL)
    OR ("status" IN ('pending', 'cancelled') AND "assignedClubId" IS NULL AND "resolvedAt" IS NULL AND "resolvedByUserId" IS NULL)
  );

CREATE UNIQUE INDEX "club_preference_requests_one_pending_per_member_idx"
  ON "club_preference_requests"("seasonId", "memberId")
  WHERE "status" = 'pending';

-- Regra: FED-MEM-10 — solicitações de troca ou liberação de clube
ALTER TABLE "club_change_requests"
  ADD CONSTRAINT "club_change_requests_status_check"
  CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled'));

ALTER TABLE "club_change_requests"
  ADD CONSTRAINT "club_change_requests_different_club_check"
  CHECK ("requestedClubId" IS NULL OR "requestedClubId" <> "currentClubId");

ALTER TABLE "club_change_requests"
  ADD CONSTRAINT "club_change_requests_reason_length_check"
  CHECK ("reason" IS NULL OR char_length("reason") <= 240);

ALTER TABLE "club_change_requests"
  ADD CONSTRAINT "club_change_requests_review_lifecycle_check"
  CHECK (
    ("status" IN ('approved', 'rejected') AND "reviewedAt" IS NOT NULL)
    OR ("status" IN ('pending', 'cancelled') AND "reviewedAt" IS NULL AND "reviewedByUserId" IS NULL)
  );

CREATE UNIQUE INDEX "club_change_requests_one_pending_per_member_idx"
  ON "club_change_requests"("seasonId", "memberId")
  WHERE "status" = 'pending';

-- Regra: FED-MEM-05 — sessões de sorteio de clubes auditáveis
ALTER TABLE "club_draw_sessions"
  ADD CONSTRAINT "club_draw_sessions_status_check"
  CHECK ("status" IN ('lobby', 'locked', 'cancelled'));

ALTER TABLE "club_draw_sessions"
  ADD CONSTRAINT "club_draw_sessions_seed_length_check"
  CHECK (char_length(trim("seed")) BETWEEN 1 AND 40);

ALTER TABLE "club_draw_sessions"
  ADD CONSTRAINT "club_draw_sessions_lifecycle_check"
  CHECK (
    ("status" = 'locked' AND "fingerprint" IS NOT NULL AND "executedAt" IS NOT NULL)
    OR ("status" IN ('lobby', 'cancelled') AND "executedAt" IS NULL AND "executedByUserId" IS NULL)
  );

CREATE UNIQUE INDEX "club_draw_sessions_one_lobby_per_season_idx"
  ON "club_draw_sessions"("federationId", "seasonId")
  WHERE "status" = 'lobby';
