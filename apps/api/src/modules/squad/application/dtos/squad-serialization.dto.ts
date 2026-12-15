import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  bigIntToSafeMonetaryNumber,
  estimatePlayerReferenceValue,
} from 'src/shared/domain/pes6/pes6-squad.constants';
import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Pes6GamePlanId } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { SquadGamePlan } from '../../domain/entities/squad-game-plan.entity';
import { SquadTransferListing } from '../../domain/enums/squad.enum';
import { SquadRosterPlayerRecord } from '../../domain/repositories/squad-game-plan.repository';
import {
  SquadGamePlanPlansMap,
  SquadSetPieces364B,
} from '../../domain/types/squad-game-plan.types';
import { SquadClubAuditEntry } from '../ports/squad-federation-read.port';

export interface SquadPlayerWireDto {
  clubPlayerId: string;
  id: string;
  optPlayerId: number | null;
  optSlotIndex: number | null;
  shirtNumber: number;
  name: string;
  shirtName: string | null;
  originalClubName: string | null;
  nationality: string;
  nationalityCode: number | null;
  age: number;
  heightCm: number | null;
  weightKg: number | null;
  preferredFoot: Pes6PreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  baseSpecialSkills: Pes6SpecialSkill[];
  overall: number;
  baseOverall: number;
  marketValue: number;
  acquiredPrice: number;
  salary: number;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  loanFromClubName: string | null;
  transferListing: SquadTransferListing;
  releaseClause: number | null;
  closingOverall: number | null;
  closingAge: number | null;
  isRetired: boolean;
}

export interface SquadGamePlanWireDto {
  id: string;
  clubId: string;
  seasonId: string;
  activePlanId: Pes6GamePlanId;
  starterPlayerIds: string[];
  setPieces: SquadSetPieces364B;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  strategyAuto: boolean;
  plans: SquadGamePlanPlansMap;
  version: number;
  updatedAtIso: string;
}

export interface SquadClubSelectorItemDto {
  id: string;
  name: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  divisionId: string | null;
  divisionName: string;
  divisionLevel: number;
  managerName: string | null;
  managerUsername: string | null;
  isMine: boolean;
}

export interface GetClubSquadResponseDto {
  federation: {
    id: string;
    name: string;
    slug: string;
    currencySymbol: string;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    isReadOnly: boolean;
    isLiveDraftPending: boolean;
    salariesEnabled: boolean;
  };
  seasons: Array<{
    id: string;
    number: number;
    name: string;
    status: string;
  }>;
  viewer: {
    role: FederationMemberRole;
    clubId: string | null;
    canEdit: boolean;
  };
  club: {
    id: string;
    optClubIndex: number | null;
    name: string;
    abbreviation: string;
    primaryColor: string;
    secondaryColor: string;
    logoUrl: string | null;
    divisionId: string | null;
    divisionName: string;
    divisionLevel: number;
    isEconomyFrozen: boolean;
    managerUserId: string | null;
    managerName: string | null;
    managerUsername: string | null;
  };
  clubs: SquadClubSelectorItemDto[];
  isRosterMasked: boolean;
  roster: SquadPlayerWireDto[];
  gamePlan: SquadGamePlanWireDto | null;
  summary: {
    rosterCount: number;
    maxRosterSize: number;
    totalPayrollPerRound: number;
    totalMarketValue: number;
    averageOverall: number;
    averageAge: number;
    startersAverageOverall: number;
    listedForSaleCount: number;
    listedForLoanCount: number;
    onLoanCount: number;
  };
  recentAuditLogs: SquadClubAuditEntry[];
}

export function resolveSquadPlayerMarketValue(
  record: Pick<SquadRosterPlayerRecord, 'acquiredPrice' | 'overall'>,
): bigint {
  return record.acquiredPrice > 0n
    ? record.acquiredPrice
    : estimatePlayerReferenceValue(record.overall);
}

export function serializeSquadPlayer(
  record: SquadRosterPlayerRecord,
): SquadPlayerWireDto {
  const marketValue = resolveSquadPlayerMarketValue(record);
  return {
    clubPlayerId: record.clubPlayerId,
    id: record.playerId,
    optPlayerId: record.optPlayerId,
    optSlotIndex: record.optSlotIndex,
    shirtNumber: record.shirtNumber,
    name: record.name,
    shirtName: record.shirtName,
    originalClubName: record.originalClubName,
    nationality: record.nationality,
    nationalityCode: record.nationalityCode,
    age: record.age,
    heightCm: record.heightCm,
    weightKg: record.weightKg,
    preferredFoot: record.preferredFoot,
    favouredSide: record.favouredSide,
    injuryTolerance: record.injuryTolerance,
    registeredPosition: record.registeredPosition,
    playablePositions: [...record.playablePositions],
    attributes99: { ...record.attributes99 },
    baseAttributes99: { ...record.baseAttributes99 },
    attributes8: { ...record.attributes8 },
    baseAttributes8: { ...record.baseAttributes8 },
    specialSkills: [...record.specialSkills],
    baseSpecialSkills: [...record.baseSpecialSkills],
    overall: record.overall,
    baseOverall: record.baseOverall,
    marketValue: bigIntToSafeMonetaryNumber(marketValue),
    acquiredPrice: bigIntToSafeMonetaryNumber(record.acquiredPrice),
    salary: bigIntToSafeMonetaryNumber(record.salary),
    isPreAllocated: record.isPreAllocated,
    isOnLoan: record.isOnLoan,
    loanFromClubId: record.loanFromClubId,
    loanFromClubName: record.loanFromClubName,
    transferListing: record.transferListing,
    releaseClause:
      record.releaseClause !== null
        ? bigIntToSafeMonetaryNumber(record.releaseClause)
        : null,
    closingOverall: record.closingOverall,
    closingAge: record.closingAge,
    isRetired: record.isRetired,
  };
}

export function serializeSquadGamePlan(
  plan: SquadGamePlan,
): SquadGamePlanWireDto {
  return {
    id: plan.id,
    clubId: plan.clubId,
    seasonId: plan.seasonId,
    activePlanId: plan.activePlanId,
    starterPlayerIds: [...plan.starterPlayerIds],
    setPieces: plan.setPieces,
    quickStrategies: plan.quickStrategies,
    cbOverlapStarterIndex: plan.cbOverlapStarterIndex,
    strategyAuto: plan.strategyAuto,
    plans: plan.plans,
    version: plan.version,
    updatedAtIso: plan.updatedAt.toISOString(),
  };
}
