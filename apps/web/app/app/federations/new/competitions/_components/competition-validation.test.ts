import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCompetitionReferences,
  buildCupRelationFlow,
  computeCupQualificationSummary,
  computeStandingsSlots,
  evaluateCupMissingOrigins,
  getCompetitionErrorCount,
  getCompetitionImpactedByRemoval,
  getCompetitionTabErrorCounts,
  getCupCriticalIssues,
  validateCompetitions,
} from "./competition-validation";
import {
  estimateCompetitionDuration,
  estimateCupTotalCycles,
  estimateLeagueTotalCycles,
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "./schedule-utils";
import {
  INITIAL_TIEBREAKERS,
  createDefaultCup,
  createDefaultLeague,
  createInitialCompetitionsForClubs,
  getActiveTiebreakerIds,
  normalizeTiebreakers,
  type CupConfig,
  type LeagueConfig,
} from "./types";

function makeClubs(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => `club-${idx + 1}`);
}

describe("competition-validation (A05, A06, A07, T04-08)", () => {
  describe("Inicialização adaptativa & CMP-DIV-01 (A05-02, A05-03, A05-09, A05-13)", () => {
    it("CMP-DIV-01 / A06 #5: estrutura inicial nasce 100% válida em 1 clique para 2, 3, 16, 24, 100 e 140 clubes", () => {
      const cases = [
        { total: 2, expectedDivisions: 1, expectedCounts: [2] },
        { total: 3, expectedDivisions: 1, expectedCounts: [3] },
        { total: 16, expectedDivisions: 1, expectedCounts: [16] },
        { total: 24, expectedDivisions: 2, expectedCounts: [12, 12] },
        { total: 100, expectedDivisions: 5, expectedCounts: [20, 20, 20, 20, 20] },
        { total: 101, expectedDivisions: 5, expectedCounts: [21, 20, 20, 20, 20] },
        { total: 140, expectedDivisions: 5, expectedCounts: [28, 28, 28, 28, 28] },
      ];

      for (const tc of cases) {
        const clubs = makeClubs(tc.total);
        const { leagues, cups } = createInitialCompetitionsForClubs(clubs);

        assert.equal(leagues.length, tc.expectedDivisions);
        assert.deepEqual(
          leagues.map((l) => l.clubsCount),
          tc.expectedCounts,
        );
        assert.deepEqual(
          leagues.flatMap((l) => l.clubIds),
          clubs,
        );
        assert.equal(cups.length, 1);
        assert.equal(cups[0]?.totalSlots, tc.total);
        assert.equal(cups[0]?.qualificationRules[0]?.sourceType, "all_federation");

        const result = validateCompetitions(leagues, cups, {
          step1ClubIds: clubs,
          timezone: "America/Sao_Paulo",
        });
        assert.equal(
          result.isValid,
          true,
          `Esperado válido para N=${tc.total}, erros: ${result.items
            .filter((i) => i.severity === "error")
            .map((i) => `${i.id}:${i.title}`)
            .join(", ")}`,
        );
        assert.equal(result.clubsMatchStep1, true);
      }
    });

    it("CMP-DIV-01 (A05-02/03): bloqueia imediatamente quando clubes das ligas divergem do Passo 01 ou há clube duplicado/órfão", () => {
      const clubs = makeClubs(16);
      const { leagues, cups } = createInitialCompetitionsForClubs(clubs);

      const mismatchResult = validateCompetitions(leagues, cups, {
        step1ClubIds: makeClubs(12),
      });
      assert.equal(mismatchResult.isValid, false);
      assert.equal(mismatchResult.clubsMatchStep1, false);
      assert.ok(
        mismatchResult.items.some((i) => i.id === "step1-clubs-mismatch"),
      );

      // Clube duplicado entre duas divisões
      const divA = createDefaultLeague(1, {
        id: "l1",
        clubIds: ["club-1", "club-2"],
        relegationSlots: 0,
      });
      const divB = createDefaultLeague(2, {
        id: "l2",
        clubIds: ["club-2", "club-3"],
        promotionSlots: 0,
      });
      const dupClubResult = validateCompetitions([divA, divB], [], {
        step1ClubIds: ["club-1", "club-2", "club-3", "club-4"],
      });
      assert.equal(dupClubResult.isValid, false);
      assert.ok(
        dupClubResult.items.some((i) => i.id === "step1-clubs-mismatch"),
      );
    });

    it("CMP-DIV-01 (A05-09): bloqueia nomes duplicados (case-insensitive), siglas duplicadas, cor não-hex e divisionLevel descontínuo", () => {
      const l1 = createDefaultLeague(1, {
        id: "l1",
        name: "Série A",
        acronym: "sae",
        clubIds: makeClubs(4),
      });
      l1.color = "red; background:url(x)";

      const l2 = createDefaultLeague(3, {
        id: "l2",
        name: "série a",
        acronym: "SAE",
        clubIds: makeClubs(4).map((c) => `b-${c}`),
      });

      const result = validateCompetitions([l1, l2], []);
      assert.equal(result.isValid, false);
      assert.ok(result.items.some((i) => i.id === "invalid-division-levels"));
      assert.ok(result.items.some((i) => i.id === "league-color-l1"));
      assert.ok(
        result.items.some((i) => i.id.startsWith("duplicate-competition-name-")),
      );
      assert.ok(
        result.items.some((i) =>
          i.id.startsWith("duplicate-competition-acronym-"),
        ),
      );
    });
  });

  describe("Zonas, Zero Playoffs & points_knockout — CMP-ZON-01 / CMP-FMT-01 (A05-01/06/07)", () => {
    it("CMP-FMT-01 (A05-06): points_knockout exige clubsCount >= 4, permite qualifiers <= clubsCount (potência de 2) e destaca Top N sem rotular 1º como campeão", () => {
      const smallLeague = createDefaultLeague(1, {
        id: "l-small",
        clubIds: makeClubs(3),
      });
      smallLeague.leagueFormat = "points_knockout";
      smallLeague.knockoutQualifiers = 2;

      const smallValidation = validateCompetitions([smallLeague], []);
      assert.equal(smallValidation.isValid, false);
      assert.ok(
        smallValidation.items.some((i) => i.id === "league-ko-min-clubs-l-small"),
      );

      // 4 clubes com todos os 4 no Mata-Mata Final (permitido pela decisão A05 #2)
      const fourClubLeague = createDefaultLeague(1, {
        id: "l-four",
        clubIds: makeClubs(4),
      });
      fourClubLeague.leagueFormat = "points_knockout";
      fourClubLeague.knockoutQualifiers = 4;

      const fourValidation = validateCompetitions([fourClubLeague], []);
      assert.equal(fourValidation.isValid, true);

      const { slots, legend } = computeStandingsSlots(fourClubLeague, [], 1);
      assert.equal(slots[0]?.kind, "knockout_qualifiers");
      assert.match(slots[0]?.zoneName ?? "", /Mata-Mata Final/i);
      assert.ok(legend.some((l) => l.kind === "knockout_qualifiers" && l.range === "1º ao 4º"));

      // Qualifiers > clubsCount bloqueado
      const badQualLeague = { ...fourClubLeague, knockoutQualifiers: 8 };
      const badQualValidation = validateCompetitions([badQualLeague], []);
      assert.equal(badQualValidation.isValid, false);
      assert.ok(
        badQualValidation.items.some((i) => i.id === "league-ko-qualifiers-l-four"),
      );
    });

    it("CMP-ZON-01 (A05-07): bloqueia acesso na 1ª divisão, rebaixamento na base, auto-referência, inversão hierárquica e falso positivo Pirâmide Equilibrada", () => {
      const l1 = createDefaultLeague(1, {
        id: "l1",
        clubIds: makeClubs(8),
      });
      l1.promotionSlots = 2;
      l1.promotionDestinationId = "l1";
      l1.relegationSlots = 2;
      l1.relegationDestinationId = "l1"; // auto-referência

      const l2 = createDefaultLeague(2, {
        id: "l2",
        name: "Série B",
        acronym: "SRB",
        clubIds: makeClubs(8).map((c) => `b-${c}`),
      });
      l2.promotionSlots = 2;
      l2.promotionDestinationId = "none"; // sem destino
      l2.relegationSlots = 2; // base com rebaixamento
      l2.relegationDestinationId = "l1"; // inversão hierárquica

      const result = validateCompetitions([l1, l2], []);
      assert.equal(result.isValid, false);
      assert.ok(result.items.some((i) => i.id === "league-top-promotion-l1"));
      assert.ok(result.items.some((i) => i.id === "league-relegation-dest-l1"));
      assert.ok(result.items.some((i) => i.id === "league-promotion-dest-l2"));
      assert.ok(result.items.some((i) => i.id === "league-bottom-relegation-l2"));
      assert.ok(
        !result.items.some((i) => i.id === "pyramid-balanced"),
        "Não deve marcar Pirâmide Equilibrada quando destinos não apontam reciprocamente",
      );
      assert.ok(
        result.items.some((i) => i.id === "pyramid-mismatch-l1-l2"),
      );
    });

    it("CMP-ZON-01 (A05-07): bloqueia zone-overflow quando promotionSlots + relegationSlots >= clubsCount", () => {
      const l1 = createDefaultLeague(1, {
        id: "l1",
        clubIds: makeClubs(4),
        relegationSlots: 2,
        relegationDestinationId: "l2",
      });
      const l2 = createDefaultLeague(2, {
        id: "l2",
        name: "Série B",
        acronym: "SRB",
        clubIds: makeClubs(4).map((c) => `b-${c}`),
        promotionSlots: 2,
        promotionDestinationId: "l1",
        relegationSlots: 2,
        relegationDestinationId: "l3",
      });
      const l3 = createDefaultLeague(3, {
        id: "l3",
        name: "Série C",
        acronym: "SRC",
        clubIds: makeClubs(4).map((c) => `c-${c}`),
        promotionSlots: 2,
        promotionDestinationId: "l2",
      });
      // Força 2 sobem + 2 caem em 4 times = 4 >= 4 (overflow)
      l2.promotionSlots = 2;
      l2.relegationSlots = 2;

      const result = validateCompetitions([l1, l2, l3], []);
      assert.equal(result.isValid, false);
      assert.ok(result.items.some((i) => i.id === "zone-overflow-l2"));
    });
  });

  describe("Pontuação & Desempates — CMP-PTS-01 (A05-08, A06-09, T04-08)", () => {
    it("CMP-PTS-01: bloqueia pontuação fora de 0..10 ou violando V > E >= D em ligas e copas com fase classificatória", () => {
      const league = createDefaultLeague(1, {
        id: "l1",
        clubIds: makeClubs(8),
      });
      league.pointsWin = 1;
      league.pointsDraw = 3;
      league.pointsLoss = 5;

      const cup = createDefaultCup({
        id: "c1",
        name: "Copa Grupos",
        acronym: "CPG",
        totalSlots: 8,
        cupFormat: "groups_knockout",
        qualificationRules: [
          {
            id: "q1",
            sourceType: "all_federation",
            sourceCompetitionId: "all",
            positionFrom: 1,
            slotsCount: 8,
            entryStage: "initial",
          },
        ],
      });
      cup.pointsWin = 0;
      cup.pointsDraw = 0;
      cup.pointsLoss = 0;

      const result = validateCompetitions([league], [cup]);
      assert.equal(result.isValid, false);
      assert.ok(result.items.some((i) => i.id === "league-points-scoring-l1"));
      assert.ok(result.items.some((i) => i.id === "cup-points-scoring-c1"));
    });

    it("CMP-PTS-01 (T04-08): migra goals_pro -> goals_for, permite desativar cartões mantendo >= 1 esportivo e trava draw na última posição", () => {
      const migrated = normalizeTiebreakers([
        { id: "draw", enabled: true },
        { id: "goals_pro", enabled: true },
        { id: "wins", enabled: true },
        { id: "yellow_cards", enabled: false },
        { id: "red_cards", enabled: false },
      ]);

      assert.equal(migrated[migrated.length - 1]?.id, "draw");
      assert.equal(migrated[migrated.length - 1]?.enabled, true);
      assert.equal(migrated[0]?.id, "goals_for");
      assert.equal(migrated[1]?.id, "wins");

      const activeIds = getActiveTiebreakerIds(migrated);
      assert.deepEqual(activeIds, ["goals_for", "wins", "draw"]);

      // Desativar todos os esportivos deve acusar erro bloqueante
      const league = createDefaultLeague(1, {
        id: "l1",
        clubIds: makeClubs(8),
      });
      league.tiebreakers = INITIAL_TIEBREAKERS.map((item) => ({
        ...item,
        enabled: item.id === "draw",
      }));

      const result = validateCompetitions([league], []);
      assert.equal(result.isValid, false);
      assert.ok(result.items.some((i) => i.id === "league-tiebreakers-l1"));
    });
  });

  describe("Copas 2..140, knockout_bye, DAG & Contingência T1 — CMP-FMT-01 / CMP-QLF-01 / CMP-QLF-02 (A06)", () => {
    it("CMP-QLF-01 (A06-04/06/08): bloqueia remainingSlots > 0, all_federation combinada, knockout_bye em knockout direto e totalSlots > N", () => {
      const league = createDefaultLeague(1, {
        id: "l1",
        clubIds: makeClubs(8),
      });

      const cupIncomplete = createDefaultCup({
        id: "c-open",
        name: "Copa Aberta",
        acronym: "CPA",
        totalSlots: 8,
        cupFormat: "knockout",
        qualificationRules: [
          {
            id: "q1",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "knockout_bye",
          },
        ],
      });
      cupIncomplete.startTrigger = "after_competition";
      cupIncomplete.startReferenceCompetitionIds = ["l1"];

      const cupAllPlusExtra = createDefaultCup({
        id: "c-mix",
        name: "Copa Mista",
        acronym: "CPM",
        totalSlots: 10, // > 8 clubes da federação!
        cupFormat: "knockout",
        qualificationRules: [
          {
            id: "q2",
            sourceType: "all_federation",
            sourceCompetitionId: "all",
            positionFrom: 1,
            slotsCount: 8,
            entryStage: "initial",
          },
          {
            id: "q3",
            sourceType: "manual_invite",
            sourceCompetitionId: "manual",
            positionFrom: 1,
            slotsCount: 2,
            entryStage: "initial",
          },
        ],
      });

      const result = validateCompetitions([league], [cupIncomplete, cupAllPlusExtra]);
      assert.equal(result.isValid, false);
      assert.ok(result.items.some((i) => i.id === "cup-missing-slots-c-open"));
      assert.ok(result.items.some((i) => i.id === "cup-bye-direct-ko-c-open"));
      assert.ok(result.items.some((i) => i.id === "cup-slots-capacity-c-mix"));
      assert.ok(result.items.some((i) => i.id === "cup-all-fed-exclusive-c-mix"));
    });

    it("CMP-FMT-01 (A06-04/05): valida initialStageSlots + byeStageSlots e regras 'todos avançam' em groups_knockout e league_knockout", () => {
      const clubs = makeClubs(16);
      const league = createDefaultLeague(1, { id: "l1", clubIds: clubs });

      // 12 na fase de grupos (4 grupos de 3) + 4 byes = 16; todos avançam (3/3) com random -> bloqueia random!
      const cupGroups: CupConfig = createDefaultCup({
        id: "c-grp",
        name: "Copa Grupos",
        acronym: "CPG",
        totalSlots: 16,
        cupFormat: "groups_knockout",
        startTrigger: "after_competition",
        startReferenceCompetitionIds: ["l1"],
        qualificationRules: [
          {
            id: "q-bye",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "knockout_bye",
          },
          {
            id: "q-init",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 5,
            slotsCount: 12,
            entryStage: "initial",
          },
        ],
      });
      cupGroups.groupsCount = 4;
      cupGroups.advancePerGroup = 3;
      cupGroups.seedingMode = "random";

      const summary = computeCupQualificationSummary(cupGroups, [league], [cupGroups]);
      assert.equal(summary.initialStageSlots, 12);
      assert.equal(summary.byeStageSlots, 4);

      const badRes = validateCompetitions([league], [cupGroups]);
      assert.equal(badRes.isValid, false);
      assert.ok(
        badRes.items.some((i) => i.id === "cup-groups-all-advance-seeding-c-grp"),
      );

      // Com seeded_ranking fica válido (12 + 4 = 16 no mata-mata -> potência de 2, sem warning)
      cupGroups.seedingMode = "seeded_ranking";
      const okRes = validateCompetitions([league], [cupGroups]);
      assert.equal(okRes.isValid, true);
      assert.ok(!okRes.items.some((i) => i.id === "cup-ko-bracket-c-grp"));

      // Se apenas 2 por grupo avançam: 8 + 4 byes = 12 no mata-mata (não potência de 2 -> warning)
      cupGroups.advancePerGroup = 2;
      const warnRes = validateCompetitions([league], [cupGroups]);
      assert.equal(warnRes.isValid, true);
      assert.ok(warnRes.items.some((i) => i.id === "cup-ko-bracket-c-grp"));

      // Todos os 16 como knockout_bye -> 0 na fase de grupos -> bloqueado!
      cupGroups.qualificationRules = [
        {
          id: "q-all-bye",
          sourceType: "all_federation",
          sourceCompetitionId: "all",
          positionFrom: 1,
          slotsCount: 16,
          entryStage: "knockout_bye",
        },
      ];
      const emptyInitRes = validateCompetitions([league], [cupGroups]);
      assert.equal(emptyInitRes.isValid, false);
      assert.ok(
        emptyInitRes.items.some((i) => i.id === "cup-groups-initial-slots-c-grp"),
      );
    });

    it("CMP-QLF-02 (A06-02): bloqueia ciclos DAG entre copas e ciclos mistos qualificationRules + startTrigger", () => {
      const league = createDefaultLeague(1, {
        id: "l1",
        name: "Série A",
        clubIds: makeClubs(8),
      });

      const cupA = createDefaultCup({
        id: "cA",
        name: "Copa A",
        acronym: "CPA",
        totalSlots: 2,
        qualificationRules: [
          {
            id: "qa1",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
          {
            id: "qa2",
            sourceType: "cup_champion",
            sourceCompetitionId: "cB",
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
        ],
      });

      const cupB = createDefaultCup({
        id: "cB",
        name: "Copa B",
        acronym: "CPB",
        totalSlots: 2,
        qualificationRules: [
          {
            id: "qb1",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
          {
            id: "qb2",
            sourceType: "cup_champion",
            sourceCompetitionId: "cA",
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
        ],
      });

      const cycleRes = validateCompetitions([league], [cupA, cupB]);
      assert.equal(cycleRes.isValid, false);
      assert.ok(
        cycleRes.items.some((i) => i.id === "competitions-dependency-cycle"),
      );

      // Ciclo misto: Liga aguarda fim da Copa X, e Copa X usa posições finais da Liga
      const leagueWaitingCup: LeagueConfig = {
        ...league,
        startTrigger: "after_competition",
        startReferenceCompetitionIds: ["cX"],
      };
      const cupFromLeague = createDefaultCup({
        id: "cX",
        name: "Copa X",
        acronym: "CPX",
        totalSlots: 4,
        qualificationRules: [
          {
            id: "qx1",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "initial",
          },
        ],
      });
      const mixedCycle = validateCompetitions(
        [leagueWaitingCup],
        [cupFromLeague],
      );
      assert.equal(mixedCycle.isValid, false);
      assert.ok(
        mixedCycle.items.some((i) => i.id === "competitions-dependency-cycle"),
      );
    });

    it("CMP-QLF-02 (A06-01): Supercopa T1 aguardando Liga + Copa tem zero pendência; copa no meio da liga aciona contingência e propaga SKIP", () => {
      const league = createDefaultLeague(1, {
        id: "l1",
        name: "Série A",
        clubIds: makeClubs(8),
      });

      const copaNacional = createDefaultCup({
        id: "c-nac",
        name: "Copa Nacional",
        acronym: "CPN",
        totalSlots: 8,
        qualificationRules: [
          {
            id: "qn1",
            sourceType: "all_federation",
            sourceCompetitionId: "all",
            positionFrom: 1,
            slotsCount: 8,
            entryStage: "initial",
          },
        ],
      });

      const supercopa = createDefaultCup({
        id: "c-sup",
        name: "Supercopa",
        acronym: "SUP",
        category: "supercup",
        totalSlots: 2,
        startTrigger: "after_competition",
        startReferenceCompetitionIds: ["l1", "c-nac"],
        qualificationRules: [
          {
            id: "qs1",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
          {
            id: "qs2",
            sourceType: "cup_champion",
            sourceCompetitionId: "c-nac",
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
        ],
      });

      // Com after_competition: [l1, c-nac], ambas já encerraram antes da Supercopa!
      const evalSupercopaReady = evaluateCupMissingOrigins(
        supercopa,
        [league],
        [copaNacional, supercopa],
      );
      assert.equal(evalSupercopaReady.hasPendingOrigins, false);

      // Se Copa Nacional for trocada para league_positions + after_round + SKIP, propaga SKIP para Supercopa
      const copaSkipped: CupConfig = {
        ...copaNacional,
        startTrigger: "after_round",
        startReferenceCompetitionId: "l1",
        startAfterRound: 2,
        missingOriginContingency: "SKIP",
        qualificationRules: [
          {
            id: "qn-pos",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 8,
            entryStage: "initial",
          },
        ],
      };

      const evalCopaSkipped = evaluateCupMissingOrigins(
        copaSkipped,
        [league],
        [copaSkipped, supercopa],
      );
      assert.equal(evalCopaSkipped.hasPendingOrigins, true);
      assert.equal(evalCopaSkipped.effectiveSkippedInSeason1, true);

      const evalSupercopaInherited = evaluateCupMissingOrigins(
        supercopa,
        [league],
        [copaSkipped, supercopa],
      );
      assert.equal(evalSupercopaInherited.hasPendingOrigins, true);
      assert.deepEqual(evalSupercopaInherited.inheritedSkipFromCupIds, [
        "c-nac",
      ]);

      // Build relation flow respeita remoção de knockout_bye em knockout direto
      const flow = buildCupRelationFlow(supercopa, [league], [copaNacional, supercopa]);
      assert.equal(flow.stageNodes.length, 1);
      assert.equal(flow.edges.length, 2);
    });
  });

  describe("Calendário, UTC & Timezone — CMP-CAL-02 / PLT-TIM-01 (A07)", () => {
    it("PLT-TIM-01 (A07-03): converte datetime-local <-> ISO UTC Z preservando instante no timezone da federação", () => {
      const utcSp = localDateTimeInputToUtcIso(
        "2026-12-30T20:00",
        "America/Sao_Paulo",
      );
      assert.equal(utcSp, "2026-12-30T23:00:00.000Z");
      assert.equal(
        utcIsoToLocalDateTimeInput(utcSp, "America/Sao_Paulo"),
        "2026-12-30T20:00",
      );
      assert.equal(
        utcIsoToLocalDateTimeInput(utcSp, "America/Manaus"),
        "2026-12-30T19:00",
      );
      assert.equal(
        utcIsoToLocalDateTimeInput(utcSp, "UTC"),
        "2026-12-30T23:00",
      );

      // Data de calendário inexistente (30/02) é rejeitada
      assert.equal(
        localDateTimeInputToUtcIso("2026-02-30T10:00", "America/Sao_Paulo"),
        "",
      );
    });

    it("CMP-CAL-02 (A07-01/04/06/07): valida startDateTime não-passado, after_round restrito a 1..totalRounds-1 sem knockout direto, fixed/recurrent e autoOpenNextRound", () => {
      const fixedNow = new Date("2026-12-28T12:00:00.000Z");
      const league = createDefaultLeague(1, {
        id: "l1",
        name: "Série A",
        clubIds: makeClubs(4),
      });
      league.format = "single"; // 4 clubes turno único = 3 rodadas (after_round max = 2)
      league.startTrigger = "date";
      league.startDateTime = "2026-12-28T10:00:00.000Z"; // passado!
      league.roundDateModel = "manual";
      league.autoOpenNextRound = true; // proibido em manual!

      const cupKo = createDefaultCup({
        id: "c-ko",
        name: "Copa Direta",
        acronym: "CPD",
        totalSlots: 4,
        cupFormat: "knockout",
        qualificationRules: [
          {
            id: "q1",
            sourceType: "all_federation",
            sourceCompetitionId: "all",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "initial",
          },
        ],
      });
      cupKo.startTrigger = "after_round";
      cupKo.startReferenceCompetitionId = "l1";
      cupKo.startAfterRound = 3; // === totalRounds -> proibido (max é 2)!

      const cup2 = createDefaultCup({
        id: "c-2",
        name: "Copa 2",
        acronym: "CP2",
        totalSlots: 4,
        cupFormat: "knockout",
        qualificationRules: [
          {
            id: "q2",
            sourceType: "all_federation",
            sourceCompetitionId: "all",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "initial",
          },
        ],
      });
      cup2.startTrigger = "after_round";
      cup2.startReferenceCompetitionId = "c-ko"; // knockout direto não tem fase por rodadas!
      cup2.startAfterRound = 1;

      const res = validateCompetitions([league], [cupKo, cup2], {
        timezone: "Invalid/Zone",
        now: fixedNow,
      });

      assert.equal(res.isValid, false);
      assert.ok(res.items.some((i) => i.id === "invalid-timezone"));
      assert.ok(res.items.some((i) => i.id === "schedule-date-past-l1"));
      assert.ok(res.items.some((i) => i.id === "schedule-auto-open-l1"));
      assert.ok(
        res.items.some((i) => i.id === "schedule-after-round-range-c-ko"),
      );
      assert.ok(
        res.items.some((i) => i.id === "schedule-after-round-unsupported-c-2"),
      );

      // Mesmo dia futuro é aceito!
      league.startDateTime = "2026-12-28T18:00:00.000Z";
      league.autoOpenNextRound = false;
      cupKo.startAfterRound = 2;
      cup2.startTrigger = "manual";

      const validRes = validateCompetitions([league], [cupKo, cup2], {
        timezone: "America/Sao_Paulo",
        now: fixedNow,
      });
      assert.equal(validRes.isValid, true);

      // Estimativa de duração e data prevista de término
      const cycles = estimateLeagueTotalCycles(league);
      assert.equal(cycles, 3);
      const fixedLeague: LeagueConfig = {
        ...league,
        roundDateModel: "fixed",
        roundDurationDays: 5,
      };
      const duration = estimateCompetitionDuration(fixedLeague, cycles, "rodada");
      assert.equal(duration.estimatedDays, 15);
      assert.equal(duration.estimatedEndUtcIso, "2027-01-12T18:00:00.000Z");

      const cupCycles = estimateCupTotalCycles(cupKo, 4, 0);
      assert.equal(cupCycles, 3); // Semis (2 jogos) + Final (1 jogo) = 3 ciclos
    });

    it("A06-13 / A07-10: getCompetitionImpactedByRemoval e getCompetitionTabErrorCounts mapeiam impactos e abas com erro", () => {
      const { leagues, cups } = createInitialCompetitionsForClubs(makeClubs(24));
      const serieA = leagues[0]!;
      const serieB = leagues[1]!;

      const extraCup = createDefaultCup({
        id: "c-extra",
        name: "Copa Extra",
        acronym: "CPE",
        totalSlots: 4,
        startTrigger: "after_competition",
        startReferenceCompetitionIds: [serieB.id],
        qualificationRules: [
          {
            id: "qe1",
            sourceType: "league_positions",
            sourceCompetitionId: serieB.id,
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "initial",
          },
        ],
      });

      const impacted = getCompetitionImpactedByRemoval(serieB.id, leagues, [
        ...cups,
        extraCup,
      ]);
      assert.ok(impacted.some((msg) => msg.includes(serieA.name)));
      assert.ok(
        impacted.some(
          (msg) =>
            msg.includes("Copa Extra") &&
            msg.includes("regra de classificação") &&
            msg.includes("gatilho de calendário"),
        ),
      );

      // Força erro na aba schedule e verifica contagem
      const brokenLeague: LeagueConfig = {
        ...serieA,
        startTrigger: "date",
        startDateTime: "",
      };
      const validation = validateCompetitions([brokenLeague, serieB], cups);
      const tabCounts = getCompetitionTabErrorCounts(validation, serieA.id);
      assert.equal(tabCounts.schedule, 1);
      assert.equal(tabCounts.general, 0);

      // Referências calculam roundsCount null para knockout direto e número para liga
      const refs = buildCompetitionReferences(leagues, cups);
      assert.equal(refs.find((r) => r.id === serieA.id)?.roundsCount, 22);
      assert.equal(refs.find((r) => r.id === cups[0]!.id)?.roundsCount, null);

      // getCupCriticalIssues devolve erro quando há erro de calendário
      const brokenCup: CupConfig = {
        ...cups[0]!,
        startTrigger: "date",
        startDateTime: "",
      };
      const cupIssues = getCupCriticalIssues(
        brokenCup,
        leagues,
        [brokenCup],
        undefined,
        { allReferences: refs, totalFederationClubs: 24 },
      );
      assert.ok(
        cupIssues.some((i) => i.id === `schedule-date-missing-${brokenCup.id}`),
      );
    });

    it("CMP-DIV-01 / CMP-ZON-01 / CMP-FMT-01 / CMP-QLF-01 / CMP-CAL-02: bordas de paridade com backend (limites 5/10/20, todos avançam, after_round em 2 fases e data estrita)", () => {
      const fixedNow = new Date("2027-01-10T12:00:00.000Z");

      // 1. Sem step1ClubIds: valida clubIds vazio/duplicado e total > 140
      const leagueEmptyIds: LeagueConfig = {
        ...createDefaultLeague(1, { id: "l-empty", name: "Série A", clubIds: [] }),
        clubsCount: 4,
      };
      const emptyIdsRes = validateCompetitions([leagueEmptyIds], []);
      assert.equal(emptyIdsRes.isValid, false);
      assert.ok(emptyIdsRes.items.some((i) => i.id === "league-club-ids-invalid"));

      // 2. Excesso de MAX_DIVISIONS (6 divisões) e MAX_CUPS (11 copas)
      const sixLeagues = Array.from({ length: 6 }, (_, i) =>
        createDefaultLeague(i + 1, {
          id: `ld-${i + 1}`,
          name: `Divisão ${i + 1}`,
          acronym: `D0${i + 1}`,
          clubIds: [`c-${i * 2 + 1}`, `c-${i * 2 + 2}`],
        }),
      );
      const elevenCups = Array.from({ length: 11 }, (_, i) =>
        createDefaultCup({
          id: `cp-${i + 1}`,
          name: `Copa ${i + 1}`,
          acronym: `C${String(i + 1).padStart(2, "0")}`,
          totalSlots: 2,
          qualificationRules: [
            {
              id: `qr-${i + 1}`,
              sourceType: "manual_invite",
              sourceCompetitionId: "manual",
              positionFrom: 1,
              slotsCount: 2,
              entryStage: "initial",
            },
          ],
        }),
      );
      const limitsRes = validateCompetitions(sixLeagues, elevenCups);
      assert.ok(limitsRes.items.some((i) => i.id === "max-divisions-exceeded"));
      assert.ok(limitsRes.items.some((i) => i.id === "max-cups-exceeded"));

      // 3. Destino preenchido com 0 vagas em divisão intermediária (CMP-ZON-01)
      const d1 = createDefaultLeague(1, {
        id: "d1",
        name: "Série A",
        acronym: "SRA",
        clubIds: makeClubs(4),
        relegationSlots: 1,
        relegationDestinationId: "d2",
      });
      const d2: LeagueConfig = {
        ...createDefaultLeague(2, {
          id: "d2",
          name: "Série B",
          acronym: "SRB",
          clubIds: ["club-5", "club-6", "club-7", "club-8"],
        }),
        promotionSlots: 0,
        promotionDestinationId: "d1",
        relegationSlots: 0,
        relegationDestinationId: "d3",
      };
      const d3 = createDefaultLeague(3, {
        id: "d3",
        name: "Série C",
        acronym: "SRC",
        clubIds: ["club-9", "club-10", "club-11", "club-12"],
        promotionSlots: 1,
        promotionDestinationId: "d2",
      });
      const staleDestRes = validateCompetitions([d1, d2, d3], []);
      assert.ok(
        staleDestRes.items.some(
          (i) => i.id === "league-promotion-dest-without-slots-d2",
        ),
      );
      assert.ok(
        staleDestRes.items.some(
          (i) => i.id === "league-relegation-dest-without-slots-d2",
        ),
      );

      // 4. Copas: > 20 regras (MAX_QUALIFICATION_RULES_PER_CUP), cup_champion inválido,
      // groups_knockout todos avançam com 2 por grupo (< 3), league_knockout todos avançam com random/fixed_bracket
      const baseLeague = createDefaultLeague(1, {
        id: "l-base",
        name: "Liga Base",
        acronym: "LGB",
        clubIds: makeClubs(24),
      });
      const cupTooManyRules = createDefaultCup({
        id: "c-21",
        name: "Copa 21 Regras",
        acronym: "C21",
        totalSlots: 21,
        qualificationRules: Array.from({ length: 21 }, (_, idx) => ({
          id: `r-${idx + 1}`,
          sourceType: "manual_invite" as const,
          sourceCompetitionId: "manual",
          positionFrom: 1,
          slotsCount: 1,
          entryStage: "initial" as const,
        })),
      });
      const cupBadChamp = createDefaultCup({
        id: "c-bad-champ",
        name: "Copa Champ Inválida",
        acronym: "CCH",
        totalSlots: 3,
        qualificationRules: [
          {
            id: "rc1",
            sourceType: "cup_champion",
            sourceCompetitionId: "c-21",
            positionFrom: 2,
            slotsCount: 3,
            entryStage: "initial",
          },
        ],
      });
      const cupGroupsAllAdv2: CupConfig = {
        ...createDefaultCup({
          id: "c-grp-2",
          name: "Copa Grupos 2",
          acronym: "CG2",
          totalSlots: 4,
          cupFormat: "groups_knockout",
          qualificationRules: [
            {
              id: "rg1",
              sourceType: "league_positions",
              sourceCompetitionId: "l-base",
              positionFrom: 1,
              slotsCount: 4,
              entryStage: "initial",
            },
          ],
        }),
        groupsCount: 2,
        advancePerGroup: 2,
        seedingMode: "seeded_ranking",
      };
      const cupLeagueAllAdvFixed: CupConfig = {
        ...createDefaultCup({
          id: "c-lg-fixed",
          name: "Copa Liga Fixed",
          acronym: "CLF",
          totalSlots: 6,
          cupFormat: "league_knockout",
          qualificationRules: [
            {
              id: "rl1",
              sourceType: "league_positions",
              sourceCompetitionId: "l-base",
              positionFrom: 1,
              slotsCount: 6,
              entryStage: "initial",
            },
          ],
        }),
        leagueStageQualifiers: 6,
        seedingMode: "fixed_bracket",
      };
      const cupsEdgeRes = validateCompetitions(
        [baseLeague],
        [cupTooManyRules, cupBadChamp, cupGroupsAllAdv2, cupLeagueAllAdvFixed],
      );
      assert.ok(cupsEdgeRes.items.some((i) => i.id === "cup-max-rules-c-21"));
      assert.ok(
        cupsEdgeRes.items.some(
          (i) => i.id === "cup-champion-rule-invalid-c-bad-champ",
        ),
      );
      assert.ok(
        cupsEdgeRes.items.some(
          (i) => i.id === "cup-groups-all-advance-size-c-grp-2",
        ),
      );
      assert.ok(
        cupsEdgeRes.items.some(
          (i) => i.id === "cup-league-all-advance-seeding-c-lg-fixed",
        ),
      );

      // 5. Calendário: data estrita no passado (-1000ms bloqueia), roundDurationDays 0/1/30/31,
      // recurrent vazio/duplicado, after_round em Stage 1 de copa 2 fases e propagação SKIP via after_round
      const leaguePast1s: LeagueConfig = {
        ...baseLeague,
        startTrigger: "date",
        startDateTime: "2027-01-10T11:59:59.000Z",
        roundDateModel: "fixed",
        roundDurationDays: 31,
      };
      const pastRes = validateCompetitions([leaguePast1s], [], { now: fixedNow });
      assert.ok(pastRes.items.some((i) => i.id === "schedule-date-past-l-base"));
      assert.ok(pastRes.items.some((i) => i.id === "schedule-duration-l-base"));

      // Fronteiras exatas de roundDurationDays: 0 bloqueia, 1 e 30 aceitam
      const days0Res = validateCompetitions(
        [{ ...baseLeague, roundDateModel: "fixed", roundDurationDays: 0 }],
        [],
        { now: fixedNow },
      );
      assert.ok(days0Res.items.some((i) => i.id === "schedule-duration-l-base"));
      const days1Res = validateCompetitions(
        [{ ...baseLeague, roundDateModel: "fixed", roundDurationDays: 1 }],
        [],
        { now: fixedNow },
      );
      assert.equal(days1Res.isValid, true);
      const days30Res = validateCompetitions(
        [{ ...baseLeague, roundDateModel: "fixed", roundDurationDays: 30 }],
        [],
        { now: fixedNow },
      );
      assert.equal(days30Res.isValid, true);

      const leagueRecurrentDup: LeagueConfig = {
        ...baseLeague,
        roundDateModel: "recurrent",
        roundOpeningWeekdays: ["mon", "mon"],
      };
      const recRes = validateCompetitions([leagueRecurrentDup], [], {
        now: fixedNow,
      });
      assert.ok(
        recRes.items.some((i) => i.id === "schedule-weekdays-l-base"),
      );
      const recEmptyRes = validateCompetitions(
        [{ ...baseLeague, roundDateModel: "recurrent", roundOpeningWeekdays: [] }],
        [],
        { now: fixedNow },
      );
      assert.ok(
        recEmptyRes.items.some((i) => i.id === "schedule-weekdays-l-base"),
      );

      // Copa 2 fases (grupos: 4 clubes/grupo ida e volta = 6 rodadas) com SKIP na T1 + dependente via after_round
      const cup2StageSkipped: CupConfig = {
        ...createDefaultCup({
          id: "c-2s",
          name: "Copa Continental",
          acronym: "CCT",
          totalSlots: 8,
          cupFormat: "groups_knockout",
          startTrigger: "after_round",
          startReferenceCompetitionId: "l-base",
          startAfterRound: 5,
          missingOriginContingency: "SKIP",
          qualificationRules: [
            {
              id: "r-c2s",
              sourceType: "league_positions",
              sourceCompetitionId: "l-base",
              positionFrom: 1,
              slotsCount: 8,
              entryStage: "initial",
            },
          ],
        }),
        groupsCount: 2,
        advancePerGroup: 2,
        groupStageMatchFormat: "round_trip",
      };
      const cupAfterRoundOfSkipped = createDefaultCup({
        id: "c-dep",
        name: "Copa Derivada",
        acronym: "CDR",
        totalSlots: 4,
        startTrigger: "after_round",
        startReferenceCompetitionId: "c-2s",
        startAfterRound: 3, // válido: 1..5 para Stage 1 de 6 rodadas
        missingOriginContingency: "MANUAL",
        qualificationRules: [
          {
            id: "r-cdep",
            sourceType: "manual_invite",
            sourceCompetitionId: "manual",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "initial",
          },
        ],
      });
      const afterRoundStage1Res = validateCompetitions(
        [baseLeague],
        [cup2StageSkipped, cupAfterRoundOfSkipped],
        { now: fixedNow },
      );
      assert.equal(afterRoundStage1Res.isValid, true);
      assert.ok(
        afterRoundStage1Res.items.some(
          (i) => i.id === "cup-inherited-skip-c-dep" && i.severity === "warning",
        ),
      );
      const depEval = evaluateCupMissingOrigins(
        cupAfterRoundOfSkipped,
        [baseLeague],
        [cup2StageSkipped, cupAfterRoundOfSkipped],
      );
      assert.deepEqual(depEval.inheritedSkipFromCupIds, ["c-2s"]);
    });

    it("CMP-QLF-02 (7C-2): exige contingência explícita (null bloqueia nas abas Classificação e Calendário) e mantém aviso explícito permanente após escolha", () => {
      const league = createDefaultLeague(1, {
        id: "l1",
        name: "Série A",
        acronym: "SRA",
        clubIds: makeClubs(8),
      });
      const cupPending = createDefaultCup({
        id: "c-pend",
        name: "Copa Elite",
        acronym: "CPE",
        totalSlots: 4,
        startTrigger: "date",
        qualificationRules: [
          {
            id: "r1",
            sourceType: "league_positions",
            sourceCompetitionId: "l1",
            positionFrom: 1,
            slotsCount: 4,
            entryStage: "initial",
          },
        ],
      });
      cupPending.startDateTime = "2027-02-01T20:00:00.000Z";

      // Nasce com missingOriginContingency === null (zero default silencioso "MANUAL")
      assert.equal(cupPending.missingOriginContingency, null);

      const blocked = validateCompetitions([league], [cupPending], {
        now: new Date("2027-01-01T00:00:00.000Z"),
      });
      assert.equal(blocked.isValid, false);
      const errItem = blocked.items.find(
        (i) => i.id === "cup-missing-origin-contingency-c-pend",
      );
      assert.ok(errItem);
      assert.equal(errItem.severity, "error");
      assert.deepEqual(
        errItem.targets?.map((t) => t.tab),
        ["qualification", "schedule"],
      );
      assert.ok(errItem.targets?.every((t) => Boolean(t.focusElementId)));

      // Liga que aguarda via startTrigger uma copa pulada ("SKIP") é bloqueada (CMP-QLF-02)
      const leagueWaitingSkippedCup = createDefaultLeague(2, {
        id: "l2",
        name: "Série B",
        acronym: "SRB",
        clubIds: makeClubs(4).map((c) => `b-${c}`),
      });
      leagueWaitingSkippedCup.startTrigger = "after_competition";
      leagueWaitingSkippedCup.startReferenceCompetitionIds = ["c-pend"];
      const leagueWaitRes = validateCompetitions(
        [league, leagueWaitingSkippedCup],
        [{ ...cupPending, missingOriginContingency: "SKIP" }],
        { now: new Date("2027-01-01T00:00:00.000Z") },
      );
      assert.equal(leagueWaitRes.isValid, false);
      assert.ok(
        leagueWaitRes.items.some(
          (i) => i.id === "league-trigger-skipped-cup-l2-c-pend",
        ),
      );

      // Badge de pendência aparece em ambas as abas, mas contagem distinta da copa é 1
      const tabCounts = getCompetitionTabErrorCounts(blocked, "c-pend");
      assert.equal(tabCounts.qualification, 1);
      assert.equal(tabCounts.schedule, 1);
      assert.equal(getCompetitionErrorCount(blocked, "c-pend"), 1);

      // Ao escolher explicitamente SKIP, MANUAL ou RANDOM -> libera validação e mantém aviso permanente na Sidebar
      for (const choice of ["SKIP", "MANUAL", "RANDOM"] as const) {
        const chosen = validateCompetitions(
          [league],
          [{ ...cupPending, missingOriginContingency: choice }],
          { now: new Date("2027-01-01T00:00:00.000Z") },
        );
        assert.equal(chosen.isValid, true);
        const warning = chosen.items.find(
          (i) => i.id === "cup-contingency-active-c-pend",
        );
        assert.ok(warning);
        assert.equal(warning.severity, "warning");
      }

      // Ao ajustar gatilho para after_competition cobrindo a liga de origem -> zero erro e zero aviso de contingência
      const resolvedBySchedule = validateCompetitions(
        [league],
        [
          {
            ...cupPending,
            startTrigger: "after_competition",
            startReferenceCompetitionIds: ["l1"],
            missingOriginContingency: null,
          },
        ],
        { now: new Date("2027-01-01T00:00:00.000Z") },
      );
      assert.equal(resolvedBySchedule.isValid, true);
      assert.equal(
        resolvedBySchedule.items.some((i) =>
          i.id.startsWith("cup-contingency-active-"),
        ),
        false,
      );
    });

    it("CMP-CAL-02 (7C-2): bloqueia roundDateModel recurrent e autoOpenNextRound=true em competições de jogo/ciclo único (totalCycles === 1)", () => {
      const league = createDefaultLeague(1, {
        id: "l1",
        name: "Série A",
        acronym: "SRA",
        clubIds: makeClubs(8),
      });
      const supercup = createDefaultCup({
        id: "c-sup",
        name: "Supercopa",
        acronym: "SUP",
        category: "supercup",
        totalSlots: 2,
        cupFormat: "knockout",
        qualificationRules: [
          {
            id: "r1",
            sourceType: "manual_invite",
            sourceCompetitionId: "manual",
            positionFrom: 1,
            slotsCount: 2,
            entryStage: "initial",
          },
        ],
      });

      // Default de Supercopa Final Única já nasce em fixed com autoOpenNextRound = false
      assert.equal(supercup.roundDateModel, "fixed");
      assert.equal(supercup.autoOpenNextRound, false);

      // Forçar recurrent ou autoOpenNextRound=true em Final Única gera erros bloqueantes
      const badRecurrent = validateCompetitions(
        [league],
        [
          {
            ...supercup,
            roundDateModel: "recurrent",
            roundOpeningWeekdays: ["wed"],
            autoOpenNextRound: true,
          },
        ],
      );
      assert.equal(badRecurrent.isValid, false);
      assert.ok(
        badRecurrent.items.some(
          (i) => i.id === "schedule-single-cycle-recurrent-c-sup",
        ),
      );
      assert.ok(
        badRecurrent.items.some(
          (i) => i.id === "schedule-single-cycle-auto-open-c-sup",
        ),
      );

      // Final em Ida e Volta (2 ciclos) libera recurrent e autoOpenNextRound=true
      const twoLegsAllowed = validateCompetitions(
        [league],
        [
          {
            ...supercup,
            finalLegs: "two_legs",
            roundDateModel: "recurrent",
            roundOpeningWeekdays: ["wed"],
            autoOpenNextRound: true,
          },
        ],
      );
      assert.equal(twoLegsAllowed.isValid, true);
    });
  });
});
