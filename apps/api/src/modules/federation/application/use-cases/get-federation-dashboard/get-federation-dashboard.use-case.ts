import { Injectable } from '@nestjs/common';
import {
  extractSeasonOperationsPublicSummary,
  type SeasonOperationsPublicSummary,
} from '@repo/contracts';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionStageSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { DashboardClubStandingSnapshotDto } from 'src/modules/competition/application/dtos/standings-response.dto';
import { GetSeasonDashboardStandingsUseCase } from 'src/modules/competition/application/use-cases/get-season-dashboard-standings/get-season-dashboard-standings.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  ClubAssignmentPolicy,
  FederationStatus,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { isFederationAdminRole } from 'src/modules/federation/domain/services/federation-rbac.policy';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import {
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import {
  parseSharedLoanSalaryPayer,
  parseSharedOvrSalaryTiers,
  resolveSharedPlayerPayrollEvaluation,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import {
  MarketWindowStatus,
  deriveMarketWindowStatus,
} from '../list-user-federations/list-user-federations.use-case';

export interface GetFederationDashboardRequest {
  federationId: string;
  userId: string;
}

export interface FederationDashboardClubItem {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string | null;
  divisionName: string | null;
  divisionLevel: number | null;
  budget: number;
  isBudgetMasked: boolean;
  availableBalance: number | null;
  escrowReserved: number | null;
  currencySymbol: string;
  averageOvr: number | null;
  squadCount: number;
  highlightPlayers: Array<{
    id: string;
    name: string;
    position: string;
    overall: number;
    isPreAllocated: boolean;
  }>;
  standing: DashboardClubStandingSnapshotDto | null;
  isEconomyFrozen: boolean;
  managerId: string | null;
  managerName: string | null;
  managerUsername: string | null;
  version: number;
}

export interface FederationDashboardDivisionItem {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  color: string;
  clubsCount: number;
  format: string;
  matchFormat: 'single' | 'round_trip' | null;
  totalRounds: number | null;
  promotionSlots: number;
  relegationSlots: number;
  knockoutQualifiers: number | null;
  stages: CompetitionStageSummaryDto[];
}

export interface FederationDashboardViewerClubFinance {
  clubId: string;
  accountingBalance: number;
  availableBalance: number;
  escrowReserved: number;
  estimatedRoundPayroll: number;
  salariesEnabled: boolean;
  isEconomyFrozen: boolean;
  currencySymbol: string;
}

export interface FederationDashboardResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    logo?: string;
    coverImage?: string;
    timezone: string;
    established: string;
    status: FederationStatus;
    verified: boolean;
    formatLabel: string;
    connectionType: string | null;
    economyModel: string | null;
    scheduleCadence: string | null;
    organizerName: string;
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    patchLabel: string;
    currencySymbol: string;
    isPreDrawnRoster: boolean;
    isLiveDraftPending: boolean;
    marketStatus: MarketWindowStatus;
    operationsSummary: SeasonOperationsPublicSummary;
  } | null;
  membership: {
    memberId: string;
    role: FederationMemberRole;
    status: string;
    clubId: string | null;
    bindingOrigin: string | null;
    waitlistPosition: number | null;
    adminPendingActionsCount: number;
  };
  viewerClubFinance: FederationDashboardViewerClubFinance | null;
  divisions: FederationDashboardDivisionItem[];
  cups: Array<{
    id: string;
    name: string;
    acronym: string;
    category: string;
    color: string;
    format: string;
    clubsCount: number;
    status: string;
    stages: CompetitionStageSummaryDto[];
  }>;
  clubs: FederationDashboardClubItem[];
  occupancy: {
    totalClubs: number;
    occupiedClubs: number;
    vacantClubs: number;
    occupancyPercent: number;
  };
  recentAuditLogs: Array<{
    id: string;
    action: string;
    actorName: string;
    summary: string;
    timestampIso: string;
  }>;
}

// Regra: PLT-TEN-01, PLT-AUD-01, A02-04 (Decisão #4) — allowlist explícita de eventos públicos visíveis a membros comuns/comissários
// Nota: eventos FINANCE_* (inclusive FINANCE_PAYROLL_ROUND_BILLED em lote de season) são escopados separadamente por (action, entityType) e clubScope
export const PUBLIC_DASHBOARD_AUDIT_ACTIONS: readonly string[] = [
  'FEDERATION_DEPLOYED',
  'CLUB_BOUND',
  'CLUB_SELF_PICKED',
  'ADMIN_ASSIGNED',
  'CLUB_INVITE_CLAIMED',
  'CLUB_DRAW_LOCKED',
  'WAITLIST_JOINED',
  'WAITLIST_LEFT',
  'ENTERED_WITHOUT_CLUB',
  'CLUB_RELEASED',
  'CLUB_CHANGED',
  'MEMBER_JOINED',
  'DRAFT_STARTED',
  'DRAFT_COMPLETED',
  'DRAFT_BALANCED_REROLLED',
  'COMPETITION_STARTED',
  'COMPETITION_STAGE_ADVANCED',
  'COMPETITION_STAGE_FINISHED',
  'COMPETITION_FINISHED',
  'COMPETITION_PARTICIPANTS_UPDATED',
  'COMPETITION_PARTICIPANTS_DRAWN',
  'MATCH_CONFIRMED',
  'MATCH_WALKOVER_APPLIED',
  'MATCH_CONFLICT_RESOLVED',
  'MATCH_RECTIFIED',
  'ROUND_OPENED',
  'ROUND_CLOSED',
  'ROUND_EXTENDED',
];

const PUBLIC_DASHBOARD_AUDIT_ACTION_SET = new Set<string>(
  PUBLIC_DASHBOARD_AUDIT_ACTIONS,
);

function formatAuditSummary(action: string): string {
  switch (action) {
    case 'FEDERATION_DEPLOYED':
      return 'Federação provisionada e temporada inicial criada.';
    case 'CLUB_BOUND':
    case 'CLUB_SELF_PICKED':
      return 'Técnico assumiu o comando de um clube na temporada.';
    case 'ADMIN_ASSIGNED':
      return 'Comissão vinculou um técnico a um clube da temporada.';
    case 'CLUB_INVITE_CLAIMED':
      return 'Clube assumido por convite direto.';
    case 'CLUB_DRAW_LOCKED':
      return 'Sorteio oficial de clubes executado e travado.';
    case 'CLUB_DRAW_ROUND_OPENED':
      return 'Nova rodada de sorteio de clubes aberta no lobby.';
    case 'CLUB_DRAW_MODE_UPDATED':
      return 'Modo de sorteio de clubes atualizado pela administração.';
    case 'CLUB_DRAW_PARTICIPANT_UPDATED':
      return 'Participação/pote de técnico atualizado no lobby de sorteio.';
    case 'WAITLIST_JOINED':
      return 'Técnico ingressou na fila de espera da federação.';
    case 'WAITLIST_LEFT':
      return 'Técnico saiu da fila de espera da federação.';
    case 'ENTERED_WITHOUT_CLUB':
      return 'Membro ingressou em modo espectador sem clube.';
    case 'CLUB_RELEASED':
      return 'Clube liberado pela comissão e disponível novamente.';
    case 'CLUB_CHANGED':
      return 'Troca de clube aprovada e registrada na temporada.';
    case 'MEMBER_JOINED':
      return 'Novo técnico ingressou na federação.';
    case 'INVITE_CREATED':
      return 'Novo código de convite emitido pela administração.';
    case 'INVITE_REVOKED':
      return 'Código de convite revogado pela administração.';
    case 'INVITE_ROTATED':
      return 'Código de convite rotacionado pela administração.';
    case 'JOIN_REQUEST_SUBMITTED':
      return 'Novo pedido de entrada registrado para análise.';
    case 'JOIN_REQUEST_APPROVED':
      return 'Pedido de entrada aprovado pela administração.';
    case 'JOIN_REQUEST_REJECTED':
      return 'Pedido de entrada recusado pela administração.';
    case 'JOIN_REQUEST_CANCELLED':
      return 'Pedido de entrada cancelado.';
    case 'PREFERENCE_SUBMITTED':
      return 'Lista de preferências de clube enviada para análise.';
    case 'PREFERENCE_CANCELLED':
      return 'Solicitação de preferências cancelada.';
    case 'PREFERENCE_REJECTED':
      return 'Solicitação de preferências recusada pela administração.';
    case 'CLUB_CHANGE_REQUESTED':
      return 'Solicitação de troca ou liberação de clube enviada.';
    case 'CLUB_CHANGE_CANCELLED':
      return 'Solicitação de troca ou liberação de clube cancelada.';
    case 'CLUB_CHANGE_REJECTED':
      return 'Solicitação de troca ou liberação recusada pela administração.';
    case 'DRAFT_STARTED':
      return 'Sala de Draft da temporada iniciada.';
    case 'DRAFT_COMPLETED':
      return 'Sala de Draft concluída e elencos oficializados.';
    case 'DRAFT_BALANCED_REROLLED':
      return 'Novo sorteio balanceado de elencos executado.';
    case 'FINANCE_PAYROLL_ROUND_BILLED':
      return 'Folha salarial da rodada processada no ledger.';
    case 'FINANCE_MATCH_SETTLED':
      return 'Premiações e multas de partida lançadas no ledger financeiro.';
    case 'FINANCE_ADMIN_ADJUSTMENT_POSTED':
      return 'Ajuste administrativo lançado na tesouraria.';
    case 'FINANCE_ENTRY_REVERSED':
    case 'FINANCE_LEDGER_ENTRY_REVERSED':
      return 'Estorno registrado no ledger financeiro.';
    case 'FINANCE_ESCROW_HELD':
      return 'Valor reservado em escrow para lance ou proposta.';
    case 'FINANCE_ESCROW_RELEASED':
      return 'Reserva de escrow liberada no ledger financeiro.';
    case 'FINANCE_TRANSFER_POSTED':
      return 'Movimentação financeira de transferência registrada.';
    case 'FINANCE_ACCOUNT_RECONCILED':
      return 'Conta financeira reconciliada contra o ledger.';
    case 'SQUAD_GAME_PLAN_UPDATED':
      return 'Plano tático do elenco atualizado.';
    case 'SQUAD_SHIRT_NUMBERS_UPDATED':
      return 'Numeração de camisas do elenco atualizada.';
    case 'SQUAD_TRANSFER_LISTING_UPDATED':
      return 'Vitrine de transferências do elenco atualizada.';
    case 'COMPETITION_STARTED':
      return 'Competição iniciada oficialmente na temporada.';
    case 'COMPETITION_STAGE_ADVANCED':
      return 'Fase eliminatória da competição iniciada oficialmente.';
    case 'COMPETITION_STAGE_FINISHED':
      return 'Fase da competição encerrada oficialmente.';
    case 'COMPETITION_FINISHED':
      return 'Competição encerrada oficialmente na temporada.';
    case 'COMPETITION_PARTICIPANTS_UPDATED':
      return 'Participantes manuais da copa atualizados pela administração.';
    case 'COMPETITION_PARTICIPANTS_DRAWN':
      return 'Sorteio oficial de participantes da copa executado.';
    case 'MATCH_CONFIRMED':
      return 'Resultado de partida oficial homologado na temporada.';
    case 'MATCH_WALKOVER_APPLIED':
      return 'W.O. oficial aplicado pela administração em partida.';
    case 'MATCH_CONFLICT_RESOLVED':
      return 'Conflito de súmula arbitrado e encerrado.';
    case 'MATCH_RECTIFIED':
      return 'Partida confirmada retificada pela administração.';
    case 'ROUND_OPENED':
      return 'Rodada de competição aberta oficialmente.';
    case 'ROUND_EXTENDED':
      return 'Prazo de rodada prorrogado pela administração.';
    case 'ROUND_CLOSED':
      return 'Rodada de competição encerrada oficialmente.';
    default:
      return 'Evento registrado na federação.';
  }
}

// Regra: FED-MEM-02, FIN-LED-05, FIN-AUT-01, FIN-ESC-01, PLT-TEN-01, PLT-TEN-02, PLT-AUD-01, CMP-FMT-01, MAT-RPT-01, MAT-DIS-01, MAT-WO-01, MAT-AUT-01, TRN-EVO-01, MKT-TRF-01, MKT-TRF-02, MKT-LOA-01 (A02-01..16, A17-01, A18-01, A19-01)
@Injectable()
export class GetFederationDashboardUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly getSeasonDashboardStandingsUseCase: GetSeasonDashboardStandingsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
    private readonly listSeasonSquadPayrollUseCase: ListSeasonSquadPayrollUseCase,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly clubChangeRequestRepository: ClubChangeRequestRepository,
  ) {}

  async execute(
    request: GetFederationDashboardRequest,
  ): Promise<FederationDashboardResponse> {
    const record = await this.federationRepository.findByIdWithOwner(
      request.federationId,
    );
    if (!record) {
      throw new FederationNotFoundError();
    }

    const { federation, ownerName } = record;
    const members = await this.federationMemberRepository.findManyByFederation(
      federation.id,
    );

    const currentMember = members.find(
      (item) => item.member.userId === request.userId,
    );
    if (!currentMember) {
      throw new FederationNotFoundError();
    }

    const isAdminViewer = isFederationAdminRole(currentMember.member.role);

    const [season, clubAccountsById] = await Promise.all([
      this.findActiveSeasonByFederationUseCase.execute(federation.id, {
        includeFinished: true,
      }),
      this.listFederationClubAccountsUseCase.execute(federation.id),
    ]);

    const balanceVisibility =
      season?.financesConfig?.['balanceVisibility'] === 'club_and_admins'
        ? 'club_and_admins'
        : 'public';

    // Regra: PLT-TEN-01, FIN-AUT-01, A02-04 — filtragem SQL pré-LIMIT para evitar truncamento e vazamento de logs privados
    // Sob club_and_admins, FINANCE_PAYROLL_ROUND_BILLED entra em lote (entityType='season') ou do próprio clube, nunca de rivais.
    const auditLogsPromise = isAdminViewer
      ? this.listFederationAuditLogsUseCase.execute({
          federationId: federation.id,
          limit: 15,
        })
      : balanceVisibility === 'public'
        ? this.listFederationAuditLogsUseCase.execute({
            federationId: federation.id,
            limit: 15,
            actions: PUBLIC_DASHBOARD_AUDIT_ACTIONS,
            actionPrefixes: ['FINANCE_'],
          })
        : currentMember.member.clubId
          ? this.listFederationAuditLogsUseCase.execute({
              federationId: federation.id,
              limit: 15,
              actions: PUBLIC_DASHBOARD_AUDIT_ACTIONS,
              actionPrefixes: ['FINANCE_'],
              clubScope: {
                clubId: currentMember.member.clubId,
                includeActions: PUBLIC_DASHBOARD_AUDIT_ACTIONS,
                includeActionEntityPairs: [
                  {
                    action: 'FINANCE_PAYROLL_ROUND_BILLED',
                    entityType: 'season',
                  },
                ],
              },
            })
          : this.listFederationAuditLogsUseCase.execute({
              federationId: federation.id,
              limit: 15,
              actions: PUBLIC_DASHBOARD_AUDIT_ACTIONS,
              actionEntityPairs: [
                {
                  action: 'FINANCE_PAYROLL_ROUND_BILLED',
                  entityType: 'season',
                },
              ],
            });

    const viewerClubId = currentMember.member.clubId;
    const isLiveDraftPending = deriveIsLiveDraftPending(season);
    // Regra: fonte-unica-de-regras, MAT-RPT-01, MAT-DIS-01, MAT-WO-01, TRN-EVO-01, MKT-LOA-01, FIN-ESC-01 — deriva operationsSummary uma única vez
    const operationsSummary = season
      ? extractSeasonOperationsPublicSummary(
          season.operationsConfig,
          season.financesConfig,
          { economyModel: federation.economyModel },
        )
      : null;
    const economyEnabled = operationsSummary?.economyEnabled ?? true;
    const salariesEnabled =
      economyEnabled && season?.financesConfig?.['salariesEnabled'] !== false;
    const loanSalaryPayer = parseSharedLoanSalaryPayer(season?.financesConfig);
    const hasOpenSeasonForRequests =
      season !== null && season.status !== 'finished';

    const [
      competitions,
      dashboardStandings,
      seasonClubs,
      auditLogs,
      viewerPayrollPlayers,
      pendingJoinCounts,
      pendingPrefCounts,
      pendingChangeCounts,
    ] = await Promise.all([
      season
        ? this.listSeasonCompetitionsUseCase.execute(federation.id, season.id)
        : Promise.resolve([]),
      season
        ? this.getSeasonDashboardStandingsUseCase.execute({
            federationId: federation.id,
            seasonId: season.id,
            seasonStatus: season.status,
          })
        : Promise.resolve({
            standingByClubId: new Map<
              string,
              DashboardClubStandingSnapshotDto
            >(),
            pendingCupParticipantsCount: 0,
          }),
      season
        ? this.listSeasonClubsUseCase.execute(federation.id, season.id)
        : Promise.resolve([]),
      auditLogsPromise,
      season && viewerClubId && salariesEnabled && !isLiveDraftPending
        ? this.listSeasonSquadPayrollUseCase.execute(
            federation.id,
            season.id,
            [viewerClubId],
            {
              includeLoanedOutByOriginClub: loanSalaryPayer === 'origin_club',
            },
          )
        : Promise.resolve([]),
      isAdminViewer
        ? this.federationJoinRequestRepository.countPendingByFederationIds([
            federation.id,
          ])
        : Promise.resolve(new Map<string, number>()),
      isAdminViewer && hasOpenSeasonForRequests && season
        ? this.clubPreferenceRequestRepository.countPendingByFederationSeasons([
            { federationId: federation.id, seasonId: season.id },
          ])
        : Promise.resolve(new Map<string, number>()),
      isAdminViewer && hasOpenSeasonForRequests && season
        ? this.clubChangeRequestRepository.countPendingByFederationSeasons([
            { federationId: federation.id, seasonId: season.id },
          ])
        : Promise.resolve(new Map<string, number>()),
    ]);

    const rosterStatsByClub = await this.getClubsRosterStatsUseCase.execute(
      [federation.id],
      seasonClubs.map((club) => club.id),
      season ? [season.id] : [],
    );

    const memberByClubId = new Map(
      members
        .filter((m) => m.member.clubId !== null)
        .map((m) => [m.member.clubId!, m]),
    );
    const memberByUserId = new Map(members.map((m) => [m.member.userId, m]));

    // Regra: CMP-FMT-01, CMP-ZON-01 (A02-12) — expõe formato, stages e zonas reais das divisões
    const divisions: FederationDashboardDivisionItem[] = competitions
      .filter((comp) => comp.kind === 'league')
      .sort((a, b) => (a.divisionLevel ?? 99) - (b.divisionLevel ?? 99))
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        acronym: comp.acronym,
        divisionLevel: comp.divisionLevel ?? 1,
        color: comp.color,
        clubsCount: comp.clubsCount,
        format: comp.format,
        matchFormat: comp.matchFormat,
        totalRounds: comp.totalRounds,
        promotionSlots: comp.promotionSlots,
        relegationSlots: comp.relegationSlots,
        knockoutQualifiers: comp.knockoutSlots ?? null,
        stages: comp.stages ?? [],
      }));

    const divisionById = new Map(divisions.map((div) => [div.id, div]));

    const cups = competitions
      .filter((comp) => comp.kind === 'cup')
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        acronym: comp.acronym,
        category: comp.category ?? 'secondary',
        color: comp.color,
        format: comp.format,
        clubsCount: comp.clubsCount,
        status: comp.status,
        stages: comp.stages ?? [],
      }));

    // Regra: FED-MEM-02 (A02-03, A16-02) — isPreDrawnRoster deriva da config real e desativa em temporadas encerradas
    const isPreDrawnRoster =
      season && season.status !== 'finished'
        ? deriveIsPreDrawnRoster(season)
        : false;
    const currencySymbol = federation.currencySymbol;
    const clubs: FederationDashboardClubItem[] = seasonClubs.map((club) => {
      const division = club.divisionCompetitionId
        ? (divisionById.get(club.divisionCompetitionId) ?? null)
        : null;
      const manager = memberByClubId.get(club.id) ?? null;
      const rosterStats = rosterStatsByClub.get(club.id);
      const financialAccount = clubAccountsById.get(club.id) ?? null;
      // Regra: PLT-TEN-02 / FIN-AUT-01 — mascara saldo real de rivais quando política for club_and_admins
      const canSeeBalance = canViewerSeeClubFinance({
        balanceVisibility,
        viewerRole: currentMember.member.role,
        viewerClubId: currentMember.member.clubId,
        targetClubId: club.id,
      });
      const liveAccountingBalance =
        financialAccount?.accountingBalance ?? club.initialBudget;
      const liveAvailableBalance =
        financialAccount?.availableBalance ?? club.initialBudget;
      const liveEscrowReserved = financialAccount?.escrowReserved ?? 0n;
      // Regra: FED-MEM-02 — garante que GET /dashboard respeita hidePreDrawnRoster server-side
      const maskRoster = shouldMaskClubRoster({
        hidePreDrawnRoster: federation.clubAssignmentPolicy.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: federation.clubAssignmentPolicy.mode,
        viewerRole: currentMember.member.role,
        viewerClubId: currentMember.member.clubId,
        clubId: club.id,
        isOccupied: manager !== null,
      });

      return {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        // Regra: A02-16 — clube sem divisão não é alocado silenciosamente em divisions[0]
        divisionId: division?.id ?? null,
        divisionName: division?.name ?? null,
        divisionLevel: division?.divisionLevel ?? null,
        budget: canSeeBalance
          ? bigIntToSafeMonetaryNumber(liveAccountingBalance)
          : 0,
        isBudgetMasked: !canSeeBalance,
        availableBalance: canSeeBalance
          ? bigIntToSafeMonetaryNumber(liveAvailableBalance)
          : null,
        escrowReserved: canSeeBalance
          ? bigIntToSafeMonetaryNumber(liveEscrowReserved)
          : null,
        currencySymbol,
        averageOvr: maskRoster ? null : (rosterStats?.averageOvr ?? null),
        squadCount: rosterStats?.squadCount ?? 0,
        highlightPlayers: maskRoster
          ? []
          : (rosterStats?.highlightPlayers ?? []).map((hp) => ({
              id: hp.playerId,
              name: hp.name,
              position: hp.position,
              overall: hp.overall,
              isPreAllocated: hp.isPreAllocated,
            })),
        standing: dashboardStandings.standingByClubId.get(club.id) ?? null,
        isEconomyFrozen: club.isEconomyFrozen,
        // Regra: A02-09, T05-08 — managerId padronizado como memberId em todos os endpoints
        managerId: manager?.member.id ?? null,
        managerName: manager?.userName ?? null,
        managerUsername: manager?.username ?? null,
        version: club.version,
      };
    });

    const totalClubs = clubs.length;
    const occupiedClubs = clubs.filter((c) => c.managerId !== null).length;
    const vacantClubs = Math.max(0, totalClubs - occupiedClubs);
    const occupancyPercent =
      totalClubs > 0 ? Math.round((occupiedClubs / totalClubs) * 100) : 0;

    const currentClub = viewerClubId
      ? (clubs.find((c) => c.id === viewerClubId) ?? null)
      : null;
    const marketStatus = !economyEnabled
      ? 'closed'
      : deriveMarketWindowStatus(
          season,
          isLiveDraftPending,
          currentClub?.isEconomyFrozen ?? false,
        );

    // Regra: FIN-LED-05, FIN-SAL-01 (A02-01) — folha real calculada via função pura compartilhada (sem 18% fictício)
    let viewerClubFinance: FederationDashboardViewerClubFinance | null = null;
    if (currentClub && season) {
      const salaryTiers = parseSharedOvrSalaryTiers(season.financesConfig);
      let estimatedRoundPayrollBigInt = 0n;
      if (salariesEnabled && !isLiveDraftPending) {
        for (const player of viewerPayrollPlayers) {
          const evalResult = resolveSharedPlayerPayrollEvaluation({
            overall: player.overall,
            currentContractSalary: player.salary,
            isOnLoan: player.isOnLoan,
            isLoanedOutByClub: player.isLoanedOutByClub,
            salariesEnabled,
            loanSalaryPayer,
            tiers: salaryTiers,
          });
          estimatedRoundPayrollBigInt += evalResult.roundSalary;
        }
      }

      viewerClubFinance = {
        clubId: currentClub.id,
        accountingBalance: currentClub.budget,
        availableBalance: currentClub.availableBalance ?? currentClub.budget,
        escrowReserved: currentClub.escrowReserved ?? 0,
        estimatedRoundPayroll: bigIntToSafeMonetaryNumber(
          estimatedRoundPayrollBigInt,
        ),
        salariesEnabled,
        isEconomyFrozen: currentClub.isEconomyFrozen,
        currencySymbol,
      };
    }

    const adminPendingActionsCount = isAdminViewer
      ? (pendingJoinCounts.get(federation.id) ?? 0) +
        (pendingPrefCounts.get(federation.id) ?? 0) +
        (pendingChangeCounts.get(federation.id) ?? 0) +
        dashboardStandings.pendingCupParticipantsCount
      : 0;

    const visibleAuditLogs = auditLogs
      .filter((log) => {
        if (isAdminViewer) {
          return true;
        }
        if (log.action.startsWith('FINANCE_')) {
          return canViewerSeeFinanceAuditLog({
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            metadata: log.metadata,
            balanceVisibility,
            viewerRole: currentMember.member.role,
            viewerClubId: currentMember.member.clubId,
          });
        }
        return PUBLIC_DASHBOARD_AUDIT_ACTION_SET.has(log.action);
      })
      .map((log) => {
        const metadata = log.metadata ?? {};
        const actor =
          (log.actorUserId
            ? memberByUserId.get(log.actorUserId)?.userName
            : undefined) ??
          (typeof metadata['actorName'] === 'string'
            ? metadata['actorName']
            : 'Sistema');
        const summary =
          typeof metadata['summary'] === 'string' &&
          metadata['summary'].trim().length > 0
            ? metadata['summary']
            : formatAuditSummary(log.action);
        return {
          id: log.id,
          action: log.action,
          actorName: actor,
          summary,
          timestampIso: log.createdAt.toISOString(),
        };
      });

    return {
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        description: federation.description,
        logo: federation.logoUrl ?? undefined,
        coverImage: federation.coverImageUrl ?? undefined,
        timezone: federation.timezone,
        established: String(federation.createdAt.getUTCFullYear()),
        status: federation.status,
        verified: federation.verified,
        formatLabel: federation.formatLabel ?? 'Master Liga',
        connectionType: federation.connectionType,
        economyModel: federation.economyModel,
        scheduleCadence: federation.scheduleCadence,
        organizerName: ownerName,
        policy: federation.clubAssignmentPolicy,
      },
      season:
        season && operationsSummary
          ? {
              id: season.id,
              number: season.number,
              name: season.name,
              status: season.status,
              patchLabel: federation.patchUsed,
              currencySymbol,
              isPreDrawnRoster,
              isLiveDraftPending,
              marketStatus,
              operationsSummary,
            }
          : null,
      membership: {
        memberId: currentMember.member.id,
        role: currentMember.member.role,
        status: currentMember.member.status,
        clubId: currentMember.member.clubId,
        bindingOrigin: currentMember.member.bindingOrigin,
        waitlistPosition: currentMember.member.waitlistPosition,
        adminPendingActionsCount,
      },
      viewerClubFinance,
      divisions,
      cups,
      clubs,
      occupancy: {
        totalClubs,
        occupiedClubs,
        vacantClubs,
        occupancyPercent,
      },
      recentAuditLogs: visibleAuditLogs,
    };
  }
}
