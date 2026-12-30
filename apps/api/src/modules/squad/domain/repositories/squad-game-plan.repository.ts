import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { SquadGamePlan } from '../entities/squad-game-plan.entity';
import { SquadTransferListing } from '../enums/squad.enum';

export interface SquadRosterPlayerRecord {
  clubPlayerId: string;
  playerId: string;
  optPlayerId: number | null;
  optSlotIndex: number | null;
  shirtNumber: number;
  acquiredPrice: bigint;
  salary: bigint;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  loanFromClubName: string | null;
  transferListing: SquadTransferListing;
  closingOverall: number | null;
  closingAge: number | null;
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
  retiringAtSeasonEnd: boolean;
  overall: number;
  baseOverall: number;
  isRetired: boolean;
}

export interface SquadLoanedOutPayrollRecord {
  playerId: string;
  overall: number;
  closingOverall: number | null;
  salary: bigint;
}

export interface LockedClubPlayerListingRecord {
  clubPlayerId: string;
  playerId: string;
  playerName: string;
  isOnLoan: boolean;
  isRetired: boolean;
  transferListing: SquadTransferListing;
}

export interface ShirtNumberSwapResult {
  playerId: string;
  playerName: string;
  previousShirtNumber: number;
  newShirtNumber: number;
  swappedWithPlayerId: string | null;
  swappedWithPlayerName: string | null;
}

export abstract class SquadGamePlanRepository {
  abstract create(gamePlan: SquadGamePlan): Promise<void>;
  /**
   * Cria planos em lote sem sobrescrever clubes já inicializados e retorna os `clubId`
   * efetivamente criados nesta chamada (A16-06).
   */
  abstract createMany(gamePlans: SquadGamePlan[]): Promise<string[]>;
  abstract findBySeasonAndClub(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<SquadGamePlan | null>;

  /**
   * Atualiza com trava otimista (`WHERE version = expectedVersion`).
   * Retorna `true` se atualizou ou `false` se houve conflito concorrente de versão.
   */
  abstract saveWithVersion(params: {
    gamePlan: SquadGamePlan;
    expectedVersion: number;
  }): Promise<boolean>;

  /**
   * Regra: consistencia-e-concorrencia (A16-06) — adquire lock pessimista ordenado (`FOR UPDATE`)
   * sobre os vínculos `club_players` do clube na temporada.
   */
  abstract lockClubRosterForUpdate(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<void>;

  abstract findClubRosterWithPlayers(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<SquadRosterPlayerRecord[]>;

  /**
   * Regra: FIN-SAL-01 (T03-01) — retorna atletas cedidos por empréstimo pelo clube de origem
   * para alinhar o cálculo de folha salarial de `/squad` com `/finances` sob `loanSalaryPayer = 'origin_club'`.
   */
  abstract findLoanedOutPlayersForPayroll(params: {
    federationId: string;
    seasonId: string;
    originClubId: string;
  }): Promise<SquadLoanedOutPayrollRecord[]>;

  /**
   * Regra: SQD-ELE-02 — altera camisa com troca atômica via número temporário livre em 1..99.
   */
  abstract updatePlayerShirtNumberAtomicSwap(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    playerId: string;
    newShirtNumber: number;
    tempFreeShirtNumber: number | null;
    updatedAt: Date;
  }): Promise<ShirtNumberSwapResult | null>;

  /**
   * Regra: MKT-LOA-01 (A16-01) — trava a linha de `club_players` com `FOR UPDATE` para validação
   * de regras de vitrine (`isOnLoan`, `isRetired`) no caso de uso antes da escrita.
   */
  abstract lockAndFindClubPlayerForListing(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    playerId: string;
  }): Promise<LockedClubPlayerListingRecord | null>;

  abstract savePlayerTransferListing(params: {
    federationId: string;
    clubPlayerId: string;
    transferListing: SquadTransferListing;
    updatedAt: Date;
  }): Promise<void>;

  /**
   * Sincroniza `club_players.opt_slot_index` em lote sob lock pessimista:
   * titulares em `0..10`, reservas em `11..31` e `NULL` para excedentes.
   */
  abstract syncClubPlayerOptSlots(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    orderedPlayerIds: string[];
    updatedAt: Date;
  }): Promise<void>;
}
