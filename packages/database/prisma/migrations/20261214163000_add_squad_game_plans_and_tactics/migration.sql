-- Regra: SQD-TAC-01 — Formações originais do .opt persistidas no snapshot para inicialização tática fiel ao PES 6
ALTER TABLE "option_file_snapshots"
    ADD COLUMN "formationsJson" JSONB;

-- Regra: SQD-ELE-01 / MKT — Status de vitrine do atleta no elenco da temporada
ALTER TABLE "club_players"
    ADD COLUMN "transferListing" TEXT NOT NULL DEFAULT 'none';

ALTER TABLE "club_players"
    ADD CONSTRAINT "club_players_transfer_listing_check"
    CHECK ("transferListing" IN ('none', 'for_sale', 'for_loan'));

-- Regra: SQD-TAC-01 — Planos táticos fiéis aos 364 bytes do PES 6 escopados por (seasonId, clubId)
CREATE TABLE "squad_game_plans" (
    "id" TEXT NOT NULL,
    "federationId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "activePlanId" TEXT NOT NULL DEFAULT 'plan_a',
    "starterPlayerIdsJson" JSONB NOT NULL,
    "setPiecesJson" JSONB NOT NULL,
    "quickStrategiesJson" JSONB NOT NULL,
    "cbOverlapStarterIndex" INTEGER NOT NULL DEFAULT 0,
    "strategyAuto" BOOLEAN NOT NULL DEFAULT false,
    "plansJson" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "squad_game_plans_pkey" PRIMARY KEY ("id"),
    -- Regra: SQD-TAC-01 — 3 planos nativos (plan_a=Normal, plan_b=Strategy A, plan_c=Strategy B)
    CONSTRAINT "squad_game_plans_active_plan_check"
        CHECK ("activePlanId" IN ('plan_a', 'plan_b', 'plan_c')),
    -- Regra: SQD-TAC-01 — CB Overlap referencia 0 (desligado) ou titular de linha 1..10
    CONSTRAINT "squad_game_plans_cb_overlap_range_check"
        CHECK ("cbOverlapStarterIndex" BETWEEN 0 AND 10),
    -- Regra: SQD-TAC-01 — até 11 titulares em array JSONB
    CONSTRAINT "squad_game_plans_starters_array_check"
        CHECK (
            jsonb_typeof("starterPlayerIdsJson") = 'array'
            AND jsonb_array_length("starterPlayerIdsJson") <= 11
        ),
    -- Regra: SQD-TAC-01 — exatamente 4 slots de estratégias rápidas (○, ×, △, □)
    CONSTRAINT "squad_game_plans_quick_strategies_check"
        CHECK (
            jsonb_typeof("quickStrategiesJson") = 'array'
            AND jsonb_array_length("quickStrategiesJson") = 4
        ),
    CONSTRAINT "squad_game_plans_set_pieces_object_check"
        CHECK (jsonb_typeof("setPiecesJson") = 'object'),
    CONSTRAINT "squad_game_plans_plans_object_check"
        CHECK (jsonb_typeof("plansJson") = 'object'),
    CONSTRAINT "squad_game_plans_version_positive_check"
        CHECK ("version" >= 1)
);

CREATE UNIQUE INDEX "squad_game_plans_seasonId_clubId_key"
    ON "squad_game_plans"("seasonId", "clubId");

CREATE INDEX "squad_game_plans_federationId_seasonId_idx"
    ON "squad_game_plans"("federationId", "seasonId");

CREATE INDEX "squad_game_plans_clubId_idx"
    ON "squad_game_plans"("clubId");

ALTER TABLE "squad_game_plans"
    ADD CONSTRAINT "squad_game_plans_federationId_fkey"
    FOREIGN KEY ("federationId") REFERENCES "federations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "squad_game_plans"
    ADD CONSTRAINT "squad_game_plans_seasonId_fkey"
    FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "squad_game_plans"
    ADD CONSTRAINT "squad_game_plans_clubId_fkey"
    FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
