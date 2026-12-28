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
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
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
  const listClubAccounts = jest.fn().mockResolvedValue(new Map());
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
    {
      execute: listClubAccounts,
    } as unknown as ListFederationClubAccountsUseCase,
    { execute: getRosterStats } as unknown as GetClubsRosterStatsUseCase,
    { execute: listAuditLogs } as unknown as ListFederationAuditLogsUseCase,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    listClubAccounts.mockResolvedValue(new Map());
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
      matchFormat: 'round_trip',
      totalRounds: 2,
      promotionSlots: 0,
      relegationSlots: 0,
      promotionDestinationId: null,
      relegationDestinationId: null,
      scheduleConfig: {},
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

  it('FIN-LED-05 & PLT-TEN-02: exibe saldo real da conta financeira e mascara saldo de rivais quando balanceVisibility=club_and_admins', async () => {
    const fed = new Federation(
      {
        ownerId: 'u-owner',
        name: 'Liga Fechada',
        slug: 'liga-fechada',
        visibility: 'private',
        status: 'open',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: false,
          hidePreDrawnRoster: false,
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
      financesConfig: { balanceVisibility: 'club_and_admins' },
      operationsConfig: {},
      draftConfig: { seed: 'SEED-1' },
      createdAt: new Date(),
    };
    const club1: ClubSummaryDto = {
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
      isEconomyFrozen: false,
      version: 1,
    };
    const club2: ClubSummaryDto = {
      ...club1,
      id: 'club-2',
      optClubIndex: 1,
      name: 'Chelsea',
      abbreviation: 'CHE',
    };

    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Admin',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u-member',
            clubId: 'club-1',
            role: FederationMemberRole.MEMBER,
            status: 'bound',
          },
          'mem-1',
        ),
        userName: 'Membro',
        username: 'membro',
      },
    ]);
    findSeason.mockResolvedValueOnce(season);
    listAuditLogs.mockResolvedValueOnce([
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
          entityType: 'club_financial_account',
          entityId: 'club-2',
          metadata: {
            actorName: 'Admin',
            summary: 'Crédito sigiloso de € 50M em Chelsea',
          },
        },
        'aud-rival',
      ),
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
          entityType: 'club_financial_account',
          entityId: 'club-1',
          metadata: {
            actorName: 'Admin',
            summary: 'Bônus em Arsenal',
          },
        },
        'aud-own',
      ),
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'FEDERATION_DEPLOYED',
          entityType: 'Federation',
          entityId: 'fed-1',
        },
        'aud-deploy',
      ),
    ]);
    listClubAccounts.mockResolvedValueOnce(
      new Map([
        [
          'club-1',
          {
            clubId: 'club-1',
            accountingBalance: 65_000_000n,
            availableBalance: 60_000_000n,
            escrowReserved: 5_000_000n,
            lastSequence: 4,
            currentRoundNumber: 1,
            version: 4,
          },
        ],
        [
          'club-2',
          {
            clubId: 'club-2',
            accountingBalance: 99_000_000n,
            availableBalance: 99_000_000n,
            escrowReserved: 0n,
            lastSequence: 2,
            currentRoundNumber: 1,
            version: 2,
          },
        ],
      ]),
    );
    listComps.mockResolvedValueOnce([]);
    listClubs.mockResolvedValueOnce([club1, club2]);
    getRosterStats.mockResolvedValueOnce(new Map());

    const res = await useCase.execute({
      federationId: 'fed-1',
      userId: 'u-member',
    });

    const own = res.clubs.find((c) => c.id === 'club-1')!;
    const rival = res.clubs.find((c) => c.id === 'club-2')!;
    expect(own.isBudgetMasked).toBe(false);
    expect(own.budget).toBe(65_000_000);
    expect(own.availableBalance).toBe(60_000_000);
    expect(own.escrowReserved).toBe(5_000_000);
    expect(rival.isBudgetMasked).toBe(true);
    expect(rival.budget).toBe(0);
    expect(rival.availableBalance).toBeNull();
    expect(rival.escrowReserved).toBeNull();
    // Log financeiro de club-2 não vaza para MEMBER em club_and_admins
    expect(res.recentAuditLogs.map((l) => l.id)).toEqual([
      'aud-own',
      'aud-deploy',
    ]);
  });
});
