-- Migration: 20261214074500_add_finance_ledger_and_accounts
-- ADR 0006: Ledger financeiro append-only imutável com seasonId e projeção transacional reconciliável club_financial_accounts.

-- CreateTable
CREATE TABLE "club_financial_accounts" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "accountingBalance" BIGINT NOT NULL DEFAULT 0,
    "availableBalance" BIGINT NOT NULL DEFAULT 0,
    "escrowReserved" BIGINT NOT NULL DEFAULT 0,
    "lastSequence" INTEGER NOT NULL DEFAULT 0,
    "currentRoundNumber" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "club_financial_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_ledger_entries" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "direction" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "signedAmount" BIGINT NOT NULL,
    "escrowDelta" BIGINT NOT NULL DEFAULT 0,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "causeRef" TEXT NOT NULL,
    "counterpartyLabel" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorRole" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "requestPayloadHash" TEXT NOT NULL,
    "reversedEntryId" TEXT,
    "roundNumber" INTEGER,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "financial_ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "club_financial_accounts_clubId_key" ON "club_financial_accounts"("clubId");
CREATE INDEX "club_financial_accounts_federationId_idx" ON "club_financial_accounts"("federationId");

-- Regra: FIN-LED-04 — idempotência única por chave
CREATE UNIQUE INDEX "financial_ledger_entries_idempotencyKey_key" ON "financial_ledger_entries"("idempotencyKey");

-- Regra: FIN-LED-07 — sequence monotônico por clube
CREATE UNIQUE INDEX "financial_ledger_entries_clubId_sequence_key" ON "financial_ledger_entries"("clubId", "sequence");

CREATE INDEX "financial_ledger_entries_federationId_clubId_sequence_idx" ON "financial_ledger_entries"("federationId", "clubId", "sequence");
CREATE INDEX "financial_ledger_entries_federationId_seasonId_clubId_sequence_idx" ON "financial_ledger_entries"("federationId", "seasonId", "clubId", "sequence");
CREATE INDEX "financial_ledger_entries_federationId_category_idx" ON "financial_ledger_entries"("federationId", "category");

-- Regra: FIN-LED-02 — impede duplo estorno do mesmo lançamento original no nível do banco
CREATE UNIQUE INDEX "financial_ledger_entries_unique_reversal_idx"
  ON "financial_ledger_entries"("reversedEntryId")
  WHERE "reversedEntryId" IS NOT NULL;

-- AddForeignKey (Restrict em todas as FKs contábeis para preservar trilha append-only)
ALTER TABLE "club_financial_accounts" ADD CONSTRAINT "club_financial_accounts_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "club_financial_accounts" ADD CONSTRAINT "club_financial_accounts_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "financial_ledger_entries" ADD CONSTRAINT "financial_ledger_entries_federationId_fkey" FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_ledger_entries" ADD CONSTRAINT "financial_ledger_entries_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_ledger_entries" ADD CONSTRAINT "financial_ledger_entries_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_ledger_entries" ADD CONSTRAINT "financial_ledger_entries_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_ledger_entries" ADD CONSTRAINT "financial_ledger_entries_reversedEntryId_fkey" FOREIGN KEY ("reversedEntryId") REFERENCES "financial_ledger_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- =====================================================================
-- CHECK constraints (FIN-LED-02, FIN-LED-03, FIN-LED-05, FIN-LED-07, FIN-ESC-01)
-- =====================================================================

-- Regra: FIN-LED-05 — identidade contábil da projeção de saldo
ALTER TABLE "club_financial_accounts"
  ADD CONSTRAINT "club_financial_accounts_balance_identity_check"
  CHECK ("accountingBalance" = "availableBalance" + "escrowReserved");

-- Regra: FIN-ESC-01 — reserva de escrow nunca negativa
ALTER TABLE "club_financial_accounts"
  ADD CONSTRAINT "club_financial_accounts_escrow_non_negative_check"
  CHECK ("escrowReserved" >= 0);

-- Regra: FIN-LED-07 — sequence monotônico não negativo
ALTER TABLE "club_financial_accounts"
  ADD CONSTRAINT "club_financial_accounts_last_sequence_check"
  CHECK ("lastSequence" >= 0);

ALTER TABLE "club_financial_accounts"
  ADD CONSTRAINT "club_financial_accounts_round_non_negative_check"
  CHECK ("currentRoundNumber" >= 0);

ALTER TABLE "club_financial_accounts"
  ADD CONSTRAINT "club_financial_accounts_version_check"
  CHECK ("version" >= 1);

-- Regra: FIN-LED-03 — valores inteiros positivos e signedAmount coerente com direction
ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_amount_positive_check"
  CHECK ("amount" > 0);

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_direction_check"
  CHECK ("direction" IN ('credit', 'debit'));

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_signed_amount_check"
  CHECK (
    ("direction" = 'credit' AND "signedAmount" = "amount")
    OR ("direction" = 'debit' AND "signedAmount" = -"amount")
  );

-- Regra: FIN-LED-07 — sequence >= 1
ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_sequence_positive_check"
  CHECK ("sequence" >= 1);

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_category_check"
  CHECK (
    "category" IN (
      'opening_balance',
      'auction_win',
      'transfer_in',
      'transfer_out',
      'salary_payroll',
      'match_bonus',
      'match_penalty',
      'season_prize',
      'cup_prize',
      'fixed_revenue',
      'market_tax',
      'release_refund',
      'escrow_hold',
      'escrow_release',
      'admin_adjustment',
      'fine',
      'reversal',
      'season_rollover_injection',
      'division_movement_adjustment'
    )
  );

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_actor_role_check"
  CHECK ("actorRole" IN ('owner', 'admin', 'commissioner', 'member', 'system'));

-- Regra: FIN-LED-02 — estorno exige reversedEntryId distinto de id; categorias não-estorno não têm reversedEntryId
ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_reversal_link_check"
  CHECK (
    ("category" = 'reversal' AND "reversedEntryId" IS NOT NULL AND "reversedEntryId" <> "id")
    OR ("category" <> 'reversal' AND "reversedEntryId" IS NULL)
  );

-- Regra: FIN-ESC-01 — coerência estrita de escrowDelta por categoria
ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_escrow_delta_check"
  CHECK (
    ("category" = 'escrow_hold' AND "direction" = 'debit' AND "escrowDelta" = "amount")
    OR ("category" = 'escrow_release' AND "direction" = 'credit' AND "escrowDelta" = -"amount")
    OR (
      "category" = 'reversal'
      AND (
        "escrowDelta" = 0
        OR ("direction" = 'credit' AND "escrowDelta" = -"amount")
        OR ("direction" = 'debit' AND "escrowDelta" = "amount")
      )
    )
    OR ("category" NOT IN ('escrow_hold', 'escrow_release', 'reversal') AND "escrowDelta" = 0)
  );

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_description_length_check"
  CHECK (char_length(trim("description")) BETWEEN 1 AND 240);

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_idempotency_length_check"
  CHECK (char_length(trim("idempotencyKey")) BETWEEN 4 AND 160);

ALTER TABLE "financial_ledger_entries"
  ADD CONSTRAINT "financial_ledger_entries_round_non_negative_check"
  CHECK ("roundNumber" IS NULL OR "roundNumber" >= 0);

-- =====================================================================
-- Backfill idempotente de contas e opening_balance para clubes existentes
-- =====================================================================

WITH first_season_clubs AS (
  SELECT DISTINCT ON (sc."clubId")
    sc."federationId",
    sc."seasonId",
    sc."clubId",
    sc."initialBudget",
    sc."createdAt"
  FROM "season_clubs" sc
  INNER JOIN "seasons" s ON s."id" = sc."seasonId"
  ORDER BY sc."clubId", s."number" ASC, sc."createdAt" ASC
)
INSERT INTO "club_financial_accounts" (
  "id",
  "federationId",
  "clubId",
  "accountingBalance",
  "availableBalance",
  "escrowReserved",
  "lastSequence",
  "currentRoundNumber",
  "version",
  "createdAt",
  "updatedAt"
)
SELECT
  'cfa-' || md5(fsc."clubId"),
  fsc."federationId",
  fsc."clubId",
  fsc."initialBudget",
  fsc."initialBudget",
  0,
  CASE WHEN fsc."initialBudget" > 0 THEN 1 ELSE 0 END,
  0,
  1,
  fsc."createdAt",
  fsc."createdAt"
FROM first_season_clubs fsc
ON CONFLICT ("clubId") DO NOTHING;

WITH first_season_clubs AS (
  SELECT DISTINCT ON (sc."clubId")
    sc."federationId",
    sc."seasonId",
    sc."clubId",
    sc."initialBudget",
    sc."createdAt"
  FROM "season_clubs" sc
  INNER JOIN "seasons" s ON s."id" = sc."seasonId"
  ORDER BY sc."clubId", s."number" ASC, sc."createdAt" ASC
)
INSERT INTO "financial_ledger_entries" (
  "id",
  "federationId",
  "clubId",
  "seasonId",
  "sequence",
  "direction",
  "amount",
  "signedAmount",
  "escrowDelta",
  "category",
  "description",
  "causeRef",
  "counterpartyLabel",
  "actorUserId",
  "actorRole",
  "idempotencyKey",
  "requestPayloadHash",
  "reversedEntryId",
  "roundNumber",
  "metadata",
  "createdAt"
)
SELECT
  'ldg-open-' || md5(fsc."federationId" || ':' || fsc."seasonId" || ':' || fsc."clubId"),
  fsc."federationId",
  fsc."clubId",
  fsc."seasonId",
  1,
  'credit',
  fsc."initialBudget",
  fsc."initialBudget",
  0,
  'opening_balance',
  'Orçamento inicial da temporada',
  'season-opening:' || fsc."seasonId" || ':' || fsc."clubId",
  'Fundo Inicial da Federação',
  NULL,
  'system',
  'opening:' || fsc."federationId" || ':' || fsc."seasonId" || ':' || fsc."clubId",
  md5('opening:' || fsc."clubId" || ':' || fsc."initialBudget"::text),
  NULL,
  0,
  jsonb_build_object('backfill', true),
  fsc."createdAt"
FROM first_season_clubs fsc
WHERE fsc."initialBudget" > 0
ON CONFLICT ("idempotencyKey") DO NOTHING;

-- =====================================================================
-- Triggers SQL de Imutabilidade Append-Only (FIN-LED-01)
-- =====================================================================

-- Regra: FIN-LED-01 — proíbe UPDATE, DELETE e TRUNCATE em financial_ledger_entries no PostgreSQL
CREATE OR REPLACE FUNCTION prevent_financial_ledger_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'FIN-LED-01: financial_ledger_entries is append-only; % is prohibited', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "financial_ledger_entries_no_update_delete_trg"
  BEFORE UPDATE OR DELETE ON "financial_ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_ledger_mutation();

CREATE TRIGGER "financial_ledger_entries_no_truncate_trg"
  BEFORE TRUNCATE ON "financial_ledger_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_financial_ledger_mutation();
