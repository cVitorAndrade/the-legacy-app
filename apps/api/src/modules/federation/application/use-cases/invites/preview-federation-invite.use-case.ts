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
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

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

function toSafeMonetaryNumber(value: bigint): number {
  const numeric = Number(value);
  if (!Number.isSafeInteger(numeric)) {
    throw new RangeError(
      `Valor monetário ${value.toString()} excede Number.MAX_SAFE_INTEGER.`,
    );
  }
  return numeric;
}

// Regra: FED-INV-05 — preview seguro sem vazar lista de membros ou elencos privados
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
    private readonly clock: Clock,
  ) {}

  async execute(
    request: PreviewFederationInviteRequest,
  ): Promise<PreviewFederationInviteResponse> {
    const normalizedCode = normalizeInviteCode(request.rawCode);
    if (normalizedCode.length < 4) {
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
      this.findActiveSeasonByFederationUseCase.execute(federation.id),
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

    let targetClubDto: PreviewInviteTargetClubDto | null = null;
    if (invite.targetClubId) {
      const [clubs, competitions, rosterStats] = await Promise.all([
        this.findClubsByIdsUseCase.execute(
          [federation.id],
          [invite.targetClubId],
          activeSeason ? [activeSeason.id] : undefined,
        ),
        activeSeason
          ? this.listSeasonCompetitionsUseCase.execute(
              federation.id,
              activeSeason.id,
            )
          : Promise.resolve([]),
        activeSeason
          ? this.getClubsRosterStatsUseCase.execute(
              [federation.id],
              [invite.targetClubId],
              [activeSeason.id],
            )
          : Promise.resolve(
              new Map() as Awaited<
                ReturnType<GetClubsRosterStatsUseCase['execute']>
              >,
            ),
      ]);

      const club = clubs[0] ?? null;
      if (club) {
        const division = competitions.find(
          (comp) => comp.id === club.divisionCompetitionId,
        );
        const stats = rosterStats.get(club.id);
        targetClubDto = {
          id: club.id,
          name: club.name,
          abbreviation: club.abbreviation,
          logoUrl: club.logoUrl ?? '',
          divisionId: division?.id ?? 'unassigned',
          divisionName: division?.name ?? 'Divisão Principal',
          divisionLevel: division?.divisionLevel ?? 1,
          budget: toSafeMonetaryNumber(club.initialBudget),
          currencySymbol: federation.currencySymbol,
          averageOvr: stats?.averageOvr ?? null,
          squadCount: stats?.squadCount ?? 0,
          isOccupied: targetClubOccupant !== null,
        };
      }
    }

    const effectiveStatus = invite.getEffectiveStatus({
      now,
      targetClubOccupied:
        invite.kind === 'club_locked'
          ? !targetClubDto || targetClubDto.isOccupied
          : false,
    });

    return {
      invite: {
        id: invite.id,
        code: invite.code,
        kind: invite.kind,
        label: invite.label,
        targetRole: invite.targetRole,
        targetClubId: invite.targetClubId,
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
        totalClubs,
        occupiedClubs,
        vacantClubs,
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
