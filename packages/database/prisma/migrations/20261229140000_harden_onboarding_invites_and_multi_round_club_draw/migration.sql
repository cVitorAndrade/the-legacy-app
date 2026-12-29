-- =============================================================================
-- Migração M6 (Bloco 4A): Endurecimento de Onboarding, Convites e Sorteio de
-- Clubes Multi-Rodada com Potes por Divisão e FKs Multi-Tenant
-- Regras: PLT-TEN-01, IDN-DEL-01, FED-MEM-05, FED-MEM-06, FED-MEM-09,
--         FED-MEM-11, FED-INV-01, FED-INV-03, FED-INV-05, FED-INV-06
-- Achados: A12-04, A12-07, A12-12, A13-02, A13-03, A13-04, A13-11
-- =============================================================================

-- =============================================================================
-- 1. Sanitização defensiva idempotente de registros legados antes dos CHECKs
-- =============================================================================

-- 1.1 federation_members
UPDATE "federation_members"
SET "role" = CASE
  WHEN lower(btrim("role")) IN ('owner', 'admin', 'commissioner', 'member') THEN lower(btrim("role"))
  ELSE 'member'
END
WHERE "role" NOT IN ('owner', 'admin', 'commissioner', 'member');

UPDATE "federation_members"
SET "status" = CASE
  WHEN "clubId" IS NOT NULL THEN 'bound'
  WHEN "role" IN ('owner', 'admin', 'commissioner') THEN 'staff'
  ELSE 'unassigned'
END
WHERE "status" NOT IN ('bound', 'staff', 'waitlist', 'unassigned', 'spectator');

UPDATE "federation_members"
SET "status" = 'bound', "waitlistPosition" = NULL
WHERE "clubId" IS NOT NULL AND "status" <> 'bound';

UPDATE "federation_members"
SET
  "status" = CASE
    WHEN "role" IN ('owner', 'admin', 'commissioner') THEN 'staff'
    ELSE 'unassigned'
  END,
  "bindingOrigin" = NULL
WHERE "status" = 'bound' AND "clubId" IS NULL;

UPDATE "federation_members"
SET "status" = 'unassigned'
WHERE "status" = 'staff' AND "role" = 'member';

UPDATE "federation_members"
SET "status" = 'staff'
WHERE "status" = 'spectator' AND "role" <> 'member';

UPDATE "federation_members"
SET "bindingOrigin" = NULL
WHERE "clubId" IS NULL AND "bindingOrigin" IS NOT NULL;

UPDATE "federation_members"
SET "bindingOrigin" = 'admin_assign'
WHERE "clubId" IS NOT NULL
  AND "bindingOrigin" IS NOT NULL
  AND "bindingOrigin" NOT IN ('self_pick', 'admin_assign', 'club_draw', 'club_invite');

UPDATE "federation_members"
SET "waitlistPosition" = NULL
WHERE "status" <> 'waitlist' AND "waitlistPosition" IS NOT NULL;

WITH ranked_waitlist AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "federationId"
      ORDER BY "waitlistPosition" ASC NULLS LAST, "joinedAt" ASC, "id" ASC
    ) AS rn
  FROM "federation_members"
  WHERE "status" = 'waitlist'
)
UPDATE "federation_members" AS m
SET "waitlistPosition" = rw.rn
FROM ranked_waitlist AS rw
WHERE m."id" = rw."id"
  AND (m."waitlistPosition" IS NULL OR m."waitlistPosition" <> rw.rn);

-- 1.2 federation_invites
UPDATE "federation_invites"
SET "kind" = 'general'
WHERE "kind" NOT IN ('general', 'club_locked', 'staff');

UPDATE "federation_invites"
SET "targetRole" = CASE
  WHEN "kind" = 'staff' AND "targetRole" IN ('commissioner', 'admin') THEN "targetRole"
  WHEN "kind" = 'staff' THEN 'commissioner'
  ELSE 'member'
END
WHERE NOT (
  ("kind" = 'staff' AND "targetRole" IN ('commissioner', 'admin'))
  OR ("kind" IN ('general', 'club_locked') AND "targetRole" = 'member')
);

UPDATE "federation_invites"
SET "targetClubId" = NULL
WHERE "kind" <> 'club_locked' AND "targetClubId" IS NOT NULL;

UPDATE "federation_invites"
SET "maxUses" = CASE
  WHEN "usedCount" > 500 THEN NULL
  ELSE 500
END
WHERE "maxUses" IS NOT NULL AND "maxUses" > 500;

UPDATE "federation_invites"
SET "version" = 1
WHERE "version" < 1;

UPDATE "federation_invites"
SET "label" = CASE
  WHEN char_length(btrim("label")) < 3 THEN 'Convite'
  ELSE left(btrim("label"), 60)
END
WHERE char_length(btrim("label")) NOT BETWEEN 3 AND 60;

-- 1.3 federation_invite_redemptions
UPDATE "federation_invite_redemptions"
SET "assignedRole" = CASE
  WHEN lower(btrim("assignedRole")) IN ('owner', 'admin', 'commissioner', 'member') THEN lower(btrim("assignedRole"))
  ELSE 'member'
END
WHERE "assignedRole" NOT IN ('owner', 'admin', 'commissioner', 'member');

-- 1.4 club_draw_sessions (sanitização de linhas legadas incompatíveis com o lifecycle endurecido)
UPDATE "club_draw_sessions"
SET
  "status" = 'cancelled',
  "fingerprint" = NULL,
  "executedAt" = NULL,
  "executedByUserId" = NULL,
  "pairsJson" = '[]'::jsonb
WHERE "status" = 'locked'
  AND (
    "executedByUserId" IS NULL
    OR "executedAt" IS NULL
    OR "fingerprint" IS NULL
    OR char_length(btrim("fingerprint")) < 12
    OR jsonb_typeof("pairsJson") <> 'array'
    OR jsonb_array_length("pairsJson") < 1
  );

UPDATE "club_draw_sessions"
SET
  "fingerprint" = NULL,
  "executedAt" = NULL,
  "executedByUserId" = NULL,
  "pairsJson" = '[]'::jsonb
WHERE "status" IN ('lobby', 'cancelled')
  AND (
    "fingerprint" IS NOT NULL
    OR "executedAt" IS NOT NULL
    OR "executedByUserId" IS NOT NULL
    OR jsonb_typeof("pairsJson") <> 'array'
    OR jsonb_array_length("pairsJson") <> 0
  );

-- =============================================================================
-- 2. Alterações Estruturais, Backfill, Índices Únicos & FKs Multi-Tenant
-- =============================================================================

-- Regra: FED-MEM-03, FED-MEM-06 (A12-04) — controle otimista de versão em federation_members
ALTER TABLE "federation_members"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

-- Regra: PLT-TEN-01 (A13-11) — chaves únicas (federationId, id) para FKs multi-tenant compostas
CREATE UNIQUE INDEX "federation_members_federationId_id_key"
  ON "federation_members"("federationId", "id");

CREATE UNIQUE INDEX "seasons_federationId_id_key"
  ON "seasons"("federationId", "id");

CREATE UNIQUE INDEX "competitions_federationId_id_key"
  ON "competitions"("federationId", "id");

-- Regra: FED-MEM-05 (A13-02, A13-03, A13-04, A13-11) — club_draw multi-rodada, drawMode, serverNonce e excedentes
ALTER TABLE "club_draw_sessions"
  ADD COLUMN "roundNumber" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "drawMode" TEXT NOT NULL DEFAULT 'top_down_divisions',
  ADD COLUMN "serverNonce" TEXT,
  ADD COLUMN "unassignedClubIdsJson" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN "unassignedMemberIdsJson" JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Backfill de drawMode e roundNumber em sessões existentes
UPDATE "club_draw_sessions"
SET "drawMode" = CASE
  WHEN "respectDivisions" = TRUE THEN 'top_down_divisions'
  ELSE 'random_all'
END;

WITH ranked_rounds AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "seasonId"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS rn
  FROM "club_draw_sessions"
)
UPDATE "club_draw_sessions" AS s
SET "roundNumber" = r.rn
FROM ranked_rounds AS r
WHERE s."id" = r."id" AND s."roundNumber" <> r.rn;

CREATE UNIQUE INDEX "club_draw_sessions_federationId_id_key"
  ON "club_draw_sessions"("federationId", "id");

CREATE UNIQUE INDEX "club_draw_sessions_seasonId_roundNumber_key"
  ON "club_draw_sessions"("seasonId", "roundNumber");

-- Regra: PLT-TEN-01, IDN-DEL-01 (A13-11) — FK multi-tenant para season e RESTRICT para executedByUserId
ALTER TABLE "club_draw_sessions"
  DROP CONSTRAINT "club_draw_sessions_seasonId_fkey",
  DROP CONSTRAINT "club_draw_sessions_executedByUserId_fkey";

ALTER TABLE "club_draw_sessions"
  ADD CONSTRAINT "club_draw_sessions_federationId_seasonId_fkey"
    FOREIGN KEY ("federationId", "seasonId") REFERENCES "seasons"("federationId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "club_draw_sessions_executedByUserId_fkey"
    FOREIGN KEY ("executedByUserId") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Regra: FED-MEM-05, PLT-TEN-01 (A13-03, A13-11) — potDivisionId e FKs multi-tenant compostas em club_draw_checkins
ALTER TABLE "club_draw_checkins"
  ADD COLUMN "potDivisionId" TEXT;

CREATE INDEX "club_draw_checkins_potDivisionId_idx"
  ON "club_draw_checkins"("potDivisionId");

ALTER TABLE "club_draw_checkins"
  DROP CONSTRAINT "club_draw_checkins_sessionId_fkey",
  DROP CONSTRAINT "club_draw_checkins_memberId_fkey";

ALTER TABLE "club_draw_checkins"
  ADD CONSTRAINT "club_draw_checkins_federationId_sessionId_fkey"
    FOREIGN KEY ("federationId", "sessionId") REFERENCES "club_draw_sessions"("federationId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "club_draw_checkins_federationId_memberId_fkey"
    FOREIGN KEY ("federationId", "memberId") REFERENCES "federation_members"("federationId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "club_draw_checkins_federationId_potDivisionId_fkey"
    FOREIGN KEY ("federationId", "potDivisionId") REFERENCES "competitions"("federationId", "id")
    ON DELETE SET NULL ("potDivisionId") ON UPDATE CASCADE;

-- =============================================================================
-- 3. CHECK Constraints & Índice Único Parcial — federation_members
-- =============================================================================

-- Regra: PLT-TEN-01, FED-MEM-06, FED-MEM-09, FED-MEM-11 (A12-04, A12-07, A12-12)
ALTER TABLE "federation_members"
  ADD CONSTRAINT "federation_members_role_check"
    CHECK ("role" IN ('owner', 'admin', 'commissioner', 'member')),
  ADD CONSTRAINT "federation_members_status_check"
    CHECK ("status" IN ('bound', 'staff', 'waitlist', 'unassigned', 'spectator')),
  ADD CONSTRAINT "federation_members_binding_origin_check"
    CHECK ("bindingOrigin" IS NULL OR "bindingOrigin" IN ('self_pick', 'admin_assign', 'club_draw', 'club_invite')),
  ADD CONSTRAINT "federation_members_bound_club_consistency_check"
    CHECK (
      ("status" = 'bound' AND "clubId" IS NOT NULL)
      OR ("status" <> 'bound' AND "clubId" IS NULL AND "bindingOrigin" IS NULL)
    ),
  ADD CONSTRAINT "federation_members_staff_role_check"
    CHECK ("status" <> 'staff' OR "role" IN ('owner', 'admin', 'commissioner')),
  ADD CONSTRAINT "federation_members_spectator_role_check"
    CHECK ("status" <> 'spectator' OR "role" = 'member'),
  ADD CONSTRAINT "federation_members_waitlist_consistency_check"
    CHECK (
      ("status" = 'waitlist' AND "waitlistPosition" IS NOT NULL AND "waitlistPosition" >= 1)
      OR ("status" <> 'waitlist' AND "waitlistPosition" IS NULL)
    ),
  ADD CONSTRAINT "federation_members_version_positive_check"
    CHECK ("version" >= 1);

-- Regra: FED-MEM-06 (A12-12) — posições únicas na fila de espera FIFO por federação
CREATE UNIQUE INDEX "federation_members_waitlist_position_key"
  ON "federation_members"("federationId", "waitlistPosition")
  WHERE "status" = 'waitlist' AND "waitlistPosition" IS NOT NULL;

-- =============================================================================
-- 4. CHECK Constraints — federation_invites & federation_invite_redemptions
-- =============================================================================

-- Regra: FED-INV-01, FED-INV-03, FED-INV-05, FED-INV-06 (A12-12)
ALTER TABLE "federation_invites"
  ADD CONSTRAINT "federation_invites_kind_check"
    CHECK ("kind" IN ('general', 'club_locked', 'staff')),
  ADD CONSTRAINT "federation_invites_target_role_check"
    CHECK ("targetRole" IN ('member', 'commissioner', 'admin')),
  ADD CONSTRAINT "federation_invites_kind_role_consistency_check"
    CHECK (
      ("kind" = 'staff' AND "targetRole" IN ('commissioner', 'admin'))
      OR ("kind" IN ('general', 'club_locked') AND "targetRole" = 'member')
    ),
  ADD CONSTRAINT "federation_invites_non_club_locked_no_club_check"
    CHECK ("kind" = 'club_locked' OR "targetClubId" IS NULL),
  ADD CONSTRAINT "federation_invites_max_uses_cap_check"
    CHECK ("maxUses" IS NULL OR ("maxUses" BETWEEN 1 AND 500)),
  ADD CONSTRAINT "federation_invites_version_positive_check"
    CHECK ("version" >= 1),
  ADD CONSTRAINT "federation_invites_label_length_check"
    CHECK (char_length(btrim("label")) BETWEEN 3 AND 60),
  ADD CONSTRAINT "federation_invites_code_length_check"
    CHECK (char_length(btrim("code")) >= 6);

-- Regra: FED-INV-06 (A12-12)
ALTER TABLE "federation_invite_redemptions"
  ADD CONSTRAINT "federation_invite_redemptions_assigned_role_check"
    CHECK ("assignedRole" IN ('owner', 'admin', 'commissioner', 'member'));

-- =============================================================================
-- 5. CHECK Constraints Endurecidos — club_draw_sessions
-- =============================================================================

-- Regra: FED-MEM-05 (A13-02, A13-03, A13-04, A13-11)
ALTER TABLE "club_draw_sessions"
  DROP CONSTRAINT "club_draw_sessions_seed_length_check",
  DROP CONSTRAINT "club_draw_sessions_lifecycle_check";

ALTER TABLE "club_draw_sessions"
  ADD CONSTRAINT "club_draw_sessions_seed_length_check"
    CHECK (char_length(btrim("seed")) BETWEEN 1 AND 64),
  ADD CONSTRAINT "club_draw_sessions_round_number_positive_check"
    CHECK ("roundNumber" >= 1),
  ADD CONSTRAINT "club_draw_sessions_draw_mode_check"
    CHECK ("drawMode" IN ('random_all', 'top_down_divisions', 'division_pots')),
  ADD CONSTRAINT "club_draw_sessions_draw_mode_respect_divisions_check"
    CHECK (
      ("drawMode" = 'random_all' AND "respectDivisions" = FALSE)
      OR ("drawMode" IN ('top_down_divisions', 'division_pots') AND "respectDivisions" = TRUE)
    ),
  ADD CONSTRAINT "club_draw_sessions_server_nonce_length_check"
    CHECK ("serverNonce" IS NULL OR char_length(btrim("serverNonce")) BETWEEN 16 AND 128),
  ADD CONSTRAINT "club_draw_sessions_lifecycle_check"
    CHECK (
      jsonb_typeof("pairsJson") = 'array'
      AND jsonb_typeof("unassignedClubIdsJson") = 'array'
      AND jsonb_typeof("unassignedMemberIdsJson") = 'array'
      AND (
        (
          "status" = 'locked'
          AND "fingerprint" IS NOT NULL
          AND char_length(btrim("fingerprint")) >= 12
          AND "executedAt" IS NOT NULL
          AND "executedByUserId" IS NOT NULL
          AND jsonb_array_length("pairsJson") >= 1
        )
        OR (
          "status" IN ('lobby', 'cancelled')
          AND "fingerprint" IS NULL
          AND "serverNonce" IS NULL
          AND "executedAt" IS NULL
          AND "executedByUserId" IS NULL
          AND jsonb_array_length("pairsJson") = 0
          AND jsonb_array_length("unassignedClubIdsJson") = 0
          AND jsonb_array_length("unassignedMemberIdsJson") = 0
        )
      )
    );
