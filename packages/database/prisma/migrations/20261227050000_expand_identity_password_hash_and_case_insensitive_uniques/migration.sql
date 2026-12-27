-- =============================================================================
-- M1 (Expand): credencial local dedicada em identities.passwordHash e unicidade
-- case-insensitive em users(email, username)
-- Regras: IDN-AUT-02, A01-08, A01-09
-- =============================================================================

-- Regra: IDN-AUT-02 (A01-09) — Expand: coluna nullable para armazenar hash Argon2
-- exclusivamente em identidades LOCAL (preservando users.password intacta até M2)
ALTER TABLE "identities"
    ADD COLUMN "passwordHash" TEXT;

-- Regra: IDN-AUT-02 (A01-09) — Backfill idempotente para identidades LOCAL existentes:
-- transfere o hash previamente armazenado em providerId para passwordHash e
-- normaliza providerId = lower(btrim(users.email))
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

-- Regra: A01-08 — Unicidade case-insensitive de email e username no PostgreSQL
CREATE UNIQUE INDEX "users_email_lower_key"
    ON "users"(lower("email"));

CREATE UNIQUE INDEX "users_username_lower_key"
    ON "users"(lower("username"));
