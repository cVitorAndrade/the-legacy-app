-- =============================================================================
-- Endurecimento de constraints da Fundação Multi-Temporada (ADRs 0003–0006)
-- Migração aditiva posterior à 20261213171000_consolidate_multi_season_foundation
-- =============================================================================

-- 1. Sanitização defensiva antes dos novos CHECKs
UPDATE "club_players"
SET "isOnLoan" = FALSE
WHERE "isOnLoan" = TRUE AND "loanFromClubId" IS NULL;

UPDATE "club_players"
SET "isOnLoan" = FALSE, "loanFromClubId" = NULL
WHERE "loanFromClubId" IS NOT NULL AND "loanFromClubId" = "clubId";

-- 2. Regra: SQD-ELE-03 — FK loanFromClub com ON DELETE RESTRICT para não colidir com CHECK de empréstimo
ALTER TABLE "club_players"
    DROP CONSTRAINT IF EXISTS "club_players_loanFromClubId_fkey";

ALTER TABLE "club_players"
    ADD CONSTRAINT "club_players_loanFromClubId_fkey"
    FOREIGN KEY ("loanFromClubId") REFERENCES "clubs"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. Regra: SQD-ELE-03 — Clube não pode emprestar jogador para si mesmo
ALTER TABLE "club_players"
    ADD CONSTRAINT "club_players_loan_not_self_check"
    CHECK ("loanFromClubId" IS NULL OR "loanFromClubId" <> "clubId");

-- 4. Regra: FED-INV-05 — Limite de usos do convite (usedCount <= maxUses)
ALTER TABLE "federation_invites"
    DROP CONSTRAINT IF EXISTS "federation_invites_uses_valid_check";

ALTER TABLE "federation_invites"
    ADD CONSTRAINT "federation_invites_uses_valid_check"
    CHECK (
        ("maxUses" IS NULL OR "maxUses" >= 1)
        AND "usedCount" >= 0
        AND ("maxUses" IS NULL OR "usedCount" <= "maxUses")
    );

-- 5. Regra: FED-INV-01 — Convite club_locked exige targetClubId e maxUses = 1
ALTER TABLE "federation_invites"
    ADD CONSTRAINT "federation_invites_club_locked_check"
    CHECK ("kind" <> 'club_locked' OR ("targetClubId" IS NOT NULL AND "maxUses" = 1));

-- 6. Regra: FED-INV-06 — revokedByUserId só pode existir quando revokedAt estiver preenchido
ALTER TABLE "federation_invites"
    ADD CONSTRAINT "federation_invites_revoked_actor_check"
    CHECK ("revokedAt" IS NOT NULL OR "revokedByUserId" IS NULL);

-- 7. Regra: FED-INV-01 — Refinar índice único parcial de club_locked ativo exigindo targetClubId IS NOT NULL
DROP INDEX IF EXISTS "federation_invites_active_club_locked_key";

CREATE UNIQUE INDEX "federation_invites_active_club_locked_key"
    ON "federation_invites"("federationId", "targetClubId")
    WHERE "kind" = 'club_locked'
      AND "targetClubId" IS NOT NULL
      AND "revokedAt" IS NULL
      AND "usedCount" < 1;

-- 8. Regra: FED-MEM-11 — Ciclo de vida coerente de ClubManagerTenure no banco
ALTER TABLE "club_manager_tenures"
    ADD CONSTRAINT "club_manager_tenures_lifecycle_check"
    CHECK (
        ("endedAt" IS NULL AND "endedSeasonId" IS NULL AND "endReason" IS NULL)
        OR ("endedAt" IS NOT NULL AND "endedAt" >= "startedAt")
    );

-- 9. Regra: CMP-SER-01 — Competição não pode apontar acesso/rebaixamento para si mesma
ALTER TABLE "competitions"
    ADD CONSTRAINT "competitions_no_self_destination_check"
    CHECK (
        ("promotionDestinationId" IS NULL OR "promotionDestinationId" <> "id")
        AND ("relegationDestinationId" IS NULL OR "relegationDestinationId" <> "id")
    );

-- 10. Regra: TRN-EVO-03 — growthType no intervalo de byte do PES 6 (0..255)
ALTER TABLE "players"
    ADD CONSTRAINT "players_growth_type_range_check"
    CHECK ("growthType" IS NULL OR ("growthType" >= 0 AND "growthType" <= 255));
