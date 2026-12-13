import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { ClubSummaryDto } from 'src/modules/club/application/dtos/club-summary.dto';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { GetFederationDashboardUseCase } from './get-federation-dashboard.use-case';

describe('GetFederationDashboardUseCase', () => {
  const findFedWithOwner = jest.fn();
  const findMembers = jest.fn();
  const findSeason = jest.fn();
  const listComps = jest.fn();
  const listClubs = jest.fn();
  const getRosterStats = jest.fn();
  const listAuditLogs = jest.fn();

  const useCase = new GetFederationDashboardUseCase(
    { findByIdWithOwner: findFedWithOwner } as unknown as FederationRepository,
    {
      findManyByFederation: findMembers,
    } as unknown as FederationMemberRepository,
    { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
    { execute: listComps } as unknown as ListSeasonCompetitionsUseCase,
    { execute: listClubs } as unknown as ListSeasonClubsUseCase,
    { execute: getRosterStats } as unknown as GetClubsRosterStatsUseCase,
    { execute: listAuditLogs } as unknown as ListFederationAuditLogsUseCase,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lança FederationNotFoundError quando a federação não existe ou o usuário não pertence a ela (sem consultar temporada nem auditoria)', async () => {
    findFedWithOwner.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({ federationId: 'missing', userId: 'u1' }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);

    const fed = new Federation(
      {
        ownerId: 'u2',
        name: 'Liga Privada',
        slug: 'liga-privada',
        visibility: 'private',
        status: 'closed',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-1',
    );
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Outro',
    });
    findMembers.mockResolvedValueOnce([]);

    await expect(
      useCase.execute({ federationId: 'fed-1', userId: 'u1' }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);
    expect(findSeason).not.toHaveBeenCalled();
    expect(listAuditLogs).not.toHaveBeenCalled();
  });

  it('retorna dashboard completo com divisões, clubes, ocupação, auditoria recente e isolamento por federationId', async () => {
    const fed = new Federation(
      {
        ownerId: 'u1',
        name: 'Liga Legacy',
        slug: 'liga-legacy',
        visibility: 'public',
        status: 'open',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-1',
    );
    const season: SeasonSummaryDto = {
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {},
      draftConfig: { seed: 'SEED-1' },
      createdAt: new Date(),
    };
    const league: CompetitionSummaryDto = {
      id: 'div-1',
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
      clubsCount: 2,
      format: 'points',
      status: 'pending',
    };
    const club: ClubSummaryDto = {
      id: 'club-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      divisionCompetitionId: 'div-1',
      optClubIndex: 0,
      name: 'Arsenal',
      abbreviation: 'ASN',
      logoUrl: null,
      primaryColor: null,
      secondaryColor: null,
      initialBudget: 50_000_000n,
      isEconomyFrozen: true,
      version: 1,
    };

    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Alex',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u1',
            clubId: 'club-1',
            role: FederationMemberRole.OWNER,
            status: 'bound',
          },
          'mem-1',
        ),
        userName: 'Alex',
        username: 'alex',
      },
    ]);
    findSeason.mockResolvedValueOnce(season);
    listAuditLogs.mockResolvedValueOnce([
      new AuditLog({
        federationId: 'fed-1',
        actorUserId: 'u1',
        action: 'FEDERATION_DEPLOYED',
        entityType: 'Federation',
        entityId: 'fed-1',
      }),
    ]);
    listComps.mockResolvedValueOnce([league]);
    listClubs.mockResolvedValueOnce([club]);
    getRosterStats.mockResolvedValueOnce(new Map());

    const res = await useCase.execute({ federationId: 'fed-1', userId: 'u1' });

    expect(res.federation.slug).toBe('liga-legacy');
    expect(res.divisions).toHaveLength(1);
    expect(res.clubs).toHaveLength(1);
    expect(res.occupancy).toEqual({
      totalClubs: 1,
      occupiedClubs: 1,
      vacantClubs: 0,
      occupancyPercent: 100,
    });
    expect(res.recentAuditLogs).toHaveLength(1);
    expect(res.recentAuditLogs[0].actorName).toBe('Alex');
    expect(res.season?.patchLabel).toBe('PES 6 Vanilla');
    expect(res.season?.currencySymbol).toBe('€');
    expect(getRosterStats).toHaveBeenCalledWith(
      ['fed-1'],
      ['club-1'],
      ['season-1'],
    );
  });
});
