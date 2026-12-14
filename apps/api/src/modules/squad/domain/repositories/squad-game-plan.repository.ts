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
  releaseClause: bigint | null;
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
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  baseSpecialSkills: Pes6SpecialSkill[];
  overall: number;
  baseOverall: number;
  isRetired: boolean;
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
  abstract createMany(gamePlans: SquadGamePlan[]): Promise<void>;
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

  abstract findClubRosterWithPlayers(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<SquadRosterPlayerRecord[]>;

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

  abstract updatePlayerTransferListing(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    playerId: string;
    transferListing: SquadTransferListing;
    updatedAt: Date;
  }): Promise<{ previousListing: SquadTransferListing } | null>;

  /**
   * Sincroniza `club_players.opt_slot_index` após salvar escalação:
   * titulares em `0..10` e reservas em `11..N-1` (preparado para exportação 1:1 para `.opt`).
   */
  abstract syncClubPlayerOptSlots(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    orderedPlayerIds: string[];
    updatedAt: Date;
  }): Promise<void>;
}
