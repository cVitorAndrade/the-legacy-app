import { type TransferWindowRegime } from '@repo/contracts';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6GrowthCurveId,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
  decodePes6GrowthType,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  SharedLoanSalaryPayer,
  SharedOvrReferenceValueTier,
  SharedOvrSalaryTier,
  resolveSharedPlayerMarketValue,
  resolveSharedPlayerPayrollEvaluation,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/pes6/pes6-squad.constants';
import { Pes6GamePlanId } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { SquadGamePlan } from '../../domain/entities/squad-game-plan.entity';
import { SquadTransferListing } from '../../domain/enums/squad.enum';
import { SquadRosterPlayerRecord } from '../../domain/repositories/squad-game-plan.repository';
import {
  SquadGamePlanPlansMap,
  SquadSetPieces364B,
} from '../../domain/types/squad-game-plan.types';
import { SquadClubAuditEntry } from '../ports/squad-federation-read.port';

export type SquadMarketValueBasis = 'ovr_table' | 'acquired_cost' | 'none';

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
  basePlayablePositions: Pes6Position[];
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  baseSpecialSkills: Pes6SpecialSkill[];
  growthType: number | null;
  growthCurveId: Pes6GrowthCurveId;
  growthCurveLabel: string;
  growthCurveShortLabel: string;
  retiringAtSeasonEnd: boolean;
  overall: number;
  baseOverall: number;
  marketValue: number | null;
  acquiredPrice: number;
  salary: number;
  effectivePayrollSalary: number;
  isSalaryPaidByOriginClub: boolean;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  loanFromClubName: string | null;
  transferListing: SquadTransferListing;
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
  auditEntry?: SquadClubAuditEntry | null;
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
    timezone: string;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    isReadOnly: boolean;
    isLiveDraftPending: boolean;
    salariesEnabled: boolean;
    loanSalaryPayer: SharedLoanSalaryPayer;
    ovrReferenceValueEnabled: boolean;
    loansEnabled: boolean;
    windowRegime: TransferWindowRegime;
    hasOpenEmergencyWindow: boolean;
    canListForSale: boolean;
    canListForLoan: boolean;
    trainingEnabled: boolean;
    trainingAllowPositions: boolean;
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
    totalMarketValue: number | null;
    marketValueBasis: SquadMarketValueBasis;
    averageOverall: number;
    averageAge: number;
    startersAverageOverall: number;
    listedForSaleCount: number;
    listedForLoanCount: number;
    onLoanCount: number;
  };
  recentAuditLogs: SquadClubAuditEntry[];
}

export interface SquadOperationsPolicy {
  directProposalsEnabled: boolean;
  loansEnabled: boolean;
  windowRegime: TransferWindowRegime;
  hasOpenEmergencyWindow: boolean;
  trainingEnabled: boolean;
  trainingAllowPositions: boolean;
}

/**
 * Regra: MKT-LOA-01, MKT-TRF-02, TRN-EVO-01 (A10-04, A16-01, A16-07) —
 * extrai política efetiva de operações a partir de `season.operationsConfig`.
 */
export function parseSquadOperationsPolicy(
  operationsConfig: JsonObject | null | undefined,
): SquadOperationsPolicy {
  const cfg = operationsConfig ?? {};
  const directProposalsEnabled = cfg['directProposalsEnabled'] !== false;
  const loansEnabled = directProposalsEnabled && cfg['loansEnabled'] !== false;
  const rawRegime = cfg['windowRegime'];
  const windowRegime: TransferWindowRegime =
    rawRegime === 'always_open' ||
    rawRegime === 'fixed_windows' ||
    rawRegime === 'closed'
      ? rawRegime
      : 'fixed_windows';
  const hasOpenEmergencyWindow = cfg['hasOpenEmergencyWindow'] === true;
  const trainingEnabled = cfg['trainingEnabled'] !== false;
  const trainingAllowPositions =
    trainingEnabled && cfg['trainingAllowPositions'] !== false;

  return {
    directProposalsEnabled,
    loansEnabled,
    windowRegime,
    hasOpenEmergencyWindow,
    trainingEnabled,
    trainingAllowPositions,
  };
}

export interface SerializeSquadPlayerContext {
  isHistoricalSeason: boolean;
  salariesEnabled: boolean;
  loanSalaryPayer: SharedLoanSalaryPayer;
  salaryTiers: readonly SharedOvrSalaryTier[];
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: readonly SharedOvrReferenceValueTier[];
}

export function serializeSquadPlayer(
  record: SquadRosterPlayerRecord,
  context: SerializeSquadPlayerContext,
): SquadPlayerWireDto {
  // Regra: SQD-ELE-03 (A16-04) — em temporada `finished`, utiliza o retrato congelado `closingOverall`/`closingAge`
  const effectiveOverall = context.isHistoricalSeason
    ? (record.closingOverall ?? record.overall)
    : record.overall;
  const effectiveAge = context.isHistoricalSeason
    ? (record.closingAge ?? record.age)
    : record.age;

  // Regra: FIN-VAL-01 (A16-03) — sem tabela hardcoded; `null` quando mercado livre e `acquiredPrice === 0`
  const marketValueBigInt = resolveSharedPlayerMarketValue({
    overall: effectiveOverall,
    acquiredPrice: record.acquiredPrice,
    ovrReferenceValueEnabled: context.ovrReferenceValueEnabled,
    ovrReferenceValueTiers: context.ovrReferenceValueTiers,
  });

  // Regra: FIN-SAL-01 (T03-01) — mesma função pura de domínio usada pelo módulo `finance`
  const payrollEval = resolveSharedPlayerPayrollEvaluation({
    overall: effectiveOverall,
    currentContractSalary: record.salary,
    isOnLoan: record.isOnLoan,
    isLoanedOutByClub: false,
    salariesEnabled: context.salariesEnabled,
    loanSalaryPayer: context.loanSalaryPayer,
    tiers: context.salaryTiers,
  });

  const decodedGrowth = decodePes6GrowthType(record.growthType);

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
    age: effectiveAge,
    heightCm: record.heightCm,
    weightKg: record.weightKg,
    preferredFoot: record.preferredFoot,
    favouredSide: record.favouredSide,
    injuryTolerance: record.injuryTolerance,
    registeredPosition: record.registeredPosition,
    playablePositions: [...record.playablePositions],
    basePlayablePositions:
      record.basePlayablePositions.length > 0
        ? [...record.basePlayablePositions]
        : [...record.playablePositions],
    attributes99: { ...record.attributes99 },
    baseAttributes99: { ...record.baseAttributes99 },
    attributes8: { ...record.attributes8 },
    baseAttributes8: { ...record.baseAttributes8 },
    specialSkills: [...record.specialSkills],
    baseSpecialSkills: [...record.baseSpecialSkills],
    growthType: record.growthType,
    growthCurveId: decodedGrowth.curveId,
    growthCurveLabel: decodedGrowth.labelPtBr,
    growthCurveShortLabel: decodedGrowth.shortLabelPtBr,
    retiringAtSeasonEnd: record.retiringAtSeasonEnd,
    overall: effectiveOverall,
    baseOverall: record.baseOverall,
    marketValue:
      marketValueBigInt !== null
        ? bigIntToSafeMonetaryNumber(marketValueBigInt)
        : null,
    acquiredPrice: bigIntToSafeMonetaryNumber(record.acquiredPrice),
    salary: bigIntToSafeMonetaryNumber(payrollEval.contractSalaryPerRound),
    effectivePayrollSalary: bigIntToSafeMonetaryNumber(payrollEval.roundSalary),
    isSalaryPaidByOriginClub:
      record.isOnLoan && context.loanSalaryPayer === 'origin_club',
    isPreAllocated: record.isPreAllocated,
    isOnLoan: record.isOnLoan,
    loanFromClubId: record.loanFromClubId,
    loanFromClubName: record.loanFromClubName,
    transferListing: record.transferListing,
    closingOverall: record.closingOverall,
    closingAge: record.closingAge,
    isRetired: record.isRetired,
  };
}

export function serializeSquadGamePlan(
  plan: SquadGamePlan,
  auditEntry?: SquadClubAuditEntry | null,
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
    ...(auditEntry !== undefined ? { auditEntry } : {}),
  };
}
