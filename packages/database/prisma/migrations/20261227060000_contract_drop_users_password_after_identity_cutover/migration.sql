-- =============================================================================
-- M2 (Contract): remove users.password após cutover completo para identities.passwordHash
-- Regras: IDN-AUT-02, A01-09
-- =============================================================================

-- Regra: IDN-AUT-02 (A01-09) — Backfill defensivo idempotente para qualquer identidade LOCAL
-- criada antes do cutover sem passwordHash preenchido
UPDATE "identities" AS i
SET
    "passwordHash" = CASE
        WHEN lower(btrim(i."providerId")) = lower(btrim(u."email")) THEN u."password"
        ELSE i."providerId"
    END,
    "providerId" = lower(btrim(u."email"))
FROM "users" AS u
WHERE i."userId" = u."id"
  AND i."provider" = 'LOCAL'
  AND i."passwordHash" IS NULL;

-- Regra: IDN-AUT-02 (A01-09) — Contract: remove a cópia legada da credencial local em users
ALTER TABLE "users" DROP COLUMN "password";
