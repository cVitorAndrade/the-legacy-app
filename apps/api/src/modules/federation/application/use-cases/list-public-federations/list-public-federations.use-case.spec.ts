import { CountClubsBySeasonsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { ListSeasonsCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { ListPublicFederationsUseCase } from './list-public-federations.use-case';

describe('ListPublicFederationsUseCase (A02-02, A02-10, A02-16, A02-19, Adendo A02/A18)', () => {
  const findPublicMock = jest.fn();
  const countOccupiedMock = jest.fn();
  const findSeasonsMock = jest.fn();
  const listCompsMock = jest.fn();
  const countClubsMock = jest.fn();

  const useCase = new ListPublicFederationsUseCase(
    {
      findPublicFederations: findPublicMock,
    } as unknown as FederationRepository,
    {
      countOccupiedClubsByFederationIds: countOccupiedMock,
    } as unknown as FederationMemberRepository,
    {
      execute: findSeasonsMock,
    } as unknown as FindActiveSeasonsByFederationsUseCase,
    {
      execute: listCompsMock,
    } as unknown as ListSeasonsCompetitionsUseCase,
    {
      execute: countClubsMock,
    } as unknown as CountClubsBySeasonsUseCase,
  );

  const basePolicy = {
    mode: 'self_pick' as const,
    allowPreferenceList: true,
    hidePreDrawnRoster: true,
    respectDivisionsOnDraw: true,
    allowWaitlistWhenFull: true,
    allowSpectatorOrAdminWithoutClub: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('A02-02 / A02-10 / MAT-RPT-01: retorna catálogo paginado com busca sem acentos, filtro status=full, ordenação allowlist, matchReporting e competitions[].id', async () => {
    const fed1 = new Federation(
      {
        ownerId: 'u1',
        name: 'Federação Brasileira Clássica',
        slug: 'federacao-brasileira',
        description: 'Liga oficial de PES 6',
        visibility: 'public',
        status: 'open',
        verified: true,
        formatLabel: 'Master Liga',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: basePolicy,
        createdAt: new Date('2025-01-10T00:00:00.000Z'),
      },
      'fed-1',
    );
    const fed2 = new Federation(
      {
        ownerId: 'u2',
        name: 'Copa Sul-Americana Lotada',
        slug: 'copa-sul-americana',
        description: 'Torneio fechado por lotação',
        visibility: 'public',
        status: 'open',
        verified: false,
        formatLabel: 'Pontos Corridos',
        patchUsed: 'Shollym Patch',
        currencySymbol: 'R$',
        currencyPreset: 'BRL',
        clubAssignmentMode: 'club_draw',
        clubAssignmentPolicy: { ...basePolicy, mode: 'club_draw' },
        createdAt: new Date('2024-06-01T00:00:00.000Z'),
      },
      'fed-2',
    );

    const season1: SeasonSummaryDto = {
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'draft',
      launchMode: 'open_registrations',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {
        resultDetailLevel: 'full_with_cards',
        requireScoreScreenshot: true,
        playerRatingsMode: 'required',
        technicalStatsEnabled: true,
        registerMode: 'any',
        approvalMode: 'auto_timed',
        autoApprovalHours: 12,
        autoConfirmMatchingScore: true,
        expireAction: 'auto_wo',
        postRoundGraceHours: 4,
      },
      draftConfig: {
        draftMode: 'snake',
        executionTiming: 'post_deploy',
      },
      createdAt: new Date(),
    };
    const season2: SeasonSummaryDto = {
      ...season1,
      id: 'season-2',
      federationId: 'fed-2',
      status: 'active',
      operationsConfig: {
        resultDetailLevel: 'score_only',
        requireScoreScreenshot: false,
        playerRatingsMode: 'optional',
        approvalMode: 'manual',
      },
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
      },
    };
    const comp1: CompetitionSummaryDto = {
      id: 'comp-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      seriesId: 'series-1',
      sourceClientId: null,
      kind: 'league',
      category: null,
      name: 'Série A',
      acronym: 'SRA',
      color: '#9cff93',
      divisionLevel: 1,
      clubsCount: 16,
      format: 'points',
      matchFormat: 'round_trip',
      totalRounds: 30,
      promotionSlots: 0,
      relegationSlots: 0,
      promotionDestinationId: null,
      relegationDestinationId: null,
      scheduleConfig: {},
      status: 'pending',
    };

    findPublicMock.mockResolvedValue([
      { federation: fed1, ownerName: 'Comissão FBC' },
      { federation: fed2, ownerName: 'Org Sul' },
    ]);
    findSeasonsMock.mockResolvedValue(
      new Map([
        ['fed-1', season1],
        ['fed-2', season2],
      ]),
    );
    countOccupiedMock.mockResolvedValue(
      new Map([
        ['fed-1', 6],
        ['fed-2', 8],
      ]),
    );
    listCompsMock.mockResolvedValue(new Map([['season-1', [comp1]]]));
    countClubsMock.mockResolvedValue(
      new Map([
        ['season-1', 16],
        ['season-2', 8],
      ]),
    );

    // Sem filtros: retorna 2 itens + filterOptions completos + matchReporting + isLiveDraftPending + id em competitions
    const all = await useCase.execute();
    expect(all.totalCatalogCount).toBe(2);
    expect(all.items).toHaveLength(2);
    expect(all.pagination).toEqual({
      page: 1,
      limit: 6,
      totalItems: 2,
      totalPages: 1,
      startItem: 1,
      endItem: 2,
      hasPreviousPage: false,
      hasNextPage: false,
    });
    expect(all.filterOptions).toEqual({
      formats: ['Master Liga', 'Pontos Corridos'],
      patches: ['PES 6 Vanilla', 'Shollym Patch'],
    });
    expect(all.items[0].isLiveDraftPending).toBe(true);
    expect(all.items[0].seasonStatus).toBe('draft');
    expect(all.items[0].details.competitions[0]).toEqual({
      id: 'comp-1',
      name: 'Série A',
      type: 'league',
      clubsCount: 16,
    });
    expect(all.items[0].matchReporting).toEqual({
      resultDetailLevel: 'full_with_cards',
      requireScoreScreenshot: true,
      playerRatingsMode: 'required',
      technicalStatsEnabled: true,
      registerMode: 'any',
      approvalMode: 'auto_timed',
      autoApprovalHours: 12,
      autoConfirmMatchingScore: true,
      expireAction: 'auto_wo',
      postRoundGraceHours: 4,
    });
    // score_only força playerRatingsMode='off' e manual força autoConfirmMatchingScore=false
    expect(all.items[1].matchReporting?.resultDetailLevel).toBe('score_only');
    expect(all.items[1].matchReporting?.playerRatingsMode).toBe('off');
    expect(all.items[1].matchReporting?.autoConfirmMatchingScore).toBe(false);

    // Busca sem acento ("federacao" encontra "Federação Brasileira Clássica")
    const accentFree = await useCase.execute({ search: 'federacao' });
    expect(accentFree.items.map((item) => item.id)).toEqual(['fed-1']);

    // Filtro status = 'full' encontra fed-2 (8/8)
    const fullOnly = await useCase.execute({ status: 'full' });
    expect(fullOnly.items.map((item) => item.id)).toEqual(['fed-2']);

    // Filtro onlyWithSlots exclui fed-2 (8/8)
    const withSlots = await useCase.execute({ onlyWithSlots: true });
    expect(withSlots.items.map((item) => item.id)).toEqual(['fed-1']);

    // Ordenação oldest coloca 2024 antes de 2025 + paginação limit=1, page=2
    const page2Oldest = await useCase.execute({
      sortBy: 'oldest',
      limit: 1,
      page: 2,
    });
    expect(page2Oldest.items.map((item) => item.id)).toEqual(['fed-1']);
    expect(page2Oldest.pagination).toEqual({
      page: 2,
      limit: 1,
      totalItems: 2,
      totalPages: 2,
      startItem: 2,
      endItem: 2,
      hasPreviousPage: true,
      hasNextPage: false,
    });

    // Teto de limite imposto pelo servidor (limit: 999 -> 24)
    const capped = await useCase.execute({ limit: 999 });
    expect(capped.pagination.limit).toBe(24);
  });
});
