import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_FEDERATION_FILTERS,
  buildCatalogUrlSearchParams,
  countActiveFederationFilters,
  extractFederationFilterOptions,
  filterAndSortFederations,
  getMatchReportingCardBadges,
  getMatchReportingModalSummary,
  getNextCarouselIndex,
  getPaginationRange,
  normalizeSearchText,
  paginateItems,
  parseCatalogSearchParams,
} from "./federation-catalog-utils";
import type { Federation } from "./federation-types";

const SAMPLE_FEDERATIONS: Federation[] = [
  {
    id: "mlb",
    name: "Master Liga Brasil (MLB)",
    description: "Comunidade clássica com 4 divisões e leilão ativo.",
    established: "2018",
    participants: { current: 60, max: 64 },
    status: "open",
    verified: true,
    format: "Master Liga",
    patch: "MLB Patch",
    details: {
      organizer: "Comissão MLB",
      competitions: [{ name: "Série A Elite", type: "league", clubsCount: 16 }],
    },
  },
  {
    id: "bomba",
    name: "Superliga Bomba Patch",
    description: "Brasileirão atualizado com foco em resenha.",
    established: "2023",
    participants: { current: 10, max: 20 },
    status: "open",
    verified: false,
    format: "Liga Casual",
    patch: "Bomba Patch",
    details: {
      organizer: "Resenha BP",
      competitions: [
        { name: "Copa Nacional BP", type: "cup", clubsCount: 20 },
      ],
    },
  },
  {
    id: "lendas",
    name: "Copa dos Campeões Lendas",
    description: "Apenas campeões de divisões de elite.",
    established: "2015",
    participants: { current: 16, max: 16 },
    status: "request",
    verified: true,
    format: "Leilão Elite",
    patch: "Lendas OPT",
    details: {
      organizer: "Aliança das Ligas",
      competitions: [
        { name: "Champions das Lendas", type: "cup", clubsCount: 16 },
      ],
    },
  },
  {
    id: "fairplay",
    name: "Defensores do Host",
    description: "Regras rígidas de fair play e tribunal disciplinar.",
    established: "2019",
    participants: { current: 28, max: 32 },
    status: "closed",
    verified: true,
    format: "Fair Play",
    patch: "PES 6 Vanilla",
    details: {
      organizer: "Conselho Fair Play",
    },
  },
  {
    id: "fsap",
    name: "Federação Sul-Americana (FSAP)",
    description: "Foco em Libertadores e Sul-Americana.",
    established: "2020",
    participants: { current: 45, max: 48 },
    status: "request",
    verified: true,
    format: "Continental",
    patch: "MLB Patch",
    details: {
      organizer: "Diretoria FSAP",
      competitions: [
        { name: "Copa Libertadores FSAP", type: "cup", clubsCount: 32 },
      ],
    },
  },
];

describe("normalizeSearchText", () => {
  it("strips diacritics, trims whitespace, and lowercases text", () => {
    assert.equal(normalizeSearchText("  Federação Clássica  "), "federacao classica");
    assert.equal(normalizeSearchText("Série A — São Paulo"), "serie a — sao paulo");
  });
});

describe("extractFederationFilterOptions", () => {
  it("extracts unique sorted formats and patches", () => {
    const options = extractFederationFilterOptions(SAMPLE_FEDERATIONS);

    assert.deepEqual(options.formats, [
      "Continental",
      "Fair Play",
      "Leilão Elite",
      "Liga Casual",
      "Master Liga",
    ]);
    assert.deepEqual(options.patches, [
      "Bomba Patch",
      "Lendas OPT",
      "MLB Patch",
      "PES 6 Vanilla",
    ]);
  });
});

describe("filterAndSortFederations", () => {
  it("returns all federations in original order with default filters", () => {
    const result = filterAndSortFederations(
      SAMPLE_FEDERATIONS,
      DEFAULT_FEDERATION_FILTERS,
    );
    assert.deepEqual(
      result.map((item) => item.id),
      ["mlb", "bomba", "lendas", "fairplay", "fsap"],
    );
  });

  it("matches search text across name, description, organizer, and competitions without accent sensitivity", () => {
    const byCompetition = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      search: "libertadores",
    });
    assert.deepEqual(
      byCompetition.map((item) => item.id),
      ["fsap"],
    );

    const byAccentedName = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      search: "federacao sul",
    });
    assert.deepEqual(
      byAccentedName.map((item) => item.id),
      ["fsap"],
    );

    const byOrganizer = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      search: "conselho fair",
    });
    assert.deepEqual(
      byOrganizer.map((item) => item.id),
      ["fairplay"],
    );
  });

  it("filters by effective status including derived full status", () => {
    const fullOnly = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      status: "full",
    });
    assert.deepEqual(
      fullOnly.map((item) => item.id),
      ["lendas"],
    );

    const closedOnly = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      status: "closed",
    });
    assert.deepEqual(
      closedOnly.map((item) => item.id),
      ["fairplay"],
    );
  });

  it("filters by onlyWithSlots excluding both full and closed federations", () => {
    const result = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      onlyWithSlots: true,
    });
    assert.deepEqual(
      result.map((item) => item.id),
      ["mlb", "bomba", "fsap"],
    );
  });

  it("combines patch, format, and verified filters accurately", () => {
    const result = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      patch: "MLB Patch",
      onlyVerified: true,
      format: "Master Liga",
    });
    assert.deepEqual(
      result.map((item) => item.id),
      ["mlb"],
    );
  });

  it("sorts by most_slots, most_participants, oldest, and name_asc", () => {
    const bySlots = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      sortBy: "most_slots",
    });
    assert.deepEqual(
      bySlots.map((item) => item.id),
      ["bomba", "mlb", "fsap", "lendas", "fairplay"],
    );

    const byParticipants = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      sortBy: "most_participants",
    });
    assert.deepEqual(
      byParticipants.map((item) => item.id),
      ["mlb", "fsap", "fairplay", "lendas", "bomba"],
    );

    const byOldest = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      sortBy: "oldest",
    });
    assert.deepEqual(
      byOldest.map((item) => item.id),
      ["lendas", "mlb", "fairplay", "fsap", "bomba"],
    );

    const byName = filterAndSortFederations(SAMPLE_FEDERATIONS, {
      ...DEFAULT_FEDERATION_FILTERS,
      sortBy: "name_asc",
    });
    assert.deepEqual(
      byName.map((item) => item.id),
      ["lendas", "fairplay", "fsap", "mlb", "bomba"],
    );
  });
});

describe("countActiveFederationFilters", () => {
  it("counts narrowing filters while ignoring blank search and sort order", () => {
    assert.equal(countActiveFederationFilters(DEFAULT_FEDERATION_FILTERS), 0);
    assert.equal(
      countActiveFederationFilters({
        ...DEFAULT_FEDERATION_FILTERS,
        search: "   ",
        sortBy: "oldest",
      }),
      0,
    );
    assert.equal(
      countActiveFederationFilters({
        ...DEFAULT_FEDERATION_FILTERS,
        search: "MLB",
        status: "open",
        patch: "MLB Patch",
        onlyVerified: true,
      }),
      4,
    );
  });
});

describe("paginateItems", () => {
  it("slices items accurately and computes bounds", () => {
    const items = Array.from({ length: 20 }, (_, i) => i + 1);
    const page2 = paginateItems(items, 2, 6);

    assert.deepEqual(page2.items, [7, 8, 9, 10, 11, 12]);
    assert.equal(page2.currentPage, 2);
    assert.equal(page2.totalPages, 4);
    assert.equal(page2.startItem, 7);
    assert.equal(page2.endItem, 12);
    assert.equal(page2.hasPreviousPage, true);
    assert.equal(page2.hasNextPage, true);
  });

  it("clamps out-of-range page numbers and handles empty lists safely", () => {
    const items = [1, 2, 3];
    const overflow = paginateItems(items, 99, 6);
    assert.equal(overflow.currentPage, 1);
    assert.equal(overflow.totalPages, 1);
    assert.deepEqual(overflow.items, [1, 2, 3]);

    const underflow = paginateItems(items, -3, 6);
    assert.equal(underflow.currentPage, 1);

    const empty = paginateItems([], 2, 6);
    assert.deepEqual(empty, {
      items: [],
      currentPage: 1,
      pageSize: 6,
      totalItems: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    });
  });
});

describe("getPaginationRange", () => {
  it("returns all pages when totalPages is 7 or fewer", () => {
    assert.deepEqual(getPaginationRange(2, 4), [1, 2, 3, 4]);
    assert.deepEqual(getPaginationRange(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  });

  it("inserts smart ellipses for larger page ranges", () => {
    assert.deepEqual(getPaginationRange(2, 12), [
      1,
      2,
      3,
      4,
      5,
      "ellipsis-right",
      12,
    ]);
    assert.deepEqual(getPaginationRange(6, 12), [
      1,
      "ellipsis-left",
      5,
      6,
      7,
      "ellipsis-right",
      12,
    ]);
    assert.deepEqual(getPaginationRange(10, 12), [
      1,
      "ellipsis-left",
      8,
      9,
      10,
      11,
      12,
    ]);
  });
});

describe("getNextCarouselIndex", () => {
  it("wraps around in both directions and handles edge totals", () => {
    assert.equal(getNextCarouselIndex(0, 4, 1), 1);
    assert.equal(getNextCarouselIndex(3, 4, 1), 0);
    assert.equal(getNextCarouselIndex(0, 4, -1), 3);
    assert.equal(getNextCarouselIndex(0, 1, 1), 0);
    assert.equal(getNextCarouselIndex(0, 0, 1), 0);
  });
});

describe("parseCatalogSearchParams & buildCatalogUrlSearchParams (A02-10, A02-15)", () => {
  it("normalizes query params, ignores invalid status/sort/limit and round-trips clean URLs", () => {
    const parsed = parseCatalogSearchParams({
      search: "  Master Liga  ",
      status: "full",
      patch: "MLB Patch",
      format: "Master Liga",
      onlyWithSlots: "true",
      onlyVerified: "true",
      sortBy: "most_slots",
      page: "3",
      limit: "12",
    });

    assert.equal(parsed.filters.status, "full");
    assert.equal(parsed.filters.sortBy, "most_slots");
    assert.equal(parsed.filters.onlyWithSlots, true);
    assert.equal(parsed.filters.onlyVerified, true);
    assert.equal(parsed.page, 3);
    assert.equal(parsed.pageSize, 12);

    const qs = buildCatalogUrlSearchParams(parsed);
    assert.equal(qs.get("search"), "Master Liga");
    assert.equal(qs.get("status"), "full");
    assert.equal(qs.get("limit"), "12");
    assert.equal(qs.get("page"), "3");

    const invalid = parseCatalogSearchParams({
      status: "pending",
      sortBy: "drop_table",
      page: "-5",
      limit: "999",
    });
    assert.equal(invalid.filters.status, "all");
    assert.equal(invalid.filters.sortBy, "featured");
    assert.equal(invalid.page, 1);
    assert.equal(invalid.pageSize, 6);
  });
});

describe("Match Reporting Catalog Badges & Modal Summary (MAT-RPT-01 / Adendo A02/A18)", () => {
  it("deriva badges compactos no card e resumo completo de telas PES 6 no modal a partir de MatchReportingPublicSummary", () => {
    const fullRequired = {
      resultDetailLevel: "full_with_cards" as const,
      playerRatingsMode: "required" as const,
      technicalStatsEnabled: true,
      requireScoreScreenshot: true,
      registerMode: "any" as const,
      approvalMode: "auto_timed" as const,
      autoApprovalHours: 24,
      autoConfirmMatchingScore: true,
      postRoundGraceHours: 48,
      expireAction: "auto_wo" as const,
    };

    const fullBadges = getMatchReportingCardBadges(fullRequired);
    assert.deepEqual(
      fullBadges.map((b) => b.label),
      ["Súmula Completa", "Prints Obrigatórios", "Notas PES 6"],
    );

    const modalFull = getMatchReportingModalSummary(fullRequired);
    assert.match(modalFull.detailLevelLabel, /Súmula Completa/i);
    assert.match(modalFull.ratingsLabel, /Obrigatório/i);
    assert.match(modalFull.technicalStatsLabel, /Ativo/i);
    assert.match(modalFull.screenshotPolicyLabel, /Prints obrigatórios/i);
    assert.equal(modalFull.screensUsed.length, 4);

    const scoreOnlyOptional = {
      ...fullRequired,
      resultDetailLevel: "score_only" as const,
      playerRatingsMode: "optional" as const,
      technicalStatsEnabled: false,
      requireScoreScreenshot: false,
      registerMode: "admin" as const,
      approvalMode: "manual" as const,
      expireAction: "notify_admin" as const,
      postRoundGraceHours: 0,
    };

    const scoreOnlyBadges = getMatchReportingCardBadges(scoreOnlyOptional);
    assert.deepEqual(
      scoreOnlyBadges.map((b) => b.label),
      ["Só Placar"],
    );

    const modalScoreOnly = getMatchReportingModalSummary(scoreOnlyOptional);
    assert.equal(modalScoreOnly.ratingsLabel, "Desligado");
    assert.equal(modalScoreOnly.technicalStatsLabel, "Desativado");
    assert.match(modalScoreOnly.registerModeLabel, /Somente Organização/i);
    assert.match(modalScoreOnly.approvalModeLabel, /Revisão manual/i);
    assert.match(modalScoreOnly.expireActionLabel, /sem carência pós-rodada/i);
    assert.equal(modalScoreOnly.screensUsed.length, 1);

    assert.deepEqual(getMatchReportingCardBadges(null), []);
  });
});
