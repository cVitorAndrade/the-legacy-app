-- =============================================================================
-- M4b (Bloco 2B): Tabela de concessão de acesso cross-user para snapshots OPT
-- Regras: PLT-TEN-01, PLT-TEN-02, OPT-VAL-01
-- Achados: A03-01, A03-02 (cacheHit por sha256 sem lockout anti-IDOR)
-- =============================================================================

-- 1. Remove índice redundante coberto pelo índice único parcial option_file_snapshots_single_default_key
-- Regra: OPT-VAL-01 (A03-02)
DROP INDEX IF EXISTS "option_file_snapshots_isDefaultTemplate_idx";

-- 2. Cria tabela de concessão explícita por usuário que provou posse do binário (.opt)
-- Regra: PLT-TEN-01, PLT-TEN-02 (A03-01)
CREATE TABLE "option_file_snapshot_accesses" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "grantedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "option_file_snapshot_accesses_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "option_file_snapshot_accesses_snapshotId_userId_key"
    ON "option_file_snapshot_accesses"("snapshotId", "userId");

CREATE INDEX "option_file_snapshot_accesses_userId_idx"
    ON "option_file_snapshot_accesses"("userId");

ALTER TABLE "option_file_snapshot_accesses"
    ADD CONSTRAINT "option_file_snapshot_accesses_snapshotId_fkey"
    FOREIGN KEY ("snapshotId") REFERENCES "option_file_snapshots"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "option_file_snapshot_accesses"
    ADD CONSTRAINT "option_file_snapshot_accesses_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Backfill idempotente dos uploaders já existentes
INSERT INTO "option_file_snapshot_accesses" ("id", "snapshotId", "userId", "grantedAt")
SELECT
    gen_random_uuid()::TEXT,
    s."id",
    s."uploadedByUserId",
    s."createdAt"
FROM "option_file_snapshots" AS s
WHERE s."uploadedByUserId" IS NOT NULL
ON CONFLICT ("snapshotId", "userId") DO NOTHING;
