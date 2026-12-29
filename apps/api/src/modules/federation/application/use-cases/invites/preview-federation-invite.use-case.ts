import { Injectable } from '@nestjs/common';
import {
  CountClubsBySeasonsUseCase,
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { InviteNotFoundError } from 'src/modules/federation/application/errors/federation-invite.errors';
import { FederationInviteEffectiveStatus } from 'src/modules/federation/domain/entities/federation-invite.entity';
import {
  ClubAssignmentPolicy,
  FederationInviteKind,
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { normalizeInviteCode } from 'src/modules/federation/domain/services/invite-code.service';
import {
  canViewerSeeOnboardingClubBudget,
  resolveSeasonBalanceVisibility,
} from 'src/modules/federation/domain/services/onboarding-club-visibility.policy';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

const MIN_INVITE_CODE_LENGTH = 6;

export interface PreviewFederationInviteRequest {
  rawCode: string;
  viewerUserId: string;
}

export interface PreviewInviteTargetClubDto {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  budget: number;
  isBudgetMasked: boolean;
  currencySymbol: string;
  averageOvr: number | null;
  squadCount: number;
  isOccupied: boolean;
}

export interface PreviewFederationInviteResponse {
  invite: {
    id: string;
    code: string;
    kind: FederationInviteKind;
    label: string;
    targetRole: FederationMemberRole;
    targetClubId: string | null;
    targetClubName: string | null;
    maxUses: number | null;
    usedCount: number;
    effectiveStatus: FederationInviteEffectiveStatus;
    expiresAtIso: string | null;
    revokedAtIso: string | null;
    revokedBy: string | null;
    createdAtIso: string;
    createdBy: string;
    version: number;
  };
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    patchLabel: string;
    seasonLabel: string;
    organizerName: string;
    policy: ClubAssignmentPolicy;
    totalClubs: number;
    occupiedClubs: number;
    vacantClubs: number;
  };
  targetClub: PreviewInviteTargetClubDto | null;
  viewer: {
    isMember: boolean;
    memberRole: FederationMemberRole | null;
    currentClubId: string | null;
    alreadyRedeemed: boolean;
  };
  nowIso: string;
}

// Regra: FED-INV-02, FED-INV-05, FED-MEM-02, FIN-AUT-01 (A12-02, A12-09, A12-17)
@Injectable()
export class PreviewFederationInviteUseCase {
  constructor(
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly countClubsBySeasonsUseCase: CountClubsBySeasonsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: PreviewFederationInviteRequest,
  ): Promise<PreviewFederationInviteResponse> {
    const normalizedCode = normalizeInviteCode(request.rawCode);
    if (normalizedCode.length < MIN_INVITE_CODE_LENGTH) {
      throw new InviteNotFoundError();
    }

    const record =
      await this.federationInviteRepository.findByCodeWithDetails(
        normalizedCode,
      );
    if (!record) {
      throw new InviteNotFoundError();
    }

    const { invite } = record;
    const federationRecord = await this.federationRepository.findByIdWithOwner(
      invite.federationId,
    );
    if (!federationRecord) {
      throw new InviteNotFoundError();
    }

    const { federation, ownerName } = federationRecord;
    const now = this.clock.now();

    const [
      activeSeason,
      occupiedMap,
      viewerMember,
      alreadyRedeemed,
      targetClubOccupant,
    ] = await Promise.all([
      this.findActiveSeasonByFederationUseCase.execute(federation.id, {
        includeFinished: true,
      }),
      this.federationMemberRepository.countOccupiedClubsByFederationIds([
        federation.id,
      ]),
      this.federationMemberRepository.findByUserAndFederation(
        request.viewerUserId,
        federation.id,
      ),
      this.federationInviteRepository.hasUserRedeemedInvite(
        invite.id,
        request.viewerUserId,
      ),
      invite.targetClubId
        ? this.federationMemberRepository.findByClubId(
            federation.id,
            invite.targetClubId,
          )
        : Promise.resolve(null),
    ]);

    const totalClubsMap = activeSeason
      ? await this.countClubsBySeasonsUseCase.execute(
          [federation.id],
          [activeSeason.id],
        )
      : new Map<string, number>();

    const totalClubs = activeSeason
      ? (totalClubsMap.get(activeSeason.id) ?? 0)
      : 0;
    const occupiedClubs = occupiedMap.get(federation.id) ?? 0;
    const vacantClubs = Math.max(0, totalClubs - occupiedClubs);

    // Resolve existência do clube alvo para calcular effectiveStatus com precisão
    let targetClubRaw:
      | Awaited<ReturnType<FindClubsByIdsUseCase['execute']>>[number]
      | null = null;
    if (invite.targetClubId && activeSeason) {
      const clubs = await this.findClubsByIdsUseCase.execute(
        [federation.id],
        [invite.targetClubId],
        [activeSeason.id],
      );
      targetClubRaw = clubs[0] ?? null;
    }

    const isTargetClubOccupied =
      invite.kind === 'club_locked'
        ? !targetClubRaw || targetClubOccupant !== null
        : false;

    const effectiveStatus = invite.getEffectiveStatus({
      now,
      targetClubOccupied: isTargetClubOccupied,
    });

    // Regra: FED-INV-05 (A12-02) — convites inativos (revoked/expired/exhausted/club_occupied)
    // nunca expõem targetClub nem métricas sensíveis do elenco/orçamento.
    let targetClubDto: PreviewInviteTargetClubDto | null = null;
    if (
      effectiveStatus === 'active' &&
      invite.targetClubId &&
      targetClubRaw &&
      activeSeason
    ) {
      const [competitions, rosterStats, clubAccountsById] = await Promise.all([
        this.listSeasonCompetitionsUseCase.execute(
          federation.id,
          activeSeason.id,
        ),
        this.getClubsRosterStatsUseCase.execute(
          [federation.id],
          [targetClubRaw.id],
          [activeSeason.id],
        ),
        this.listFederationClubAccountsUseCase.execute(federation.id),
      ]);

      const division = competitions.find(
        (comp) => comp.id === targetClubRaw.divisionCompetitionId,
      );
      const stats = rosterStats.get(targetClubRaw.id);
      const isPreDrawnRoster = deriveIsPreDrawnRoster(activeSeason);
      const balanceVisibility = resolveSeasonBalanceVisibility(activeSeason);

      // Regra: FED-MEM-02, FED-INV-02 (A12-02 Decisão #4b) — aplica máscara em preview de club_locked
      const maskRoster = shouldMaskClubRoster({
        hidePreDrawnRoster: federation.clubAssignmentPolicy.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: federation.clubAssignmentPolicy.mode,
        viewerRole: viewerMember?.role ?? null,
        viewerClubId: viewerMember?.clubId ?? null,
        clubId: targetClubRaw.id,
        isOccupied: targetClubOccupant !== null,
      });

      // Regra: FIN-AUT-01 (A12-09) — saldo vivo do ledger sob política de visibilidade
      const financialAccount = clubAccountsById.get(targetClubRaw.id) ?? null;
      const liveBalance =
        financialAccount?.accountingBalance ?? targetClubRaw.initialBudget;
      const canSeeBalance = canViewerSeeOnboardingClubBudget({
        balanceVisibility,
        viewerRole: viewerMember?.role ?? null,
        viewerClubId: viewerMember?.clubId ?? null,
        targetClubId: targetClubRaw.id,
        isOccupied: targetClubOccupant !== null,
      });

      targetClubDto = {
        id: targetClubRaw.id,
        name: targetClubRaw.name,
        abbreviation: targetClubRaw.abbreviation,
        logoUrl: targetClubRaw.logoUrl ?? '',
        divisionId: division?.id ?? 'unassigned',
        divisionName: division?.name ?? 'Divisão Principal',
        divisionLevel: division?.divisionLevel ?? 1,
        budget: canSeeBalance ? bigIntToSafeMonetaryNumber(liveBalance) : 0,
        isBudgetMasked: !canSeeBalance,
        currencySymbol: federation.currencySymbol,
        averageOvr: maskRoster ? null : (stats?.averageOvr ?? null),
        squadCount: stats?.squadCount ?? 0,
        isOccupied: targetClubOccupant !== null,
      };
    }

    // Regra: PLT-TEN-02 / FED-INV-05 — convite inativo de federação privada não vaza métricas de ocupação para não-membro
    const hidePrivateOccupancy =
      effectiveStatus !== 'active' &&
      federation.visibility === 'private' &&
      viewerMember === null;

    return {
      invite: {
        id: invite.id,
        code: invite.code,
        kind: invite.kind,
        label: invite.label,
        targetRole: invite.targetRole,
        targetClubId: effectiveStatus === 'active' ? invite.targetClubId : null,
        targetClubName: targetClubDto?.name ?? null,
        maxUses: invite.maxUses,
        usedCount: invite.usedCount,
        effectiveStatus,
        expiresAtIso: invite.expiresAt ? invite.expiresAt.toISOString() : null,
        revokedAtIso: invite.revokedAt ? invite.revokedAt.toISOString() : null,
        revokedBy: record.revokedByName,
        createdAtIso: invite.createdAt.toISOString(),
        createdBy: record.createdByName,
        version: invite.version,
      },
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        logo: federation.logoUrl ?? undefined,
        patchLabel: federation.patchUsed,
        seasonLabel: activeSeason?.name ?? 'Temporada 01',
        organizerName: ownerName,
        policy: federation.clubAssignmentPolicy,
        totalClubs: hidePrivateOccupancy ? 0 : totalClubs,
        occupiedClubs: hidePrivateOccupancy ? 0 : occupiedClubs,
        vacantClubs: hidePrivateOccupancy ? 0 : vacantClubs,
      },
      targetClub: targetClubDto,
      viewer: {
        isMember: viewerMember !== null,
        memberRole: viewerMember?.role ?? null,
        currentClubId: viewerMember?.clubId ?? null,
        alreadyRedeemed,
      },
      nowIso: now.toISOString(),
    };
  }
}
