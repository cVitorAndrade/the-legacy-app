import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OnboardingClub } from "../app/app/federations/_shared/club-assignment";
import type {
  DashboardCupSummary,
  DashboardDivisionSummary,
} from "../types/federation-dashboard";
import type { Pes6Attributes } from "../types/pes6";
import {
  EMPTY_DIVISION_RANKINGS,
  buildDashboardCompetitionOptions,
  buildPreSeasonDivisionTableFromDashboard,
  buildRealDivisionZones,
  isStandingRankingSlug,
  mapDashboardCupToOnboardingCup,
} from "./competitions";
import {
  formatAuditTimestamp,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  getFederationInitials,
  getSafeImageUrl,
} from "./formatters";
import {
  PES6_ATTRIBUTES_CATALOG,
  PES6_ATTRIBUTE_GROUPS,
  PES6_SPECIAL_SKILLS_CATALOG,
  getPlayerGroupAverage,
} from "./pes6-catalog";

function makeClub(overrides: Partial<OnboardingClub> = {}): OnboardingClub {
  return {
    id: "club-1",
    name: "AC Milan",
    abbreviation: "MIL",
    logoUrl: "",
    divisionId: "div-a",
    divisionName: "Série A Elite",
    divisionLevel: 1,
    budget: 50_000_000,
    currencySymbol: "€",
    averageOvr: 84.5,
    squadCount: 22,
    highlightPlayers: [],
    standing: null,
    isEconomyFrozen: false,
    managerId: "mem-1",
    managerName: "Carlos",
    managerUsername: "carlos",
    version: 1,
    ...overrides,
  };
}

describe("lib/formatters (A18-17, A19-08, PLT-TIM-01, FIN-MOE-01)", () => {
  it("FIN-MOE-01: formata valores monetários exatos e compactos em BigInt sem 1000K/1000M", () => {
    assert.equal(formatCurrencyAmount(10_500_000, "€"), "€ 10.500.000");
    assert.equal(formatCurrencyAmount(-250_000, "R$"), "-R$ 250.000");
    assert.equal(formatCompactCurrencyAmount(999_500, "€"), "€ 1M");
    assert.equal(formatCompactCurrencyAmount(999_950_000, "€"), "€ 1B");
  });

  it("PLT-TIM-01 (A18-17): formatAuditTimestamp respeita timezone IANA, inclui ano opcional e trata entrada inválida", () => {
    assert.equal(
      formatAuditTimestamp("2026-12-30T22:15:00.000Z", "America/Sao_Paulo"),
      "30/12 19:15",
    );
    assert.equal(
      formatAuditTimestamp("2026-12-30T22:15:00.000Z", "UTC", {
        includeYear: true,
      }),
      "30/12/2026 22:15",
    );
    assert.equal(formatAuditTimestamp("data-invalida", "UTC"), "—");
  });

  it("seguranca-de-aplicacao (A02-19): getSafeImageUrl bloqueia esquemas perigosos e getFederationInitials extrai iniciais", () => {
    assert.equal(getSafeImageUrl("javascript:alert(1)"), null);
    assert.equal(getSafeImageUrl("//evil.example/img.png"), null);
    assert.equal(getSafeImageUrl("https://cdn.example/crest.png"), "https://cdn.example/crest.png");
    assert.equal(getSafeImageUrl("/crests/milan.png"), "/crests/milan.png");
    assert.equal(getFederationInitials("Master Liga Brasil (MLB)"), "MLB");
    assert.equal(getFederationInitials("Copa da Amizade"), "CA");
  });
});

describe("lib/pes6-catalog (A19-08, SQD-PLY-01)", () => {
  it("SQD-PLY-01: expõe exatamente 23 estrelas especiais únicas, 6 grupos e calcula média por grupo", () => {
    assert.equal(PES6_SPECIAL_SKILLS_CATALOG.length, 23);
    assert.equal(
      new Set(PES6_SPECIAL_SKILLS_CATALOG.map((item) => item.id)).size,
      23,
    );
    assert.equal(PES6_ATTRIBUTE_GROUPS.length, 6);

    const attrs = Object.fromEntries(
      PES6_ATTRIBUTES_CATALOG.map((item) => [item.key, 80]),
    ) as Pes6Attributes;
    attrs.goalkeepingSkills = 92;

    assert.equal(getPlayerGroupAverage(attrs, "goalkeeping"), 92);
    assert.equal(getPlayerGroupAverage(attrs, "pace"), 80);
  });
});

describe("lib/competitions (A17-01, A17-11, CMP-ZON-01, FED-MEM-02)", () => {
  it("valida slugs de rankings individuais estritamente", () => {
    assert.equal(isStandingRankingSlug("scorers"), true);
    assert.equal(isStandingRankingSlug("assists"), true);
    assert.equal(isStandingRankingSlug("goalkeepers"), true);
    assert.equal(isStandingRankingSlug("ratings"), true);
    assert.equal(isStandingRankingSlug("discipline"), true);
    assert.equal(isStandingRankingSlug("playoffs"), false);
    assert.equal(isStandingRankingSlug(""), false);
  });

  it("CMP-ZON-01 (Premissa #1 Zero Playoffs): projeta exclusivamente zonas reais sem inventar playoffs ou rebaixamento em liga única", () => {
    const singleLeague: DashboardDivisionSummary = {
      id: "div-only",
      name: "Liga Única",
      acronym: "LGU",
      divisionLevel: 1,
      color: "#9cff93",
      clubsCount: 12,
      format: "points",
      matchFormat: "round_trip",
      totalRounds: 22,
      promotionSlots: 0,
      relegationSlots: 0,
      knockoutQualifiers: null,
    };

    assert.deepEqual(
      buildRealDivisionZones({ division: singleLeague, totalClubs: 12 }),
      [],
    );

    const pointsKnockoutDiv: DashboardDivisionSummary = {
      ...singleLeague,
      id: "div-pk",
      format: "points_knockout",
      knockoutQualifiers: 4,
      promotionSlots: 0,
      relegationSlots: 2,
    };

    const zones = buildRealDivisionZones({
      division: pointsKnockoutDiv,
      totalClubs: 10,
    });
    assert.equal(zones.length, 2);
    assert.deepEqual(
      zones.map((z) => ({
        kind: z.kind,
        from: z.fromPosition,
        to: z.toPosition,
      })),
      [
        { kind: "primary_cup", from: 1, to: 4 },
        { kind: "relegation", from: 9, to: 10 },
      ],
    );
    assert.equal(
      zones.some(
        (z) =>
          z.kind === "promotion_playoff" || z.kind === "relegation_playoff",
      ),
      false,
    );

    // Sobreposição em 2ª divisão points_knockout: promotionSlots <= knockoutQualifiers
    const overlapInside = buildRealDivisionZones({
      division: {
        ...pointsKnockoutDiv,
        id: "div-b-in",
        name: "Série B",
        divisionLevel: 2,
        knockoutQualifiers: 4,
        promotionSlots: 2,
        relegationSlots: 2,
      },
      totalClubs: 10,
    });
    assert.equal(overlapInside.length, 2);
    assert.equal(overlapInside[0]?.label, "Mata-Mata & Acesso");
    assert.equal(overlapInside[0]?.shortLabel, "G4");
    assert.equal(overlapInside[1]?.kind, "relegation");

    // Sobreposição parcial: promotionSlots > knockoutQualifiers exibe faixa real (A3-4)
    const overlapBeyond = buildRealDivisionZones({
      division: {
        ...pointsKnockoutDiv,
        id: "div-b-out",
        name: "Série B",
        divisionLevel: 2,
        knockoutQualifiers: 2,
        promotionSlots: 4,
        relegationSlots: 2,
      },
      totalClubs: 10,
    });
    assert.deepEqual(
      overlapBeyond.map((z) => ({
        kind: z.kind,
        shortLabel: z.shortLabel,
        from: z.fromPosition,
        to: z.toPosition,
      })),
      [
        { kind: "primary_cup", shortLabel: "G2", from: 1, to: 2 },
        { kind: "promotion", shortLabel: "A3-4", from: 3, to: 4 },
        { kind: "relegation", shortLabel: "Z2", from: 9, to: 10 },
      ],
    );
  });

  it("A17-01 / FED-MEM-02: monta opções de competições e tabela pré-temporada honesta com 0 jogos preservando averageOvr mascarado", () => {
    const division: DashboardDivisionSummary = {
      id: "div-a",
      name: "Série A Elite",
      acronym: "SER-A",
      divisionLevel: 1,
      color: "#9cff93",
      clubsCount: 3,
      format: "points",
      matchFormat: "single",
      totalRounds: 3,
      promotionSlots: 0,
      relegationSlots: 1,
      knockoutQualifiers: null,
    };
    const cup: DashboardCupSummary = {
      id: "cup-1",
      name: "Copa do Rei",
      acronym: "CDR",
      category: "main",
      format: "knockout",
      clubsCount: 8,
    };
    const clubs = [
      makeClub({ id: "c1", name: "Barcelona", averageOvr: 84.0 }),
      makeClub({
        id: "c2",
        name: "Real Madrid",
        averageOvr: null,
        managerId: null,
        managerName: null,
      }),
      makeClub({ id: "c3", name: "AC Milan", averageOvr: 86.2 }),
    ];

    const options = buildDashboardCompetitionOptions({
      divisions: [division],
      cups: [cup],
      clubs,
      userClubId: "c1",
      isLiveDraftPending: false,
      seasonStatus: "active",
    });

    assert.equal(options.length, 2);
    assert.equal(options[0]?.kind, "league");
    assert.equal(options[0]?.hasUserClub, true);
    assert.equal(options[1]?.kind, "cup");
    assert.equal(options[1]?.clubsCount, 8);

    const mappedCup = mapDashboardCupToOnboardingCup(cup);
    assert.equal(mappedCup.cupFormat, "knockout");
    assert.equal(mappedCup.totalSlots, 8);

    const table = buildPreSeasonDivisionTableFromDashboard({
      division,
      clubs,
    });
    assert.equal(table.summary.hasSeasonStarted, false);
    assert.equal(table.summary.totalRounds, 3);
    assert.equal(table.rows.length, 3);
    assert.equal(table.rows[0]?.club.id, "c3");
    assert.equal(table.rows[2]?.club.averageOvr, null);
    assert.equal(
      table.rows.every(
        (row) => row.played === 0 && row.points === 0 && row.goalsFor === 0,
      ),
      true,
    );
    assert.equal(EMPTY_DIVISION_RANKINGS.hasSeasonStarted, false);
  });
});
