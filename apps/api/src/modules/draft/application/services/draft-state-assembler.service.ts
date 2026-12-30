import { Injectable } from '@nestjs/common';
import {
  DEFAULT_FEDERATION_TIMEZONE,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MAX_OVR,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OVR,
  SALARY_CAP_EXCEED_ACTIONS,
  type OvrReferenceValueTier,
  type OvrSalaryTier,
  type SalaryCapExceedAction,
} from '@repo/contracts';
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_DRAFT_SEED,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_OVR_SPREAD_TENTHS,
  MAX_PICK_TIMER_SECONDS,
  MAX_POST_DEPLOY_REROLLS,
  MAX_SQUAD_PLAYERS,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_OVR_SPREAD_TENTHS,
  MIN_PICK_TIMER_SECONDS,
  MIN_POST_DEPLOY_REROLLS,
  MIN_SQUAD_PLAYERS,
  buildDraftTurnSchedule,
  checkOpeningAuctionFinancialFeasibility,
  computeDraftSnapshotFingerprint,
  getTotalTargetPlayers,
  resolveClubOrder,
  resolveDraftPositionCategory,
  resolveRoomOpeningBidPolicy,
  type DraftClub,
  type DraftClubOrderMode,
  type DraftConfig,
  type DraftDivisionContext,
  type DraftDivisionPriority,
  type DraftMode,
  type DraftOpeningAuctionLot,
  type DraftOverallRule,
  type DraftPickRecord,
  type DraftPickSource,
  type DraftPlayer,
  type DraftPositionCounts,
  type DraftPreAllocation,
  type DraftRoomAuditAction,
  type DraftRoomAuditEntry,
  type DraftRoomClub,
  type DraftRoomConfigSnapshot,
  type DraftRoomState,
  type DraftSetupContext,
  type DraftSurplusPolicy,
  type DraftTimeoutPolicy,
  type OpeningAuctionFinancialFeasibilityResult,
  type OpeningBidMode,
  type PositionCategory,
} from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  parseSharedOvrReferenceValueTiers,
  parseSharedOvrSalaryTiers,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/pes6/pes6-squad.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { DraftSession } from '../../domain/entities/draft-session.entity';
import {
  DRAFT_MODES,
  DraftSessionMode,
  canUserControlDraftRoom,
} from '../../domain/enums/draft.enum';
import {
  DraftAuctionBidPersistedRecord,
  DraftAuctionLotPersistedRecord,
  DraftPickPersistedRecord,
  DraftRoomEventPersistedRecord,
  DraftShortlistPersistedRecord,
} from '../../domain/repositories/draft-room.repository';
import { DraftRoomResponseDto } from '../dtos/draft-wire.dto';
import {
  DraftFederationClubContext,
  DraftFederationContext,
  DraftFederationPlayerContext,
} from '../ports/draft-federation-context.port';

const VALID_MODES = new Set<string>(DRAFT_MODES);
const VALID_ORDER_MODES = new Set<string>([
  'random_seed',
  'manual',
  'by_division',
]);
const VALID_DIV_PRIORITIES = new Set<string>(['lower_first', 'top_first']);
const VALID_TIMEOUT_POLICIES = new Set<string>([
  'auto_pick_best_fit',
  'auto_pick_random_fit',
]);
const VALID_SURPLUS_POLICIES = new Set<string>(['free_agents', 'admin_pool']);
const VALID_WINDOW_REGIMES = new Set<string>([
  'always_open',
  'fixed_windows',
  'closed',
]);
const VALID_SALARY_CAP_ACTIONS = new Set<string>(SALARY_CAP_EXCEED_ACTIONS);
const MAX_SECTOR_QUOTA = MAX_SQUAD_PLAYERS - 3; // 29 (mínimo 1 nos outros 3 setores)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readInt(
  obj: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const val = obj[key];
  if (
    typeof val === 'number' &&
    Number.isSafeInteger(val) &&
    val >= min &&
    val <= max
  ) {
    return val;
  }
  return fallback;
}

function readBool(
  obj: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  return typeof obj[key] === 'boolean' ? obj[key] : fallback;
}

function readString(
  obj: Record<string, unknown>,
  key: string,
  fallback: string,
): string {
  const val = obj[key];
  return typeof val === 'string' && val.trim().length > 0
    ? val.trim()
    : fallback;
}

export interface ParsedSeasonDraftSetup {
  mode: DraftSessionMode;
  seed: string;
  clubOrderMode: DraftClubOrderMode;
  divisionPriority: DraftDivisionPriority;
  manualClubOrder: string[];
  positionCounts: DraftPositionCounts;
  overallRules: DraftOverallRule[];
  balanceOvrEnabled: boolean;
  maxOvrSpreadTenths: number;
  pickTimerSeconds: number;
  timeoutPolicy: DraftTimeoutPolicy;
  surplusPolicy: DraftSurplusPolicy;
  allowPostDeployReroll: boolean;
  maxPostDeployRerolls: number;
  marketWindowRegime: 'always_open' | 'fixed_windows' | 'closed';
  openingBidByOvrReference: boolean;
  openingBidMode: OpeningBidMode;
  fixedOpeningBid: number;
  openingBidOvrPercent: number;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: OvrReferenceValueTier[];
  salariesEnabled: boolean;
  ovrSalaryTiers: OvrSalaryTier[];
  salaryCapEnabled: boolean;
  salaryCapAmount: number | null;
  salaryCapExceedAction: SalaryCapExceedAction;
  minBidIncrement: number;
  minReservePerRemainingSlot: number;
  auctionLotTimerSeconds: number;
  auctionAntiSnipingWindowSec: number;
  auctionAntiSnipingExtensionSec: number;
}

@Injectable()
export class DraftStateAssemblerService {
  parseSeasonDraftSetup(
    context: DraftFederationContext,
  ): ParsedSeasonDraftSetup {
    const setupCfg: JsonObject = context.season.setupConfig;
    const draftCfg: JsonObject = context.season.draftConfig;

    const rawCounts = isRecord(setupCfg['positionCounts'])
      ? setupCfg['positionCounts']
      : {};
    // Regra: DRF-QUO-01 / SQD-ELE-01 (A14-04, T01-03) — aceita 1..29 por setor (>= 1 por setor, soma 11..32)
    const positionCounts: DraftPositionCounts = {
      goalkeepers: readInt(rawCounts, 'goalkeepers', 2, 1, MAX_SECTOR_QUOTA),
      defenders: readInt(rawCounts, 'defenders', 6, 1, MAX_SECTOR_QUOTA),
      midfielders: readInt(rawCounts, 'midfielders', 6, 1, MAX_SECTOR_QUOTA),
      forwards: readInt(rawCounts, 'forwards', 4, 1, MAX_SECTOR_QUOTA),
    };
    // Garante que a soma de cotas não exceda 32 atletas do PES 6 mantendo >= 1 por setor
    let excess = getTotalTargetPlayers(positionCounts) - MAX_SQUAD_PLAYERS;
    if (excess > 0) {
      const trimKeys: Array<keyof DraftPositionCounts> = [
        'midfielders',
        'defenders',
        'forwards',
        'goalkeepers',
      ];
      for (const key of trimKeys) {
        if (excess <= 0) break;
        const reducible = Math.max(0, positionCounts[key] - 1);
        const delta = Math.min(reducible, excess);
        positionCounts[key] -= delta;
        excess -= delta;
      }
    }
    // Regra: DRF-QUO-01 / SQD-TAC-01 (T01-03) — garante piso mínimo de 11 atletas por elenco
    let deficit = MIN_SQUAD_PLAYERS - getTotalTargetPlayers(positionCounts);
    if (deficit > 0) {
      const padKeys: Array<keyof DraftPositionCounts> = [
        'defenders',
        'midfielders',
        'forwards',
        'goalkeepers',
      ];
      let cursor = 0;
      while (deficit > 0) {
        const key = padKeys[cursor % padKeys.length];
        if (positionCounts[key] < MAX_SECTOR_QUOTA) {
          positionCounts[key] += 1;
          deficit -= 1;
        }
        cursor += 1;
      }
    }

    const totalTargetPlayers = getTotalTargetPlayers(positionCounts);
    const rawOverallRules = Array.isArray(setupCfg['overallRules'])
      ? setupCfg['overallRules']
      : [];
    const overallRules: DraftOverallRule[] = [];
    const seenOverallRuleIds = new Set<string>();
    let remainingOverallQuota = totalTargetPlayers;
    for (let i = 0; i < rawOverallRules.length; i += 1) {
      if (remainingOverallQuota <= 0) break;
      const item = rawOverallRules[i];
      if (!isRecord(item) || !isRecord(item['range'])) continue;
      // Regra: SQD-OVR-01, DRF-OVR-01, T01-03 (A14-04) — faixa estrita 1..99 sem reescrita silenciosa
      const rawMin = item['range']['min'];
      const rawMax = item['range']['max'];
      if (
        typeof rawMin !== 'number' ||
        typeof rawMax !== 'number' ||
        !Number.isSafeInteger(rawMin) ||
        !Number.isSafeInteger(rawMax) ||
        rawMin < MIN_OVR ||
        rawMax > MAX_OVR ||
        rawMin > rawMax
      ) {
        continue;
      }
      const rawQuantity = item['quantity'];
      if (
        typeof rawQuantity !== 'number' ||
        !Number.isSafeInteger(rawQuantity) ||
        rawQuantity < 1 ||
        rawQuantity > MAX_SQUAD_PLAYERS
      ) {
        continue;
      }
      // Regra: DRF-OVR-01 — descarta faixas sobrepostas em JSONB legado corrompido
      const overlapsExisting = overallRules.some(
        (existing) =>
          rawMin <= existing.range.max && existing.range.min <= rawMax,
      );
      if (overlapsExisting) continue;
      const quantity = Math.min(rawQuantity, remainingOverallQuota);
      if (quantity <= 0) continue;
      const id = readString(item, 'id', `ovr-rule-${i + 1}`);
      if (seenOverallRuleIds.has(id)) continue;
      seenOverallRuleIds.add(id);
      overallRules.push({ id, range: { min: rawMin, max: rawMax }, quantity });
      remainingOverallQuota -= quantity;
    }

    const rawMode = draftCfg['draftMode'];
    const mode: DraftSessionMode =
      typeof rawMode === 'string' && VALID_MODES.has(rawMode)
        ? (rawMode as DraftSessionMode)
        : 'snake';

    const rawOrderMode = draftCfg['clubOrderMode'];
    const clubOrderMode: DraftClubOrderMode =
      typeof rawOrderMode === 'string' && VALID_ORDER_MODES.has(rawOrderMode)
        ? (rawOrderMode as DraftClubOrderMode)
        : 'random_seed';

    const rawDivPriority = draftCfg['divisionPriority'];
    const divisionPriority: DraftDivisionPriority =
      typeof rawDivPriority === 'string' &&
      VALID_DIV_PRIORITIES.has(rawDivPriority)
        ? (rawDivPriority as DraftDivisionPriority)
        : 'lower_first';

    const rawTimeoutPolicy = draftCfg['timeoutPolicy'];
    const timeoutPolicy: DraftTimeoutPolicy =
      typeof rawTimeoutPolicy === 'string' &&
      VALID_TIMEOUT_POLICIES.has(rawTimeoutPolicy)
        ? (rawTimeoutPolicy as DraftTimeoutPolicy)
        : 'auto_pick_best_fit';

    const rawSurplusPolicy = draftCfg['surplusPolicy'];
    const surplusPolicy: DraftSurplusPolicy =
      typeof rawSurplusPolicy === 'string' &&
      VALID_SURPLUS_POLICIES.has(rawSurplusPolicy)
        ? (rawSurplusPolicy as DraftSurplusPolicy)
        : rawSurplusPolicy === 'auction_pool' || rawSurplusPolicy === 'excluded'
          ? 'admin_pool'
          : 'free_agents';

    // Regra: MKT-TRF-02 (T03-07) — lê regime real de janelas em Season.operationsConfig
    const operationsCfg: JsonObject = context.season.operationsConfig;
    const rawWindowRegime =
      operationsCfg['windowRegime'] ?? operationsCfg['marketWindowRegime'];
    const marketWindowRegime: 'always_open' | 'fixed_windows' | 'closed' =
      typeof rawWindowRegime === 'string' &&
      VALID_WINDOW_REGIMES.has(rawWindowRegime)
        ? (rawWindowRegime as 'always_open' | 'fixed_windows' | 'closed')
        : 'always_open';

    // Mapeia manualClubOrder do Wizard (que pode conter optClubIndex em string ou UUID real) -> clubId real
    const clubIdByOptIndex = new Map<string, string>();
    const validClubIds = new Set<string>();
    for (const club of context.clubs) {
      validClubIds.add(club.clubId);
      if (club.optClubIndex !== null) {
        clubIdByOptIndex.set(String(club.optClubIndex), club.clubId);
      }
    }

    const rawManualOrder = Array.isArray(draftCfg['manualClubOrder'])
      ? draftCfg['manualClubOrder']
      : [];
    const manualClubOrder: string[] = [];
    const seenOrder = new Set<string>();
    for (const item of rawManualOrder) {
      if (typeof item !== 'string') continue;
      const mapped = validClubIds.has(item)
        ? item
        : (clubIdByOptIndex.get(item) ?? null);
      if (mapped && !seenOrder.has(mapped)) {
        seenOrder.add(mapped);
        manualClubOrder.push(mapped);
      }
    }

    // Regra: FIN-VAL-01, DRF-FIN-01 (A14-01) — reutiliza parser canônico compartilhado sem fallback hardcoded
    const financesCfg: JsonObject = context.season.financesConfig;
    const ovrReferenceValueTiers: OvrReferenceValueTier[] =
      parseSharedOvrReferenceValueTiers(financesCfg)
        .filter(
          (tier) =>
            tier.referenceValue <= BigInt(MAX_MONETARY_ENTRY_AMOUNT_NUMBER),
        )
        .map((tier) => ({
          id: tier.id,
          minOverall: tier.minOverall,
          maxOverall: tier.maxOverall,
          referenceValue: bigIntToSafeMonetaryNumber(tier.referenceValue),
        }));
    const ovrReferenceValueEnabled =
      readBool(financesCfg, 'ovrReferenceValueEnabled', false) &&
      ovrReferenceValueTiers.length > 0;
    const rawOpeningBidMode = draftCfg['openingBidMode'];
    const legacyOpeningBidFlag = readBool(
      draftCfg,
      'openingBidByOvrReference',
      false,
    );
    const openingBidMode: OpeningBidMode =
      ovrReferenceValueEnabled &&
      (rawOpeningBidMode === 'ovr_reference_pct' ||
        (rawOpeningBidMode === undefined && legacyOpeningBidFlag))
        ? 'ovr_reference_pct'
        : 'fixed';
    const openingBidByOvrReference = openingBidMode === 'ovr_reference_pct';
    // Regra: fonte-unica-de-regras, FIN-LED-03, DRF-FIN-01 — usa limites canônicos de `@repo/contracts`
    // e lê `fixedOpeningBid` antes de `minReservePerRemainingSlot` (alinhado ao DeployManifest)
    const fixedOpeningBid = readInt(
      draftCfg,
      'fixedOpeningBid',
      DEFAULT_FIXED_OPENING_BID,
      1,
      MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
    );
    const minReservePerRemainingSlot = readInt(
      draftCfg,
      'minReservePerRemainingSlot',
      fixedOpeningBid,
      1,
      MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
    );
    const openingBidOvrPercent = readInt(
      draftCfg,
      'openingBidOvrPercent',
      DEFAULT_OPENING_BID_OVR_PERCENT,
      MIN_OPENING_BID_OVR_PERCENT,
      MAX_OPENING_BID_OVR_PERCENT,
    );

    // Regra: FIN-SAL-01 / FIN-CAP-01 / AUC-BID-04 (A14-02) — carrega régua salarial e teto salarial global
    const salariesEnabled = financesCfg['salariesEnabled'] !== false;
    const ovrSalaryTiers: OvrSalaryTier[] = parseSharedOvrSalaryTiers(
      financesCfg,
    ).map((tier) => ({
      id: tier.id,
      minOverall: tier.minOverall,
      maxOverall: tier.maxOverall,
      salaryPerRound: bigIntToSafeMonetaryNumber(tier.salaryPerRound),
    }));
    const rawSalaryCapEnabled = readBool(
      financesCfg,
      'salaryCapEnabled',
      false,
    );
    const rawSalaryCapAmount = financesCfg['salaryCapAmount'];
    let parsedSalaryCapAmount: number | null = null;
    if (
      typeof rawSalaryCapAmount === 'number' &&
      Number.isSafeInteger(rawSalaryCapAmount) &&
      rawSalaryCapAmount > 0 &&
      rawSalaryCapAmount <= MAX_MONETARY_ENTRY_AMOUNT_NUMBER
    ) {
      parsedSalaryCapAmount = rawSalaryCapAmount;
    } else if (
      typeof rawSalaryCapAmount === 'string' &&
      /^\d+$/.test(rawSalaryCapAmount.trim())
    ) {
      const asBigInt = BigInt(rawSalaryCapAmount.trim());
      if (asBigInt > 0n) {
        const asNumber = bigIntToSafeMonetaryNumber(asBigInt);
        if (asNumber <= MAX_MONETARY_ENTRY_AMOUNT_NUMBER) {
          parsedSalaryCapAmount = asNumber;
        }
      }
    }
    const salaryCapEnabled =
      salariesEnabled && rawSalaryCapEnabled && parsedSalaryCapAmount !== null;
    const salaryCapAmount = salaryCapEnabled ? parsedSalaryCapAmount : null;
    const rawCapAction = financesCfg['salaryCapExceedAction'];
    const salaryCapExceedAction: SalaryCapExceedAction =
      typeof rawCapAction === 'string' &&
      VALID_SALARY_CAP_ACTIONS.has(rawCapAction)
        ? (rawCapAction as SalaryCapExceedAction)
        : 'fine';

    return {
      mode,
      seed: readString(draftCfg, 'seed', DEFAULT_DRAFT_SEED),
      clubOrderMode,
      divisionPriority,
      manualClubOrder,
      positionCounts,
      overallRules,
      balanceOvrEnabled: readBool(draftCfg, 'balanceOvrEnabled', true),
      maxOvrSpreadTenths: readInt(
        draftCfg,
        'maxOvrSpreadTenths',
        15,
        MIN_OVR_SPREAD_TENTHS,
        MAX_OVR_SPREAD_TENTHS,
      ),
      pickTimerSeconds: readInt(
        draftCfg,
        'pickTimerSeconds',
        120,
        MIN_PICK_TIMER_SECONDS,
        MAX_PICK_TIMER_SECONDS,
      ),
      timeoutPolicy,
      surplusPolicy,
      allowPostDeployReroll: readBool(draftCfg, 'allowPostDeployReroll', true),
      maxPostDeployRerolls: readInt(
        draftCfg,
        'maxPostDeployRerolls',
        2,
        MIN_POST_DEPLOY_REROLLS,
        MAX_POST_DEPLOY_REROLLS,
      ),
      marketWindowRegime,
      openingBidByOvrReference,
      openingBidMode,
      fixedOpeningBid,
      openingBidOvrPercent,
      ovrReferenceValueEnabled,
      ovrReferenceValueTiers,
      salariesEnabled,
      ovrSalaryTiers,
      salaryCapEnabled,
      salaryCapAmount,
      salaryCapExceedAction,
      minBidIncrement: readInt(
        draftCfg,
        'minBidIncrement',
        DEFAULT_MIN_BID_INCREMENT,
        1,
        MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
      ),
      minReservePerRemainingSlot,
      auctionLotTimerSeconds: readInt(
        draftCfg,
        'auctionLotTimerSeconds',
        DEFAULT_AUCTION_LOT_TIMER_SECONDS,
        MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
        MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
      ),
      auctionAntiSnipingWindowSec: readInt(
        draftCfg,
        'auctionAntiSnipingWindowSec',
        DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
        0,
        MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
      ),
      auctionAntiSnipingExtensionSec: readInt(
        draftCfg,
        'auctionAntiSnipingExtensionSec',
        DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
        0,
        MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
      ),
    };
  }

  buildPoolPlayers(
    players: readonly DraftFederationPlayerContext[],
  ): DraftPlayer[] {
    return players.map((p) => ({
      id: p.id,
      name: p.name,
      position: p.registeredPosition,
      overall: p.overall,
      nationality: p.nationality,
      originalClub: p.originalClubName ?? 'Sem Clube',
      ...(p.growthType !== undefined ? { growthType: p.growthType } : {}),
    }));
  }

  buildSetupContextForCore(params: {
    context: DraftFederationContext;
    parsed: ParsedSeasonDraftSetup;
    orderedClubIds?: readonly string[];
  }): {
    setup: DraftSetupContext;
    draftConfig: DraftConfig;
    divisions: DraftDivisionContext[];
    preAllocations: DraftPreAllocation[];
  } {
    const { context, parsed, orderedClubIds } = params;
    const playerById = new Map(context.players.map((p) => [p.id, p]));

    const clubById = new Map(context.clubs.map((c) => [c.clubId, c]));
    const clubsOrderedSource =
      orderedClubIds && orderedClubIds.length > 0
        ? [
            ...orderedClubIds
              .map((id) => clubById.get(id))
              .filter((c): c is DraftFederationClubContext => Boolean(c)),
            ...context.clubs.filter((c) => !orderedClubIds.includes(c.clubId)),
          ]
        : context.clubs;

    const selectedClubs: DraftClub[] = clubsOrderedSource.map((club) => ({
      id: club.clubId,
      name: club.name,
      abbreviation: club.abbreviation,
      logoUrl: club.logoUrl ?? '',
      divisionId: club.divisionId ?? `div-${club.divisionLevel}`,
    }));

    const divCounts = new Map<
      string,
      { id: string; name: string; level: number; clubIds: string[] }
    >();
    for (const club of clubsOrderedSource) {
      const divId = club.divisionId ?? `div-${club.divisionLevel}`;
      const existing = divCounts.get(divId);
      if (existing) {
        existing.clubIds.push(club.clubId);
      } else {
        divCounts.set(divId, {
          id: divId,
          name: club.divisionName,
          level: club.divisionLevel,
          clubIds: [club.clubId],
        });
      }
    }

    const divisions: DraftDivisionContext[] = Array.from(divCounts.values())
      .sort((a, b) =>
        a.level !== b.level ? a.level - b.level : a.id.localeCompare(b.id),
      )
      .map((div) => ({
        id: div.id,
        name: div.name,
        acronym: div.name.slice(0, 3).toUpperCase(),
        divisionLevel: div.level,
        clubsCount: div.clubIds.length,
        color: '#9cff93',
        clubIds: div.clubIds,
      }));

    // Regra: T01-06 — omite pré-alocações cujo atleta não exista na pool ativa (nunca sintetiza 'CF'/75)
    const preAllocations: DraftPreAllocation[] = context.existingClubPlayers
      .filter((cp) => cp.isPreAllocated)
      .map((cp): DraftPreAllocation | null => {
        const player = playerById.get(cp.playerId);
        if (!player) return null;
        return {
          id: cp.id,
          playerId: cp.playerId,
          name: player.name,
          positions: [player.registeredPosition],
          allocatedClubId: cp.clubId,
          allocatedAt: cp.createdAt.toISOString(),
          overall: player.overall,
        };
      })
      .filter((item): item is DraftPreAllocation => item !== null);

    const setup: DraftSetupContext = {
      optFileName: context.federation.patchUsed,
      positionCounts: parsed.positionCounts,
      selectedClubs,
      selectedPlayers: this.buildPoolPlayers(context.players),
      overallRules: parsed.overallRules,
      preAllocatedPlayers: preAllocations,
      divisions,
      marketWindowRegime: parsed.marketWindowRegime,
      currencySymbol: context.federation.currencySymbol,
    };

    const draftConfig: DraftConfig = {
      configVersion: DRAFT_CONFIG_VERSION,
      draftMode: parsed.mode,
      executionTiming: 'post_deploy',
      allowPostDeployReroll: parsed.allowPostDeployReroll,
      maxPostDeployRerolls: parsed.maxPostDeployRerolls,
      balanceOvrEnabled: parsed.balanceOvrEnabled,
      maxOvrSpreadTenths: parsed.maxOvrSpreadTenths,
      clubOrderMode: parsed.clubOrderMode,
      divisionPriority: parsed.divisionPriority,
      manualClubOrder: parsed.manualClubOrder,
      surplusPolicy: parsed.surplusPolicy,
      seed: parsed.seed,
      pickTimerSeconds: parsed.pickTimerSeconds,
      timeoutPolicy: parsed.timeoutPolicy,
      openingBidByOvrReference: parsed.openingBidByOvrReference,
    };

    return { setup, draftConfig, divisions, preAllocations };
  }

  buildInitialBlueprint(params: {
    context: DraftFederationContext;
    modeOverride?: DraftMode;
    configVersion?: number;
  }): {
    mode: DraftSessionMode;
    configSnapshot: DraftRoomConfigSnapshot;
    snapshotFingerprint: string;
    clubOrder: string[];
    orderedRoomClubs: DraftRoomClub[];
    preAllocationPicks: DraftPickRecord[];
    schedule: ReturnType<typeof buildDraftTurnSchedule>;
    preAllocations: DraftPreAllocation[];
  } {
    const parsed = this.parseSeasonDraftSetup(params.context);
    const effectiveMode: DraftSessionMode = params.modeOverride ?? parsed.mode;
    const effectiveParsed: ParsedSeasonDraftSetup = {
      ...parsed,
      mode: effectiveMode,
    };
    const { setup, draftConfig, divisions, preAllocations } =
      this.buildSetupContextForCore({
        context: params.context,
        parsed: effectiveParsed,
      });

    const { orderedClubs } = resolveClubOrder(
      setup.selectedClubs,
      draftConfig,
      divisions,
    );
    const clubOrder = orderedClubs.map((c) => c.id);
    const clubCtxById = new Map(params.context.clubs.map((c) => [c.clubId, c]));

    const orderedRoomClubs: DraftRoomClub[] = clubOrder.map((clubId, idx) => {
      const club = clubCtxById.get(clubId)!;
      return {
        id: club.clubId,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: club.divisionId ?? `div-${club.divisionLevel}`,
        divisionName: club.divisionName,
        divisionLevel: club.divisionLevel,
        orderIndex: idx,
        // Regra: T05-08 — padroniza managerId = memberId (FederationMember.id)
        managerId: club.managerMemberId,
        managerName: club.managerName,
        initialBudget: bigIntToSafeMonetaryNumber(club.initialBudget),
        remainingBudget: bigIntToSafeMonetaryNumber(club.availableBalance),
        availableBalance: bigIntToSafeMonetaryNumber(club.availableBalance),
        escrowReserved: bigIntToSafeMonetaryNumber(club.escrowReserved),
        isUserClub: false,
      };
    });

    const configVersion = params.configVersion ?? DRAFT_CONFIG_VERSION;
    const snapshotFingerprint = computeDraftSnapshotFingerprint(setup, {
      ...draftConfig,
      configVersion,
      draftMode: effectiveMode,
    });

    const configSnapshot: DraftRoomConfigSnapshot = {
      configVersion,
      engineVersion: DRAFT_ENGINE_VERSION,
      federationId: params.context.federation.id,
      draftMode: effectiveMode,
      seed: effectiveParsed.seed,
      clubOrderMode: effectiveParsed.clubOrderMode,
      divisionPriority: effectiveParsed.divisionPriority,
      positionCounts: effectiveParsed.positionCounts,
      overallRules: effectiveParsed.overallRules,
      balanceOvrEnabled: effectiveParsed.balanceOvrEnabled,
      maxOvrSpreadTenths: effectiveParsed.maxOvrSpreadTenths,
      pickTimerSeconds: effectiveParsed.pickTimerSeconds,
      timeoutPolicy: effectiveParsed.timeoutPolicy,
      surplusPolicy: effectiveParsed.surplusPolicy,
      allowPostDeployReroll: effectiveParsed.allowPostDeployReroll,
      maxPostDeployRerolls: effectiveParsed.maxPostDeployRerolls,
      currencySymbol: params.context.federation.currencySymbol,
      marketWindowRegime: effectiveParsed.marketWindowRegime,
      openingBidByOvrReference: effectiveParsed.openingBidByOvrReference,
      openingBidMode: effectiveParsed.openingBidMode,
      fixedOpeningBid: effectiveParsed.fixedOpeningBid,
      openingBidOvrPercent: effectiveParsed.openingBidOvrPercent,
      ovrReferenceValueEnabled: effectiveParsed.ovrReferenceValueEnabled,
      ovrReferenceValueTiers: effectiveParsed.ovrReferenceValueTiers,
      salariesEnabled: effectiveParsed.salariesEnabled,
      ovrSalaryTiers: effectiveParsed.ovrSalaryTiers,
      salaryCapEnabled: effectiveParsed.salaryCapEnabled,
      salaryCapAmount: effectiveParsed.salaryCapAmount,
      salaryCapExceedAction: effectiveParsed.salaryCapExceedAction,
      minBidIncrement: effectiveParsed.minBidIncrement,
      minReservePerRemainingSlot: effectiveParsed.minReservePerRemainingSlot,
      auctionLotTimerSeconds: effectiveParsed.auctionLotTimerSeconds,
      auctionAntiSnipingWindowSec: effectiveParsed.auctionAntiSnipingWindowSec,
      auctionAntiSnipingExtensionSec:
        effectiveParsed.auctionAntiSnipingExtensionSec,
      snapshotFingerprint,
    };

    const playerById = new Map(params.context.players.map((p) => [p.id, p]));
    const preAllocationPicks: DraftPickRecord[] = preAllocations
      .map((alloc, idx): DraftPickRecord | null => {
        const player = playerById.get(alloc.playerId);
        if (!player) return null;
        const category = resolveDraftPositionCategory(
          player.registeredPosition,
        );
        if (!category) return null;
        return {
          id: `pre-${alloc.id}`,
          federationId: params.context.federation.id,
          sequence: idx + 1,
          overallPickNumber: 0,
          roundNumber: 0,
          clubId: alloc.allocatedClubId,
          playerId: player.id,
          playerName: player.name,
          playerPosition: player.registeredPosition,
          category,
          overall: player.overall,
          nationality: player.nationality,
          originalClub: player.originalClubName ?? 'Sem Clube',
          source: 'pre_allocated',
          pricePaid: null,
          pickedByName: 'Pré-Alocação Oficial',
          pickedAtMs: new Date(alloc.allocatedAt).getTime(),
          configVersion,
        };
      })
      .filter((item): item is DraftPickRecord => item !== null);

    const schedule = buildDraftTurnSchedule({
      clubs: orderedRoomClubs,
      draftMode: effectiveMode,
      positionCounts: effectiveParsed.positionCounts,
      preAllocations: preAllocationPicks,
    });

    return {
      mode: effectiveMode,
      configSnapshot,
      snapshotFingerprint,
      clubOrder,
      orderedRoomClubs,
      preAllocationPicks,
      schedule,
      preAllocations,
    };
  }

  /**
   * Monta o `DraftRoomState` canônico (compatível 1:1 com `@repo/draft-core`)
   * a partir do estado persistido no PostgreSQL (ou síntese virtual somente leitura).
   */
  assembleCoreState(params: {
    context: DraftFederationContext;
    session: DraftSession | null;
    picks: readonly DraftPickPersistedRecord[];
    openLot: DraftAuctionLotPersistedRecord | null;
    openLotBids: readonly DraftAuctionBidPersistedRecord[];
    shortlists: readonly DraftShortlistPersistedRecord[];
    events: readonly DraftRoomEventPersistedRecord[];
    viewerClubId: string | null;
    includeAllShortlists: boolean;
  }): DraftRoomState {
    const { context, session, viewerClubId, includeAllShortlists } = params;
    const playerById = new Map(context.players.map((p) => [p.id, p]));
    const clubCtxById = new Map(context.clubs.map((c) => [c.clubId, c]));
    const pool = this.buildPoolPlayers(context.players);

    // 1. Caso sem sessão persistida: sintetiza deterministicamente (lobby se post_deploy pendente, ou completed se pre_deploy)
    if (!session) {
      const blueprint = this.buildInitialBlueprint({ context });
      const isLiveDraftPending = deriveIsLiveDraftPending(context.season);
      const clubs = blueprint.orderedRoomClubs.map((club) => ({
        ...club,
        isUserClub: viewerClubId !== null && club.id === viewerClubId,
      }));

      if (!isLiveDraftPending && context.existingClubPlayers.length > 0) {
        let pickSeq = 1;
        const completedPicks: DraftPickRecord[] = context.existingClubPlayers
          .map((cp): DraftPickRecord | null => {
            const player = playerById.get(cp.playerId);
            if (!player) return null;
            const category = resolveDraftPositionCategory(
              player.registeredPosition,
            );
            if (!category) return null;
            const seq = pickSeq++;
            return {
              id: `deploy-pick-${cp.id}`,
              federationId: context.federation.id,
              sequence: seq,
              overallPickNumber: cp.isPreAllocated ? 0 : seq,
              roundNumber: cp.isPreAllocated ? 0 : 1,
              clubId: cp.clubId,
              playerId: player.id,
              playerName: player.name,
              playerPosition: player.registeredPosition,
              category,
              overall: player.overall,
              nationality: player.nationality,
              originalClub: player.originalClubName ?? 'Sem Clube',
              source: cp.isPreAllocated ? 'pre_allocated' : 'balanced_draw',
              pricePaid:
                cp.acquiredPrice > 0n
                  ? bigIntToSafeMonetaryNumber(cp.acquiredPrice)
                  : null,
              pickedByName: cp.isPreAllocated
                ? 'Pré-Alocação Oficial'
                : context.federation.ownerName,
              pickedAtMs: cp.createdAt.getTime(),
              configVersion: blueprint.configSnapshot.configVersion,
            };
          })
          .filter((item): item is DraftPickRecord => item !== null);

        return {
          federationId: context.federation.id,
          federationName: context.federation.name,
          seasonLabel: context.season.name,
          patchLabel: context.federation.patchUsed,
          status: 'completed',
          config: blueprint.configSnapshot,
          clubs,
          pool,
          preAllocations: blueprint.preAllocations,
          schedule: [],
          currentSlotIndex: 0,
          turnStartedAtMs: null,
          turnEndsAtMs: null,
          pausedRemainingMs: null,
          picks: completedPicks,
          activeAuction: null,
          balancedSimulation: null,
          rerollsUsed: 0,
          shortlistsByClubId: {},
          auditLog: [
            {
              id: `draft-predeploy-${context.season.id}`,
              sequence: 1,
              action: 'room_completed',
              actorName: context.federation.ownerName,
              actorRole: 'owner',
              summary: `Elencos definidos no pré-sorteio do Wizard (${completedPicks.length} atletas distribuídos).`,
              configVersion: blueprint.configSnapshot.configVersion,
              timestampMs: context.season.createdAt.getTime(),
              ruleWarningsCount: 0,
            },
          ],
          sequence: 1,
          version: 1,
        };
      }

      return {
        federationId: context.federation.id,
        federationName: context.federation.name,
        seasonLabel: context.season.name,
        patchLabel: context.federation.patchUsed,
        status: 'lobby',
        config: blueprint.configSnapshot,
        clubs,
        pool,
        preAllocations: blueprint.preAllocations,
        schedule: blueprint.schedule,
        currentSlotIndex: 0,
        turnStartedAtMs: null,
        turnEndsAtMs: null,
        pausedRemainingMs: null,
        picks: blueprint.preAllocationPicks,
        activeAuction: null,
        balancedSimulation: null,
        rerollsUsed: 0,
        shortlistsByClubId: {},
        auditLog: [
          {
            id: `draft-lobby-${context.season.id}`,
            sequence: 1,
            action: 'room_initialized',
            actorName: context.federation.ownerName,
            actorRole: 'owner',
            summary: `Lobby de Draft pronto (${clubs.length} clubes • ${pool.length} atletas na pool • seed ${blueprint.configSnapshot.seed}).`,
            configVersion: blueprint.configSnapshot.configVersion,
            timestampMs: context.season.createdAt.getTime(),
            ruleWarningsCount: 0,
          },
        ],
        sequence: 1,
        version: 1,
      };
    }

    // 2. Sessão persistida real
    // Regra: DRF-FIN-01 / FIN-ESC-01 — quando há lote aberto, o ledger já reteve `openLot.currentBid`
    // no escrow do líder atual (`availableBalance` já descontado). Como `@repo/draft-core` assume
    // o orçamento pré-liquidação do líder (se outro clube cobrir, `+openLot.currentBid` é liberado),
    // recompomos `availableBalance + openLot.currentBid` para `openLot.leaderClubId`.
    const openLeaderClubId =
      params.openLot && params.openLot.status === 'open'
        ? params.openLot.leaderClubId
        : null;
    const openLeaderHeldEscrow =
      params.openLot && params.openLot.status === 'open'
        ? params.openLot.currentBid
        : 0n;

    const clubs: DraftRoomClub[] = session.clubOrder
      .map((clubId, idx): DraftRoomClub | null => {
        const club = clubCtxById.get(clubId);
        if (!club) return null;
        const effectiveBudgetBigInt =
          openLeaderClubId !== null && club.clubId === openLeaderClubId
            ? club.availableBalance + openLeaderHeldEscrow
            : club.availableBalance;
        return {
          id: club.clubId,
          name: club.name,
          abbreviation: club.abbreviation,
          logoUrl: club.logoUrl ?? '',
          divisionId: club.divisionId ?? `div-${club.divisionLevel}`,
          divisionName: club.divisionName,
          divisionLevel: club.divisionLevel,
          orderIndex: idx,
          // Regra: T05-08 — padroniza managerId = memberId (FederationMember.id)
          managerId: club.managerMemberId,
          managerName: club.managerName,
          initialBudget: bigIntToSafeMonetaryNumber(club.initialBudget),
          remainingBudget: bigIntToSafeMonetaryNumber(effectiveBudgetBigInt),
          availableBalance: bigIntToSafeMonetaryNumber(club.availableBalance),
          escrowReserved: bigIntToSafeMonetaryNumber(club.escrowReserved),
          isUserClub: viewerClubId !== null && club.clubId === viewerClubId,
        };
      })
      .filter((item): item is DraftRoomClub => item !== null);

    const picks: DraftPickRecord[] = params.picks
      .map((pick, idx): DraftPickRecord | null => {
        if (!pick.playerId || pick.origin === 'skipped') return null;
        const player = playerById.get(pick.playerId);
        if (!player) return null;
        const category = resolveDraftPositionCategory(
          player.registeredPosition,
        );
        if (!category) return null;
        return {
          id: pick.id,
          federationId: pick.federationId,
          sequence: idx + 1,
          overallPickNumber: pick.overallPickNumber,
          roundNumber: pick.roundNumber,
          clubId: pick.clubId,
          playerId: player.id,
          playerName: player.name,
          playerPosition: player.registeredPosition,
          category,
          overall: player.overall,
          nationality: player.nationality,
          originalClub: player.originalClubName ?? 'Sem Clube',
          source: pick.origin as DraftPickSource,
          pricePaid:
            pick.winningBid !== null
              ? bigIntToSafeMonetaryNumber(pick.winningBid)
              : null,
          pickedByName: pick.actorName,
          pickedAtMs: pick.createdAt.getTime(),
          configVersion: pick.ruleVersion,
        };
      })
      .filter((item): item is DraftPickRecord => item !== null);

    // Regra: T01-06 — omite pré-alocações cujo atleta não exista na pool ativa (nunca sintetiza 'CF'/75)
    const preAllocations: DraftPreAllocation[] = context.existingClubPlayers
      .filter((cp) => cp.isPreAllocated)
      .map((cp): DraftPreAllocation | null => {
        const player = playerById.get(cp.playerId);
        if (!player) return null;
        return {
          id: cp.id,
          playerId: cp.playerId,
          name: player.name,
          positions: [player.registeredPosition],
          allocatedClubId: cp.clubId,
          allocatedAt: cp.createdAt.toISOString(),
          overall: player.overall,
        };
      })
      .filter((item): item is DraftPreAllocation => item !== null);

    let activeAuction: DraftOpeningAuctionLot | null = null;
    if (params.openLot && params.openLot.status === 'open') {
      const lotPlayer = playerById.get(params.openLot.playerId);
      const lotCategory = lotPlayer
        ? resolveDraftPositionCategory(lotPlayer.registeredPosition)
        : null;
      if (lotPlayer && lotCategory) {
        activeAuction = {
          id: params.openLot.id,
          slotIndex: params.openLot.slotIndex,
          overallPickNumber: params.openLot.overallPickNumber,
          roundNumber: params.openLot.roundNumber,
          nominatedByClubId: params.openLot.nominatedByClubId,
          playerId: lotPlayer.id,
          playerName: lotPlayer.name,
          playerPosition: lotPlayer.registeredPosition,
          category: lotCategory,
          overall: lotPlayer.overall,
          nationality: lotPlayer.nationality,
          originalClub: lotPlayer.originalClubName ?? 'Sem Clube',
          openingBid: bigIntToSafeMonetaryNumber(params.openLot.openingBid),
          currentBid: bigIntToSafeMonetaryNumber(params.openLot.currentBid),
          leadingClubId: params.openLot.leaderClubId,
          minIncrement: bigIntToSafeMonetaryNumber(params.openLot.minIncrement),
          endsAtMs: params.openLot.endsAt.getTime(),
          // Regra: AUC-RT-01 (A14-09) — garante líder mais recente no índice 0
          bids: [...params.openLotBids]
            .sort((a, b) => {
              if (a.amount !== b.amount) {
                return b.amount > a.amount ? 1 : -1;
              }
              return b.createdAt.getTime() - a.createdAt.getTime();
            })
            .map((b) => {
              const bidClub = clubCtxById.get(b.clubId);
              return {
                id: b.id,
                clubId: b.clubId,
                clubName: bidClub?.name ?? 'Clube',
                clubAbbreviation: bidClub?.abbreviation ?? 'CLB',
                bidderName: b.bidderName,
                amount: bigIntToSafeMonetaryNumber(b.amount),
                createdAtMs: b.createdAt.getTime(),
                isInitialNomination: b.isInitialNomination,
              };
            }),
        };
      }
    }

    const shortlistsByClubId: Record<string, string[]> = {};
    for (const row of params.shortlists) {
      if (includeAllShortlists || row.clubId === viewerClubId) {
        shortlistsByClubId[row.clubId] = [...row.playerIds];
      }
    }

    const auditLog: DraftRoomAuditEntry[] = [...params.events]
      .sort((a, b) => b.sequence - a.sequence)
      .slice(0, 120)
      .map((ev) => ({
        id: ev.id,
        sequence: ev.sequence,
        action: ev.action as DraftRoomAuditAction,
        actorName: ev.actorName,
        actorRole: ev.actorRole,
        summary: ev.summary,
        configVersion: ev.configVersion,
        timestampMs: ev.createdAt.getTime(),
        ruleWarningsCount: ev.ruleWarningsCount,
      }));

    return {
      federationId: context.federation.id,
      federationName: context.federation.name,
      seasonLabel: context.season.name,
      patchLabel: context.federation.patchUsed,
      status: session.status,
      config: session.configSnapshot,
      clubs,
      pool,
      preAllocations,
      schedule: session.schedule,
      currentSlotIndex: session.currentSlotIndex,
      turnStartedAtMs: session.turnStartedAt?.getTime() ?? null,
      turnEndsAtMs: session.turnEndsAt?.getTime() ?? null,
      pausedRemainingMs: session.pausedRemainingMs,
      picks,
      activeAuction,
      balancedSimulation: session.balancedPreview,
      rerollsUsed: session.rerollCount,
      shortlistsByClubId,
      auditLog,
      sequence: session.sequence,
      version: session.version,
    };
  }

  /**
   * Aplica mascaramento server-side unificado (`FIN-AUT-01` + `FED-MEM-02`) sobre `DraftRoomState`
   * antes de devolvê-lo no wire (`GET /draft`) ou passá-lo à simulação `POST /draft/dry-run`
   * (eliminando oráculos de jogador por jogador e reconstrução local via `config.seed`).
   */
  maskRoomStateForViewer(params: {
    context: DraftFederationContext;
    roomState: DraftRoomState;
    viewerRole: FederationMemberRole;
    viewerClubId: string | null;
  }): DraftRoomState {
    // Regra: FIN-AUT-01 (A14-08) — respeita `balanceVisibility = 'club_and_admins'` fora do `opening_auction`
    // em andamento. Após `status === 'completed'`, volta a mascarar saldos rivais (impedindo bypass da Tesouraria).
    // Apenas `owner`/`admin` veem saldos rivais; `commissioner` permanece restrito ao próprio clube.
    const isRestrictedBalance =
      params.context.season.financesConfig['balanceVisibility'] ===
      'club_and_admins';
    const canBypassBalanceVisibility = canUserControlDraftRoom(
      params.viewerRole,
    );
    const isOpenAuctionTransparencyActive =
      params.roomState.config.draftMode === 'opening_auction' &&
      params.roomState.status !== 'completed';
    const shouldMaskRivalBudgets =
      isRestrictedBalance &&
      !canBypassBalanceVisibility &&
      !isOpenAuctionTransparencyActive;

    // Regra: FED-MEM-02 (T05-02) — mascara picks, pré-alocações, seed determinística e balancedSimulation
    // de clubes vagos em `self_pick` com `hidePreDrawnRoster = true` (`balanced_auto + pre_deploy`, nunca em `finished`).
    const isPreDrawnRoster = deriveIsPreDrawnRoster(params.context.season);
    const maskedClubIds = new Set<string>();
    if (params.context.season.status !== 'finished') {
      for (const club of params.roomState.clubs) {
        const masked = shouldMaskClubRoster({
          hidePreDrawnRoster: params.context.federation.hidePreDrawnRoster,
          isPreDrawnRoster,
          assignmentMode: params.context.federation.clubAssignmentMode,
          viewerRole: params.viewerRole,
          viewerClubId: params.viewerClubId,
          clubId: club.id,
          isOccupied: club.managerId !== null,
        });
        if (masked) {
          maskedClubIds.add(club.id);
        }
      }
    }

    const hasMaskedRosters = maskedClubIds.size > 0;
    const wireClubs = params.roomState.clubs.map((club) => {
      const maskBudget =
        shouldMaskRivalBudgets &&
        !(params.viewerClubId !== null && club.id === params.viewerClubId);
      const isRosterMasked = maskedClubIds.has(club.id);
      return {
        ...club,
        ...(maskBudget
          ? {
              initialBudget: 0,
              remainingBudget: 0,
              availableBalance: 0,
              escrowReserved: 0,
            }
          : {}),
        isRosterMasked,
      };
    });

    // Regra: FED-MEM-02 — oculta `config.seed`/`snapshotFingerprint` e omite `balancedSimulation`
    // enquanto houver clubes mascarados para impedir reconstrução determinística ou dedução por `surplusPlayers`.
    const wireConfig: DraftRoomConfigSnapshot = hasMaskedRosters
      ? {
          ...params.roomState.config,
          seed: '',
          snapshotFingerprint: '',
        }
      : params.roomState.config;

    return {
      ...params.roomState,
      config: wireConfig,
      clubs: wireClubs,
      picks: hasMaskedRosters
        ? params.roomState.picks.filter(
            (pick) => !maskedClubIds.has(pick.clubId),
          )
        : params.roomState.picks,
      preAllocations: hasMaskedRosters
        ? params.roomState.preAllocations.filter(
            (alloc) => !maskedClubIds.has(alloc.allocatedClubId),
          )
        : params.roomState.preAllocations,
      balancedSimulation: hasMaskedRosters
        ? null
        : params.roomState.balancedSimulation,
    };
  }

  /**
   * Regra: DRF-FIN-01 / FIN-VAL-01 (A14-02) — avalia a viabilidade financeira clube a clube
   * no Leilão de Abertura sobre o estado real atual (orçamentos livres + pré-alocações/picks).
   */
  evaluateOpeningAuctionFeasibility(params: {
    context: DraftFederationContext;
    configSnapshot: DraftRoomConfigSnapshot;
    picks: ReadonlyArray<{ clubId: string; playerId: string | null }>;
  }): OpeningAuctionFinancialFeasibilityResult {
    const { context, configSnapshot, picks } = params;
    const allocatedPlayerIds = new Set<string>();
    for (const pick of picks) {
      if (pick.playerId) {
        allocatedPlayerIds.add(pick.playerId);
      }
    }
    const playerById = new Map(context.players.map((p) => [p.id, p]));
    const availablePool = context.players
      .filter((p) => !allocatedPlayerIds.has(p.id))
      .map((p) => {
        const category = resolveDraftPositionCategory(p.registeredPosition);
        return category ? { id: p.id, category, overall: p.overall } : null;
      })
      .filter(
        (
          item,
        ): item is {
          id: string;
          category: PositionCategory;
          overall: number;
        } => item !== null,
      );

    const posCounts = configSnapshot.positionCounts;
    const targetPerClub = getTotalTargetPlayers(posCounts);
    const clubs = context.clubs.map((club) => {
      const clubPicks = picks.filter(
        (p) => p.clubId === club.clubId && p.playerId !== null,
      );
      const remainingPositions: Record<PositionCategory, number> = {
        GK: posCounts.goalkeepers,
        DEF: posCounts.defenders,
        MID: posCounts.midfielders,
        FWD: posCounts.forwards,
      };
      const remainingOverallRules: Record<string, number> = {};
      for (const rule of configSnapshot.overallRules) {
        remainingOverallRules[rule.id] = rule.quantity;
      }
      for (const pick of clubPicks) {
        const pl = pick.playerId ? playerById.get(pick.playerId) : undefined;
        if (!pl) continue;
        const cat = resolveDraftPositionCategory(pl.registeredPosition);
        if (cat) {
          remainingPositions[cat] = Math.max(0, remainingPositions[cat] - 1);
        }
        for (const rule of configSnapshot.overallRules) {
          if (pl.overall >= rule.range.min && pl.overall <= rule.range.max) {
            remainingOverallRules[rule.id] = Math.max(
              0,
              (remainingOverallRules[rule.id] ?? 0) - 1,
            );
          }
        }
      }
      return {
        clubId: club.clubId,
        remainingPositions,
        remainingOverallRules,
        remainingSlots: Math.max(0, targetPerClub - clubPicks.length),
        initialBudget: bigIntToSafeMonetaryNumber(club.availableBalance),
      };
    });

    const { policy } = resolveRoomOpeningBidPolicy(configSnapshot);
    return checkOpeningAuctionFinancialFeasibility({
      availablePool,
      clubs,
      overallRules: configSnapshot.overallRules,
      pricingPolicy: policy,
    });
  }

  buildWireResponse(params: {
    context: DraftFederationContext;
    session: DraftSession | null;
    roomState: DraftRoomState;
    viewerUserId: string;
    viewerRole: FederationMemberRole;
    viewerClubId: string | null;
    serverNowMs: number;
  }): DraftRoomResponseDto {
    const vacantClubs = params.context.clubs
      .filter((club) => club.managerMemberId === null)
      .map((club) => ({
        id: club.clubId,
        name: club.name,
        abbreviation: club.abbreviation,
      }));

    const wireRoomState = this.maskRoomStateForViewer({
      context: params.context,
      roomState: params.roomState,
      viewerRole: params.viewerRole,
      viewerClubId: params.viewerClubId,
    });

    const canControlRoom = canUserControlDraftRoom(params.viewerRole);
    const shouldComputeLobbyFeasibility =
      params.roomState.status === 'lobby' &&
      (params.roomState.config.draftMode === 'opening_auction' ||
        canControlRoom);

    // Regra: FIN-AUT-01 — só expõe diagnóstico detalhado por clube com déficits quando
    // estamos em opening_auction ou viewer tem permissão de controle da sala.
    let openingAuctionFeasibility: OpeningAuctionFinancialFeasibilityResult | null =
      null;
    if (shouldComputeLobbyFeasibility) {
      openingAuctionFeasibility = this.evaluateOpeningAuctionFeasibility({
        context: params.context,
        configSnapshot: params.roomState.config,
        picks: params.roomState.picks.map((pick) => ({
          clubId: pick.clubId,
          playerId: pick.playerId,
        })),
      });
    }

    const clubDrawPending =
      params.context.federation.clubAssignmentMode === 'club_draw' &&
      params.context.hasLockedClubDrawSession === false;

    return {
      sessionId: params.session?.id ?? null,
      federationId: params.context.federation.id,
      seasonId: params.context.season.id,
      seasonStatus: params.context.season.status,
      timezone:
        params.context.federation.timezone?.trim() ||
        DEFAULT_FEDERATION_TIMEZONE,
      allowVacantClubs: params.session?.allowVacantClubs ?? false,
      vacantClubs,
      clubAssignmentMode: params.context.federation.clubAssignmentMode,
      clubDrawPending,
      serverNonce:
        wireRoomState.config.seed === ''
          ? null
          : (params.session?.serverNonce ?? null),
      openingAuctionFeasibility,
      serverNowMs: params.serverNowMs,
      viewer: {
        userId: params.viewerUserId,
        role: params.viewerRole,
        clubId: params.viewerClubId,
        canControlRoom,
      },
      roomState: wireRoomState,
    };
  }
}
