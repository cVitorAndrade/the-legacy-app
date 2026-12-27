-- =============================================================================
-- M3 (Hardening): imutabilidade append-only em audit_logs, CHECK constraints
-- das tabelas base (Fases 0–1), índices de relay/auditoria/sessão e remoção
-- dos 3 índices redundantes
-- Regras: PLT-AUD-01, IDN-DEL-01, IDN-SES-01, IDN-AUT-02, OPT-VAL-01, AUC-RT-01
-- Achados: A01-11, A01-12, A01-14, A01-18, A01-19
-- =============================================================================

-- 1. Sanitização defensiva idempotente antes de ativar CHECK constraints
UPDATE "users"
SET "deletedAt" = COALESCE("updatedAt", "createdAt", now())
WHERE "status" = 'DELETED' AND "deletedAt" IS NULL;

UPDATE "users"
SET "deletedAt" = NULL
WHERE "status" <> 'DELETED' AND "deletedAt" IS NOT NULL;

UPDATE "identities"
SET "passwordHash" = NULL
WHERE ("provider" <> 'LOCAL' AND "passwordHash" IS NOT NULL)
   OR ("passwordHash" IS NOT NULL AND char_length(btrim("passwordHash")) = 0);

UPDATE "refresh_tokens_sessions"
SET "revokedAt" = "createdAt"
WHERE "revokedAt" IS NOT NULL AND "revokedAt" < "createdAt";

UPDATE "outbox_events"
SET "processedAt" = COALESCE("availableAt", "createdAt", now())
WHERE "status" = 'PROCESSED' AND "processedAt" IS NULL;

UPDATE "outbox_events"
SET "processedAt" = NULL
WHERE "status" <> 'PROCESSED' AND "processedAt" IS NOT NULL;

-- 2. Triggers SQL de imutabilidade append-only em audit_logs
-- Regra: PLT-AUD-01 (A01-12) — proíbe UPDATE, DELETE e TRUNCATE em audit_logs no PostgreSQL
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'PLT-AUD-01: audit_logs is append-only; % is prohibited', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_no_update_delete_trg"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TRIGGER "audit_logs_no_update_delete_stmt_trg"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TRIGGER "audit_logs_no_truncate_trg"
  BEFORE TRUNCATE ON "audit_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_log_mutation();

-- 3. CHECK constraints das tabelas de fundação (Fases 0–1)

-- Regra: IDN-DEL-01 (A01-12) — Domínio fechado de role/status, campos não vazios e ciclo de vida soft-delete em users
ALTER TABLE "users"
    ADD CONSTRAINT "users_name_non_empty_check"
        CHECK (char_length(btrim("name")) >= 1),
    ADD CONSTRAINT "users_email_non_empty_check"
        CHECK (char_length(btrim("email")) >= 1),
    ADD CONSTRAINT "users_username_non_empty_check"
        CHECK (char_length(btrim("username")) >= 1),
    ADD CONSTRAINT "users_role_check"
        CHECK ("role" IN ('USER', 'ADMIN')),
    ADD CONSTRAINT "users_status_check"
        CHECK ("status" IN ('ACTIVE', 'SUSPENDED', 'DELETED')),
    ADD CONSTRAINT "users_deleted_lifecycle_check"
        CHECK (("status" = 'DELETED') = ("deletedAt" IS NOT NULL));

-- Regra: IDN-AUT-02 (A01-09, A01-12) — Provedores válidos, providerId não vazio e passwordHash restrito a LOCAL
ALTER TABLE "identities"
    ADD CONSTRAINT "identities_provider_check"
        CHECK ("provider" IN ('LOCAL', 'GOOGLE', 'DISCORD')),
    ADD CONSTRAINT "identities_provider_id_non_empty_check"
        CHECK (char_length(btrim("providerId")) >= 1),
    ADD CONSTRAINT "identities_password_hash_consistency_check"
        CHECK (
            ("provider" = 'LOCAL' OR "passwordHash" IS NULL)
            AND ("passwordHash" IS NULL OR char_length(btrim("passwordHash")) >= 1)
        );

-- Regra: IDN-SES-01 (A01-12) — Integridade temporal e chaves não vazias em refresh_tokens_sessions
ALTER TABLE "refresh_tokens_sessions"
    ADD CONSTRAINT "refresh_tokens_sessions_token_hash_non_empty_check"
        CHECK (char_length(btrim("tokenHash")) >= 1),
    ADD CONSTRAINT "refresh_tokens_sessions_family_id_non_empty_check"
        CHECK (char_length(btrim("familyId")) >= 1),
    ADD CONSTRAINT "refresh_tokens_sessions_expires_after_created_check"
        CHECK ("expiresAt" > "createdAt"),
    ADD CONSTRAINT "refresh_tokens_sessions_revoked_after_created_check"
        CHECK ("revokedAt" IS NULL OR "revokedAt" >= "createdAt");

-- Regra: PLT-AUD-01 (A01-12) — Campos identificadores obrigatórios não vazios em audit_logs
ALTER TABLE "audit_logs"
    ADD CONSTRAINT "audit_logs_action_non_empty_check"
        CHECK (char_length(btrim("action")) >= 1),
    ADD CONSTRAINT "audit_logs_entity_type_non_empty_check"
        CHECK (char_length(btrim("entityType")) >= 1),
    ADD CONSTRAINT "audit_logs_entity_id_non_empty_check"
        CHECK (char_length(btrim("entityId")) >= 1);

-- Regra: AUC-RT-01 (A01-11, A01-12) — Status, tentativas e ciclo de vida em outbox_events
ALTER TABLE "outbox_events"
    ADD CONSTRAINT "outbox_events_aggregate_type_non_empty_check"
        CHECK (char_length(btrim("aggregateType")) >= 1),
    ADD CONSTRAINT "outbox_events_aggregate_id_non_empty_check"
        CHECK (char_length(btrim("aggregateId")) >= 1),
    ADD CONSTRAINT "outbox_events_event_type_non_empty_check"
        CHECK (char_length(btrim("eventType")) >= 1),
    ADD CONSTRAINT "outbox_events_status_check"
        CHECK ("status" IN ('PENDING', 'PROCESSED', 'FAILED')),
    ADD CONSTRAINT "outbox_events_attempts_non_negative_check"
        CHECK ("attempts" >= 0),
    ADD CONSTRAINT "outbox_events_processed_lifecycle_check"
        CHECK (("status" = 'PROCESSED') = ("processedAt" IS NOT NULL));

-- Regra: OPT-VAL-01 (A01-12) — Plataforma suportada, SHA-256 canônico e contagens não negativas em option_file_snapshots
ALTER TABLE "option_file_snapshots"
    ADD CONSTRAINT "option_file_snapshots_sha256_format_check"
        CHECK ("sha256" ~ '^[a-f0-9]{64}$'),
    ADD CONSTRAINT "option_file_snapshots_name_non_empty_check"
        CHECK (char_length(btrim("name")) >= 1),
    ADD CONSTRAINT "option_file_snapshots_file_name_non_empty_check"
        CHECK (char_length(btrim("fileName")) >= 1),
    ADD CONSTRAINT "option_file_snapshots_platform_check"
        CHECK ("platform" IN ('pc_raw', 'ps2_psu', 'ps2_xps', 'ps2_max')),
    ADD CONSTRAINT "option_file_snapshots_counts_non_negative_check"
        CHECK ("clubsCount" >= 0 AND "playersCount" >= 0);

-- 4. Índices de performance/operação e remoção dos 3 índices redundantes

-- Regra: AUC-RT-01 (A01-11) — Índice parcial para claimPendingForRelay (FOR UPDATE SKIP LOCKED)
CREATE INDEX "outbox_events_pending_relay_idx"
    ON "outbox_events"("eventType", "availableAt", "createdAt", "id")
    WHERE "status" = 'PENDING';

-- Regra: IDN-SES-01 (A01-14) — Índice em expiresAt para limpeza periódica de sessões expiradas
CREATE INDEX "refresh_tokens_sessions_expiresAt_idx"
    ON "refresh_tokens_sessions"("expiresAt");

-- Regra: PLT-AUD-01 (A01-18) — Índice determinístico (createdAt DESC, id DESC) para listagem/cursor de auditoria
DROP INDEX IF EXISTS "audit_logs_federationId_createdAt_idx";
CREATE INDEX "audit_logs_federationId_createdAt_id_desc_idx"
    ON "audit_logs"("federationId", "createdAt" DESC, "id" DESC);

-- Regra: A01-19 — Drop dos 3 índices redundantes já cobertos por índices únicos/compostos existentes
DROP INDEX IF EXISTS "refresh_tokens_sessions_tokenHash_idx";
DROP INDEX IF EXISTS "federation_members_federationId_clubId_idx";
DROP INDEX IF EXISTS "club_financial_accounts_federationId_idx";
