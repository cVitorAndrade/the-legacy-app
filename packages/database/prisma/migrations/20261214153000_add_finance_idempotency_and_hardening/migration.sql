-- Regra: FIN-LED-04 — Registro persistido de idempotência de comandos financeiros compostos (ex.: cobrança de folha em lote)
CREATE TABLE "finance_idempotency_records" (
    "idempotencyKey" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "requestPayloadHash" TEXT NOT NULL,
    "responseJson" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "finance_idempotency_records_pkey" PRIMARY KEY ("idempotencyKey"),
    CONSTRAINT "finance_idempotency_records_key_length_check" CHECK (char_length(btrim("idempotencyKey")) BETWEEN 4 AND 160),
    CONSTRAINT "finance_idempotency_records_operation_check" CHECK (char_length(btrim("operation")) >= 1),
    CONSTRAINT "finance_idempotency_records_hash_length_check" CHECK (char_length(btrim("requestPayloadHash")) = 64)
);

CREATE INDEX "finance_idempotency_records_federationId_createdAt_idx"
    ON "finance_idempotency_records"("federationId", "createdAt");

ALTER TABLE "finance_idempotency_records"
    ADD CONSTRAINT "finance_idempotency_records_federationId_fkey"
    FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Índices complementares de consulta/locks multi-tenant e suporte a FKs RESTRICT
CREATE INDEX "club_financial_accounts_federationId_clubId_idx"
    ON "club_financial_accounts"("federationId", "clubId");

CREATE INDEX "financial_ledger_entries_actorUserId_idx"
    ON "financial_ledger_entries"("actorUserId");

CREATE INDEX "financial_ledger_entries_seasonId_idx"
    ON "financial_ledger_entries"("seasonId");

-- Regra: FIN-LED-01 — Bloqueio adicional em nível de statement (impede inclusive UPDATE/DELETE com 0 linhas afetadas)
CREATE TRIGGER "financial_ledger_entries_no_update_delete_stmt_trg"
    BEFORE UPDATE OR DELETE ON "financial_ledger_entries"
    FOR EACH STATEMENT
    EXECUTE FUNCTION prevent_financial_ledger_mutation();
