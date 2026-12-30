-- =============================================================================
-- Migração M8 (Bloco 6A): Isolamento Multi-Tenant de Idempotência no Draft
-- (`draft_picks`, `draft_auction_bids`) e `serverNonce` em `draft_sessions`
-- Regras: AUC-BID-05, PLT-TEN-01, DRF-CFG-01
-- Achados: T05-01, A14-05
--
-- Plano de rollback (se necessário antes de haver colisões cross-tenant):
--   1. ALTER TABLE "draft_sessions" DROP CONSTRAINT "draft_sessions_server_nonce_non_empty_check";
--   2. ALTER TABLE "draft_sessions" DROP COLUMN "serverNonce";
--   3. DROP INDEX "draft_auction_bids_federationId_idempotencyKey_key";
--   4. CREATE UNIQUE INDEX "draft_auction_bids_idempotencyKey_key" ON "draft_auction_bids"("idempotencyKey");
--   5. DROP INDEX "draft_picks_federationId_idempotencyKey_key";
--   6. CREATE UNIQUE INDEX "draft_picks_idempotencyKey_key" ON "draft_picks"("idempotencyKey");
-- =============================================================================

-- =============================================================================
-- 1. Idempotência escopada por tenant em draft_picks (AUC-BID-05, PLT-TEN-01, T05-01)
-- =============================================================================

-- Regra: AUC-BID-05, PLT-TEN-01 (T05-01) — elimina colisão/oráculo/DoS cross-tenant em idempotencyKey
DROP INDEX "draft_picks_idempotencyKey_key";

CREATE UNIQUE INDEX "draft_picks_federationId_idempotencyKey_key"
  ON "draft_picks"("federationId", "idempotencyKey");

-- =============================================================================
-- 2. Idempotência escopada por tenant em draft_auction_bids (AUC-BID-05, PLT-TEN-01, T05-01)
-- =============================================================================

-- Regra: AUC-BID-05, PLT-TEN-01 (T05-01) — elimina colisão/oráculo/DoS cross-tenant em idempotencyKey
DROP INDEX "draft_auction_bids_idempotencyKey_key";

CREATE UNIQUE INDEX "draft_auction_bids_federationId_idempotencyKey_key"
  ON "draft_auction_bids"("federationId", "idempotencyKey");

-- =============================================================================
-- 3. Coluna serverNonce em draft_sessions para sorteio/re-sorteio com CSPRNG (DRF-CFG-01, A14-05)
-- =============================================================================

-- Regra: DRF-CFG-01 (A14-05) — entropia criptográfica gerada no servidor (null em sessões sem nonce)
ALTER TABLE "draft_sessions"
  ADD COLUMN "serverNonce" TEXT;

-- Regra: DRF-CFG-01 (A14-05) — impede persistência de serverNonce vazio ou apenas espaços
ALTER TABLE "draft_sessions"
  ADD CONSTRAINT "draft_sessions_server_nonce_non_empty_check"
    CHECK ("serverNonce" IS NULL OR char_length(btrim("serverNonce")) > 0);
