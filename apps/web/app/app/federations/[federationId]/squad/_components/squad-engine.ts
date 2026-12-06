import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import { getPositionCategory } from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import {
  buildClubTrainingRoster,
  PES6_ATTRIBUTE_MAP,
  PES6_ATTRIBUTES_CATALOG,
  PES6_SPECIAL_SKILL_MAP,
  type ClubTrainingState,
  type Pes6Attributes,
  type Pes6SpecialSkillId,
  type TrainingRosterPlayer,
} from "../../training/_components/training-engine";

export type SquadViewTab = "tactics" | "roster" | "strategy";

export type TacticalRoleCode =
  | "GK"
  | "SW"
  | "CB"
  | "LB"
  | "RB"
  | "LWB"
  | "RWB"
  | "DMF"
  | "CMF"
  | "LMF"
  | "RMF"
  | "AMF"
  | "LWF"
  | "RWF"
  | "SS"
  | "CF";

export type FormationId =
  | "4-3-3"
  | "4-4-2"
  | "4-4-2-diamond"
  | "4-2-3-1"
  | "4-3-1-2"
  | "3-5-2"
  | "3-4-3"
  | "5-3-2"
  | "4-5-1";

export type GamePlanId = "plan_a" | "plan_b" | "plan_c";

export type PlayerFormArrow = "up" | "slight_up" | "flat" | "slight_down" | "down";

export type PlayerAvailabilityStatus = "available" | "suspended" | "injured";

export type PlayerPreferredFoot = "right" | "left";

export type PlayerContractOrigin = "base" | "draft" | "auction" | "transfer" | "loan";

export type TransferListingStatus = "none" | "for_sale" | "for_loan";

export type PositionFitLevel = "natural" | "adapted" | "improvised" | "out_of_position";

export type TacticalMentality = "defensive" | "balanced" | "attacking";
export type TacticalLineHeight = "low" | "medium" | "high";
export type TacticalPressing = "conservative" | "balanced" | "high_press";
export type TacticalBuildUp = "counter" | "balanced" | "possession";

export type Pes6QuickStrategyId =
  | "counter_attack"
  | "wing_play"
  | "offside_trap"
  | "center_attack"
  | "side_swap"
  | "total_defense";

export type SetPieceRoleKey =
  | "captain"
  | "shortFreeKick"
  | "longFreeKick"
  | "leftCorner"
  | "rightCorner"
  | "penalty";

export interface FormationSlotTemplate {
  slotId: string;
  role: TacticalRoleCode;
  label: string;
  /** Coordenada horizontal no gramado (0 esquerda .. 100 direita) */
  x: number;
  /** Coordenada vertical no gramado (0 gol adversário .. 100 próprio gol) */
  y: number;
}

export interface FormationDefinition {
  id: FormationId;
  name: string;
  shortName: string;
  tagline: string;
  defaultMentality: TacticalMentality;
  slots: readonly FormationSlotTemplate[];
}

export interface PitchSlotAssignment {
  slotId: string;
  defaultRole: TacticalRoleCode;
  role: TacticalRoleCode;
  defaultX: number;
  defaultY: number;
  x: number;
  y: number;
  isCustomPosition: boolean;
  playerId: string | null;
}

export interface SetPieceAssignments {
  captain: string | null;
  shortFreeKick: string | null;
  longFreeKick: string | null;
  leftCorner: string | null;
  rightCorner: string | null;
  penalty: string | null;
}

export interface TacticalInstructions {
  mentality: TacticalMentality;
  defensiveLine: TacticalLineHeight;
  pressing: TacticalPressing;
  buildUp: TacticalBuildUp;
  quickStrategies: Pes6QuickStrategyId[];
}

export interface SquadGamePlan {
  id: GamePlanId;
  name: string;
  shortLabel: string;
  description: string;
  formationId: FormationId;
  slots: PitchSlotAssignment[];
  setPieces: SetPieceAssignments;
  instructions: TacticalInstructions;
}

export interface SquadPlayer {
  id: string;
  shirtNumber: number;
  name: string;
  position: TacticalRoleCode;
  secondaryPositions: TacticalRoleCode[];
  positionCategory: PositionCategory;
  overall: number;
  baseOverall: number;
  age: number;
  preferredFoot: PlayerPreferredFoot;
  formArrow: PlayerFormArrow;
  availability: PlayerAvailabilityStatus;
  unavailableReason: string | null;
  stamina: number;
  attributes: Pes6Attributes;
  specialSkills: Pes6SpecialSkillId[];
  salary: number;
  marketValue: number;
  releaseClause: number;
  contractSeasonsLeft: number;
  contractOrigin: PlayerContractOrigin;
  transferListing: TransferListingStatus;
  goalsSeason: number;
  assistsSeason: number;
  matchesSeason: number;
  isTrainingActive: boolean;
  trainingDrillLabel: string | null;
}

export interface SquadFederationRules {
  minSquadSize: number;
  maxSquadSize: number;
  salaryCap: number;
  currencySymbol: string;
  seasonLabel: string;
}

export interface SquadAuditEntry {
  id: string;
  action:
    | "formation_changed"
    | "lineup_updated"
    | "best_xi_applied"
    | "best_formation_applied"
    | "slot_repositioned"
    | "positions_reset"
    | "plan_switched"
    | "set_pieces_updated"
    | "tactics_updated"
    | "shirt_number_updated"
    | "transfer_status_updated";
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface ClubSquadState {
  federationId: string;
  clubId: string;
  clubName: string;
  activePlanId: GamePlanId;
  plans: Record<GamePlanId, SquadGamePlan>;
  players: SquadPlayer[];
  auditLog: SquadAuditEntry[];
  version: number;
}

export interface SquadActor {
  federationId: string;
  clubId: string | null;
  displayName: string;
  role: UserFederationRole;
}

export type SquadDomainErrorCode =
  | "FORBIDDEN_CLUB"
  | "PLAYER_NOT_FOUND"
  | "PLAYER_NOT_STARTER"
  | "SLOT_NOT_FOUND"
  | "FORMATION_NOT_FOUND"
  | "PLAN_NOT_FOUND"
  | "GK_POSITION_LOCKED"
  | "INVALID_COORDINATES"
  | "INVALID_SHIRT_NUMBER"
  | "INSUFFICIENT_PLAYERS"
  | "NO_CHANGES";

export type SquadActionResult =
  | {
      ok: true;
      state: ClubSquadState;
      message: string;
    }
  | {
      ok: false;
      code: SquadDomainErrorCode;
      message: string;
    };

export interface EffectiveRoleEvaluation {
  effectiveOverall: number;
  delta: number;
  fit: PositionFitLevel;
  fitLabel: string;
}

export interface SquadKpiSummary {
  startingOverall: number;
  attackRating: number;
  midfieldRating: number;
  defenseRating: number;
  tacticalFitPercent: number;
  outOfPositionCount: number;
  unavailableStartersCount: number;
  filledStartersCount: number;
  totalPlayersCount: number;
  benchCount: number;
  averageSquadOverall: number;
  averageAge: number;
  totalSalary: number;
  salaryCapUsagePercent: number;
  isOverSalaryCap: boolean;
  totalMarketValue: number;
  listedForMarketCount: number;
  hasCustomPositions: boolean;
}

export interface SectorDepthEntry {
  category: PositionCategory;
  label: string;
  count: number;
  recommendedMin: number;
  averageOverall: number;
  status: "shortage" | "balanced" | "deep";
}

export const SQUAD_VIEW_DESCRIPTORS: ReadonlyArray<{
  key: SquadViewTab;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: "tactics",
    label: "Prancheta Tática",
    shortLabel: "Prancheta",
    description: "Gramado interativo, planos de jogo, posição livre e Melhor XI",
  },
  {
    key: "roster",
    label: "Elenco & Contratos",
    shortLabel: "Contratos",
    description: "Folha salarial, multas, numeração e lista de transferências",
  },
  {
    key: "strategy",
    label: "Tática & Bolas Paradas",
    shortLabel: "Tática",
    description: "Capitão, cobradores, postura PES 6 e profundidade do elenco",
  },
];

export const PES6_QUICK_STRATEGIES: ReadonlyArray<{
  id: Pes6QuickStrategyId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "counter_attack",
    label: "Contra-Ataque",
    shortLabel: "Contra-Ataque",
    description: "Transição vertical rápida nas costas da zaga adversária.",
  },
  {
    id: "wing_play",
    label: "Jogo Pelas Pontas",
    shortLabel: "Pontas",
    description: "Amplitude nos corredores laterais buscando linha de fundo.",
  },
  {
    id: "center_attack",
    label: "Ataque Pelo Meio",
    shortLabel: "Centro",
    description: "Triangulações curtas por dentro explorando o camisa 10.",
  },
  {
    id: "side_swap",
    label: "Troca de Lado",
    shortLabel: "Troca Lado",
    description: "Pontas e meias abertos invertem de corredor durante o jogo.",
  },
  {
    id: "offside_trap",
    label: "Linha de Impedimento",
    shortLabel: "Impedimento",
    description: "Última linha sobe coordenada para encurtar o campo rival.",
  },
  {
    id: "total_defense",
    label: "Retranca / Bloco Baixo",
    shortLabel: "Bloco Baixo",
    description: "Compactação máxima na entrada da área para proteger vantagem.",
  },
];

export const SET_PIECE_ROLE_LABELS: Record<
  SetPieceRoleKey,
  { label: string; shortBadge: string; description: string }
> = {
  captain: {
    label: "Capitão da Equipe",
    shortBadge: "C",
    description: "Liderança em campo — prioriza Mentalidade e Trabalho em Equipe.",
  },
  shortFreeKick: {
    label: "Falta Curta",
    shortBadge: "FC",
    description: "Cobranças diretas perto da área — Precisão de Falta e Curva.",
  },
  longFreeKick: {
    label: "Falta Longa",
    shortBadge: "FL",
    description: "Bolas alçadas e batidas de longe — Potência de Chute e Passe Longo.",
  },
  leftCorner: {
    label: "Escanteio Esquerdo",
    shortBadge: "EE",
    description: "Cruzamentos da esquerda — Passe Longo e Curva.",
  },
  rightCorner: {
    label: "Escanteio Direito",
    shortBadge: "ED",
    description: "Cruzamentos da direita — Passe Longo e Curva.",
  },
  penalty: {
    label: "Cobrador de Pênalti",
    shortBadge: "PEN",
    description: "Precisão, frieza e estrela ★ Pênaltis do PES 6.",
  },
};

export const TACTICAL_MENTALITY_LABELS: Record<TacticalMentality, string> = {
  defensive: "Defensiva",
  balanced: "Equilibrada",
  attacking: "Ofensiva",
};

export const TACTICAL_LINE_LABELS: Record<TacticalLineHeight, string> = {
  low: "Linha Baixa",
  medium: "Linha Média",
  high: "Linha Alta",
};

export const TACTICAL_PRESSING_LABELS: Record<TacticalPressing, string> = {
  conservative: "Contenção",
  balanced: "Moderada",
  high_press: "Pressão Alta",
};

export const TACTICAL_BUILDUP_LABELS: Record<TacticalBuildUp, string> = {
  counter: "Contra-Ataque",
  balanced: "Equilibrada",
  possession: "Posse de Bola",
};

export const FORMATIONS_CATALOG: readonly FormationDefinition[] = [
  {
    id: "4-3-3",
    name: "4-3-3 Ofensivo",
    shortName: "4-3-3",
    tagline: "Tridente ofensivo aberto com 1 volante e 2 meias de chegada.",
    defaultMentality: "attacking",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 16, y: 74 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 38, y: 77 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 62, y: 77 },
      { slotId: "s-4", role: "RB", label: "Lateral Dir.", x: 84, y: 74 },
      { slotId: "s-5", role: "DMF", label: "Volante", x: 50, y: 60 },
      { slotId: "s-6", role: "CMF", label: "Meia Esq.", x: 31, y: 47 },
      { slotId: "s-7", role: "CMF", label: "Meia Dir.", x: 69, y: 47 },
      { slotId: "s-8", role: "LWF", label: "Ponta Esq.", x: 20, y: 24 },
      { slotId: "s-9", role: "CF", label: "Centroavante", x: 50, y: 15 },
      { slotId: "s-10", role: "RWF", label: "Ponta Dir.", x: 80, y: 24 },
    ],
  },
  {
    id: "4-4-2",
    name: "4-4-2 Clássico",
    shortName: "4-4-2",
    tagline: "Duas linhas de quatro compactas alimentando dupla de ataque.",
    defaultMentality: "balanced",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 16, y: 75 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 38, y: 77 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 62, y: 77 },
      { slotId: "s-4", role: "RB", label: "Lateral Dir.", x: 84, y: 75 },
      { slotId: "s-5", role: "LMF", label: "Meia Esq.", x: 17, y: 48 },
      { slotId: "s-6", role: "DMF", label: "Volante", x: 39, y: 57 },
      { slotId: "s-7", role: "CMF", label: "Meia Central", x: 61, y: 50 },
      { slotId: "s-8", role: "RMF", label: "Meia Dir.", x: 83, y: 48 },
      { slotId: "s-9", role: "SS", label: "Segundo Atac.", x: 36, y: 21 },
      { slotId: "s-10", role: "CF", label: "Centroavante", x: 64, y: 17 },
    ],
  },
  {
    id: "4-4-2-diamond",
    name: "4-4-2 Losango",
    shortName: "4-4-2 Los.",
    tagline: "Clássico PES 6 com volante pivô, dois interiores e camisa 10.",
    defaultMentality: "balanced",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 16, y: 74 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 38, y: 77 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 62, y: 77 },
      { slotId: "s-4", role: "RB", label: "Lateral Dir.", x: 84, y: 74 },
      { slotId: "s-5", role: "DMF", label: "Volante", x: 50, y: 61 },
      { slotId: "s-6", role: "CMF", label: "Interior Esq.", x: 28, y: 49 },
      { slotId: "s-7", role: "CMF", label: "Interior Dir.", x: 72, y: 49 },
      { slotId: "s-8", role: "AMF", label: "Meia Armador", x: 50, y: 35 },
      { slotId: "s-9", role: "SS", label: "Segundo Atac.", x: 36, y: 21 },
      { slotId: "s-10", role: "CF", label: "Centroavante", x: 64, y: 17 },
    ],
  },
  {
    id: "4-2-3-1",
    name: "4-2-3-1 Equilibrado",
    shortName: "4-2-3-1",
    tagline: "Dupla proteção de volantes com trio criativo atrás do camisa 9.",
    defaultMentality: "balanced",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 16, y: 75 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 38, y: 77 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 62, y: 77 },
      { slotId: "s-4", role: "RB", label: "Lateral Dir.", x: 84, y: 75 },
      { slotId: "s-5", role: "DMF", label: "Volante Esq.", x: 37, y: 59 },
      { slotId: "s-6", role: "DMF", label: "Volante Dir.", x: 63, y: 59 },
      { slotId: "s-7", role: "LMF", label: "Meia-Ponta E", x: 20, y: 37 },
      { slotId: "s-8", role: "AMF", label: "Meia Armador", x: 50, y: 35 },
      { slotId: "s-9", role: "RMF", label: "Meia-Ponta D", x: 80, y: 37 },
      { slotId: "s-10", role: "CF", label: "Centroavante", x: 50, y: 16 },
    ],
  },
  {
    id: "4-3-1-2",
    name: "4-3-1-2 Compacto",
    shortName: "4-3-1-2",
    tagline: "Domínio central com 3 meio-campistas, 1 enganche e 2 atacantes.",
    defaultMentality: "balanced",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 16, y: 74 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 38, y: 77 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 62, y: 77 },
      { slotId: "s-4", role: "RB", label: "Lateral Dir.", x: 84, y: 74 },
      { slotId: "s-5", role: "CMF", label: "Meia Esq.", x: 27, y: 54 },
      { slotId: "s-6", role: "DMF", label: "Volante Central", x: 50, y: 58 },
      { slotId: "s-7", role: "CMF", label: "Meia Dir.", x: 73, y: 54 },
      { slotId: "s-8", role: "AMF", label: "Meia Armador", x: 50, y: 35 },
      { slotId: "s-9", role: "CF", label: "Atacante Esq.", x: 36, y: 17 },
      { slotId: "s-10", role: "CF", label: "Atacante Dir.", x: 64, y: 17 },
    ],
  },
  {
    id: "3-5-2",
    name: "3-5-2 Três Zagueiros",
    shortName: "3-5-2",
    tagline: "Linha de 3 zagueiros com alas longos e superioridade no meio.",
    defaultMentality: "balanced",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "CB", label: "Zagueiro Esq.", x: 27, y: 76 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Cent.", x: 50, y: 78 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 73, y: 76 },
      { slotId: "s-4", role: "LWB", label: "Ala Esq.", x: 15, y: 58 },
      { slotId: "s-5", role: "DMF", label: "Volante", x: 39, y: 58 },
      { slotId: "s-6", role: "CMF", label: "Meia Central", x: 61, y: 54 },
      { slotId: "s-7", role: "RWB", label: "Ala Dir.", x: 85, y: 58 },
      { slotId: "s-8", role: "AMF", label: "Meia Armador", x: 50, y: 37 },
      { slotId: "s-9", role: "SS", label: "Segundo Atac.", x: 36, y: 21 },
      { slotId: "s-10", role: "CF", label: "Centroavante", x: 64, y: 17 },
    ],
  },
  {
    id: "3-4-3",
    name: "3-4-3 Pressão Total",
    shortName: "3-4-3",
    tagline: "Máxima vocação ofensiva com 3 zagueiros, 4 no meio e tridente.",
    defaultMentality: "attacking",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "CB", label: "Zagueiro Esq.", x: 27, y: 76 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Cent.", x: 50, y: 78 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 73, y: 76 },
      { slotId: "s-4", role: "LMF", label: "Meia-Ala Esq.", x: 16, y: 49 },
      { slotId: "s-5", role: "CMF", label: "Meia Esq.", x: 39, y: 53 },
      { slotId: "s-6", role: "CMF", label: "Meia Dir.", x: 61, y: 53 },
      { slotId: "s-7", role: "RMF", label: "Meia-Ala Dir.", x: 84, y: 49 },
      { slotId: "s-8", role: "LWF", label: "Ponta Esq.", x: 20, y: 23 },
      { slotId: "s-9", role: "CF", label: "Centroavante", x: 50, y: 15 },
      { slotId: "s-10", role: "RWF", label: "Ponta Dir.", x: 80, y: 23 },
    ],
  },
  {
    id: "5-3-2",
    name: "5-3-2 Bloco Baixo",
    shortName: "5-3-2",
    tagline: "Cinco defensores fechando a área para contra-atacar com 2 homens.",
    defaultMentality: "defensive",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 14, y: 73 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 32, y: 76 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Cent.", x: 50, y: 78 },
      { slotId: "s-4", role: "CB", label: "Zagueiro Dir.", x: 68, y: 76 },
      { slotId: "s-5", role: "RB", label: "Lateral Dir.", x: 86, y: 73 },
      { slotId: "s-6", role: "CMF", label: "Meia Esq.", x: 28, y: 51 },
      { slotId: "s-7", role: "DMF", label: "Volante", x: 50, y: 56 },
      { slotId: "s-8", role: "CMF", label: "Meia Dir.", x: 72, y: 51 },
      { slotId: "s-9", role: "SS", label: "Segundo Atac.", x: 37, y: 21 },
      { slotId: "s-10", role: "CF", label: "Centroavante", x: 63, y: 18 },
    ],
  },
  {
    id: "4-5-1",
    name: "4-5-1 Controle",
    shortName: "4-5-1",
    tagline: "Meio-campo superpovoado com 5 peças controlando ritmo e espaços.",
    defaultMentality: "defensive",
    slots: [
      { slotId: "s-0", role: "GK", label: "Goleiro", x: 50, y: 90 },
      { slotId: "s-1", role: "LB", label: "Lateral Esq.", x: 16, y: 75 },
      { slotId: "s-2", role: "CB", label: "Zagueiro Esq.", x: 38, y: 77 },
      { slotId: "s-3", role: "CB", label: "Zagueiro Dir.", x: 62, y: 77 },
      { slotId: "s-4", role: "RB", label: "Lateral Dir.", x: 84, y: 75 },
      { slotId: "s-5", role: "LMF", label: "Meia Esq.", x: 16, y: 44 },
      { slotId: "s-6", role: "DMF", label: "Volante Esq.", x: 37, y: 58 },
      { slotId: "s-7", role: "CMF", label: "Meia Central", x: 63, y: 54 },
      { slotId: "s-8", role: "AMF", label: "Meia Armador", x: 50, y: 38 },
      { slotId: "s-9", role: "RMF", label: "Meia Dir.", x: 84, y: 44 },
      { slotId: "s-10", role: "CF", label: "Centroavante", x: 50, y: 16 },
    ],
  },
];

export const FORMATION_MAP: Readonly<Record<FormationId, FormationDefinition>> =
  Object.fromEntries(
    FORMATIONS_CATALOG.map((formation) => [formation.id, formation]),
  ) as Record<FormationId, FormationDefinition>;

export const GAME_PLAN_META: ReadonlyArray<{
  id: GamePlanId;
  name: string;
  shortLabel: string;
  description: string;
  defaultFormation: FormationId;
}> = [
  {
    id: "plan_a",
    name: "Plano A • Titular",
    shortLabel: "Plano A",
    description: "Escalação base para iniciar partidas da temporada.",
    defaultFormation: "4-3-3",
  },
  {
    id: "plan_b",
    name: "Plano B • Ofensivo",
    shortLabel: "Plano B",
    description: "Variação agressiva para buscar o placar ou pressionar.",
    defaultFormation: "3-4-3",
  },
  {
    id: "plan_c",
    name: "Plano C • Defensivo",
    shortLabel: "Plano C",
    description: "Bloco compacto para segurar resultado fora de casa.",
    defaultFormation: "5-3-2",
  },
];

const ALL_TACTICAL_ROLES: readonly TacticalRoleCode[] = [
  "GK",
  "SW",
  "CB",
  "LB",
  "RB",
  "LWB",
  "RWB",
  "DMF",
  "CMF",
  "LMF",
  "RMF",
  "AMF",
  "LWF",
  "RWF",
  "SS",
  "CF",
];

const ROLE_SET = new Set<string>(ALL_TACTICAL_ROLES);

export function normalizeTacticalRole(raw: string): TacticalRoleCode {
  const upper = raw.trim().toUpperCase();
  if (ROLE_SET.has(upper)) {
    return upper as TacticalRoleCode;
  }
  const cat = getPositionCategory(upper);
  if (cat === "GK") return "GK";
  if (cat === "DEF") return "CB";
  if (cat === "MID") return "CMF";
  return "CF";
}

export function isSquadViewTab(value: string): value is SquadViewTab {
  return value === "tactics" || value === "roster" || value === "strategy";
}

/**
 * Mapeamento de compatibilidade PES 6 entre posições adjacentes (penalidade de OVR).
 * Quanto menor a penalidade, maior a naturalidade tática do atleta naquela faixa.
 */
const ADJACENT_ROLE_PENALTIES: Record<
  TacticalRoleCode,
  Partial<Record<TacticalRoleCode, number>>
> = {
  GK: {},
  SW: { CB: 2, DMF: 5, LB: 6, RB: 6 },
  CB: { SW: 2, LB: 5, RB: 5, DMF: 5 },
  LB: { LWB: 2, CB: 5, RB: 4, LMF: 4, DMF: 7 },
  RB: { RWB: 2, CB: 5, LB: 4, RMF: 4, DMF: 7 },
  LWB: { LB: 2, LMF: 2, RWB: 4, LWF: 6, CB: 7 },
  RWB: { RB: 2, RMF: 2, LWB: 4, RWF: 6, CB: 7 },
  DMF: { CMF: 3, CB: 4, SW: 4, AMF: 7, LMF: 7, RMF: 7 },
  CMF: { DMF: 3, AMF: 3, LMF: 4, RMF: 4, SS: 7 },
  LMF: { LWF: 3, LWB: 3, CMF: 4, RMF: 3, AMF: 4, LB: 5 },
  RMF: { RWF: 3, RWB: 3, CMF: 4, LMF: 3, AMF: 4, RB: 5 },
  AMF: { CMF: 3, SS: 3, LMF: 4, RMF: 4, LWF: 5, RWF: 5, CF: 6 },
  LWF: { LMF: 3, SS: 3, RWF: 3, CF: 4, AMF: 5, LWB: 7 },
  RWF: { RMF: 3, SS: 3, LWF: 3, CF: 4, AMF: 5, RWB: 7 },
  SS: { CF: 2, AMF: 3, LWF: 3, RWF: 3, LMF: 5, RMF: 5 },
  CF: { SS: 2, LWF: 4, RWF: 4, AMF: 6 },
};

const DEFAULT_SECONDARY_BY_ROLE: Record<TacticalRoleCode, readonly TacticalRoleCode[]> = {
  GK: [],
  SW: ["CB"],
  CB: ["SW"],
  LB: ["LWB"],
  RB: ["RWB"],
  LWB: ["LB", "LMF"],
  RWB: ["RB", "RMF"],
  DMF: ["CMF"],
  CMF: ["DMF", "AMF"],
  LMF: ["LWF", "LWB"],
  RMF: ["RWF", "RWB"],
  AMF: ["CMF", "SS"],
  LWF: ["LMF", "SS"],
  RWF: ["RMF", "SS"],
  SS: ["CF", "AMF"],
  CF: ["SS"],
};

const KNOWN_PLAYER_OVERRIDES: Readonly<
  Record<
    string,
    {
      secondaryPositions: readonly TacticalRoleCode[];
      preferredFoot: PlayerPreferredFoot;
    }
  >
> = {
  "Del Piero": { secondaryPositions: ["CF", "AMF", "LWF"], preferredFoot: "right" },
  Nedvěd: { secondaryPositions: ["LMF", "CMF", "SS"], preferredFoot: "right" },
  Zambrotta: { secondaryPositions: ["LB", "RWB", "RMF"], preferredFoot: "right" },
  Thuram: { secondaryPositions: ["RB"], preferredFoot: "right" },
  Chiellini: { secondaryPositions: ["CB"], preferredFoot: "left" },
  Camoranesi: { secondaryPositions: ["RWF", "CMF"], preferredFoot: "right" },
  Ibrahimović: { secondaryPositions: ["SS"], preferredFoot: "right" },
  Henry: { secondaryPositions: ["LWF", "SS"], preferredFoot: "right" },
  "Van Persie": { secondaryPositions: ["CF", "RWF", "AMF"], preferredFoot: "left" },
  Fàbregas: { secondaryPositions: ["AMF", "DMF"], preferredFoot: "right" },
  Rosický: { secondaryPositions: ["LMF", "CMF"], preferredFoot: "right" },
  Gallas: { secondaryPositions: ["LB", "RB"], preferredFoot: "right" },
  "Roberto Carlos": { secondaryPositions: ["LWB", "LMF"], preferredFoot: "left" },
  "Sergio Ramos": { secondaryPositions: ["CB"], preferredFoot: "right" },
  Zidane: { secondaryPositions: ["CMF", "LMF", "SS"], preferredFoot: "right" },
  Beckham: { secondaryPositions: ["CMF", "RWF"], preferredFoot: "right" },
  Robinho: { secondaryPositions: ["SS", "RWF", "LMF"], preferredFoot: "right" },
  Raúl: { secondaryPositions: ["CF", "AMF"], preferredFoot: "left" },
  Ronaldinho: { secondaryPositions: ["LWF", "AMF"], preferredFoot: "right" },
  Messi: { secondaryPositions: ["SS", "AMF", "RMF"], preferredFoot: "left" },
  Iniesta: { secondaryPositions: ["AMF", "LMF"], preferredFoot: "right" },
  Puyol: { secondaryPositions: ["RB", "LB"], preferredFoot: "right" },
  Maldini: { secondaryPositions: ["LB"], preferredFoot: "left" },
  Cafu: { secondaryPositions: ["RWB", "RMF"], preferredFoot: "right" },
  Pirlo: { secondaryPositions: ["CMF", "AMF"], preferredFoot: "right" },
  Seedorf: { secondaryPositions: ["AMF", "LMF", "RMF"], preferredFoot: "right" },
  Kaká: { secondaryPositions: ["SS", "CMF"], preferredFoot: "right" },
  Zanetti: { secondaryPositions: ["LB", "DMF", "RMF"], preferredFoot: "right" },
  Figo: { secondaryPositions: ["RMF", "AMF", "LWF"], preferredFoot: "right" },
  Adriano: { secondaryPositions: ["SS"], preferredFoot: "left" },
  "Cristiano Ronaldo": { secondaryPositions: ["LWF", "RMF", "LMF", "SS"], preferredFoot: "right" },
  Rooney: { secondaryPositions: ["SS", "AMF", "LWF"], preferredFoot: "right" },
  Giggs: { secondaryPositions: ["LWF", "AMF", "CMF"], preferredFoot: "left" },
  Lampard: { secondaryPositions: ["AMF", "DMF"], preferredFoot: "right" },
  Essien: { secondaryPositions: ["DMF", "RB"], preferredFoot: "right" },
  Robben: { secondaryPositions: ["RWF", "LMF", "SS"], preferredFoot: "left" },
  "Ashley Cole": { secondaryPositions: ["LWB"], preferredFoot: "left" },
  Gerrard: { secondaryPositions: ["AMF", "RMF", "DMF"], preferredFoot: "right" },
  Lahm: { secondaryPositions: ["RB", "LWB", "RWB"], preferredFoot: "right" },
  Ballack: { secondaryPositions: ["CMF", "DMF"], preferredFoot: "right" },
  Podolski: { secondaryPositions: ["CF", "LWF", "LMF"], preferredFoot: "left" },
};

interface BenchPlayerSeed {
  shirtNumber: number;
  name: string;
  position: TacticalRoleCode;
  secondaryPositions?: readonly TacticalRoleCode[];
  overall: number;
  age: number;
  preferredFoot?: PlayerPreferredFoot;
}

/**
 * Complemento de banco de reservas autêntico (PES 6) para clubes clássicos,
 * garantindo elencos completos de 18–20 jogadores (11 titulares + 7–9 reservas).
 */
const CLUB_BENCH_SUPPLEMENTS: Readonly<Record<string, readonly BenchPlayerSeed[]>> = {
  juv: [
    { shirtNumber: 14, name: "Balzaretti", position: "LB", secondaryPositions: ["LWB"], overall: 79, age: 24, preferredFoot: "left" },
    { shirtNumber: 2, name: "Birindelli", position: "RB", secondaryPositions: ["CB", "LB"], overall: 78, age: 31 },
    { shirtNumber: 6, name: "Kovač", position: "CB", secondaryPositions: ["DMF"], overall: 82, age: 32 },
    { shirtNumber: 20, name: "Blasi", position: "DMF", secondaryPositions: ["CMF", "RB"], overall: 80, age: 25 },
    { shirtNumber: 4, name: "Vieira", position: "DMF", secondaryPositions: ["CMF"], overall: 89, age: 29 },
    { shirtNumber: 23, name: "Giannichedda", position: "CMF", secondaryPositions: ["DMF"], overall: 80, age: 31 },
    { shirtNumber: 18, name: "Mutu", position: "LWF", secondaryPositions: ["SS", "LMF", "CF"], overall: 84, age: 27 },
    { shirtNumber: 25, name: "Zalayeta", position: "CF", secondaryPositions: ["SS"], overall: 80, age: 27 },
  ],
  ars: [
    { shirtNumber: 22, name: "Clichy", position: "LB", secondaryPositions: ["LWB"], overall: 82, age: 21, preferredFoot: "left" },
    { shirtNumber: 6, name: "Senderos", position: "CB", overall: 80, age: 21 },
    { shirtNumber: 20, name: "Djourou", position: "CB", secondaryPositions: ["DMF"], overall: 78, age: 19 },
    { shirtNumber: 16, name: "Flamini", position: "DMF", secondaryPositions: ["LB", "CMF"], overall: 80, age: 22 },
    { shirtNumber: 8, name: "Ljungberg", position: "RMF", secondaryPositions: ["LMF", "AMF", "RWF"], overall: 85, age: 29 },
    { shirtNumber: 9, name: "Júlio Baptista", position: "AMF", secondaryPositions: ["CF", "CMF"], overall: 83, age: 24 },
    { shirtNumber: 25, name: "Adebayor", position: "CF", secondaryPositions: ["SS"], overall: 82, age: 22 },
  ],
  rma: [
    { shirtNumber: 13, name: "Diego López", position: "GK", overall: 79, age: 24 },
    { shirtNumber: 6, name: "Helguera", position: "CB", secondaryPositions: ["DMF"], overall: 84, age: 31 },
    { shirtNumber: 2, name: "Salgado", position: "RB", secondaryPositions: ["RWB"], overall: 83, age: 30 },
    { shirtNumber: 15, name: "Raúl Bravo", position: "LB", secondaryPositions: ["CB"], overall: 78, age: 25, preferredFoot: "left" },
    { shirtNumber: 16, name: "Gravesen", position: "DMF", secondaryPositions: ["CMF"], overall: 82, age: 30 },
    { shirtNumber: 8, name: "Baptista", position: "CMF", secondaryPositions: ["AMF", "CF"], overall: 84, age: 24 },
    { shirtNumber: 11, name: "Cicinho", position: "RWB", secondaryPositions: ["RB", "RMF"], overall: 83, age: 26 },
    { shirtNumber: 19, name: "Cassano", position: "SS", secondaryPositions: ["LWF", "AMF"], overall: 84, age: 24 },
    { shirtNumber: 17, name: "Van Nistelrooy", position: "CF", overall: 91, age: 30 },
  ],
  bar: [
    { shirtNumber: 25, name: "Jorquera", position: "GK", overall: 77, age: 27 },
    { shirtNumber: 12, name: "Van Bronckhorst", position: "LB", secondaryPositions: ["LWB", "LMF"], overall: 83, age: 31, preferredFoot: "left" },
    { shirtNumber: 2, name: "Belletti", position: "RB", secondaryPositions: ["RWB", "RMF"], overall: 83, age: 30 },
    { shirtNumber: 23, name: "Oleguer", position: "CB", secondaryPositions: ["RB"], overall: 79, age: 26 },
    { shirtNumber: 15, name: "Edmílson", position: "DMF", secondaryPositions: ["CB"], overall: 84, age: 30 },
    { shirtNumber: 3, name: "Thiago Motta", position: "DMF", secondaryPositions: ["CMF"], overall: 81, age: 24, preferredFoot: "left" },
    { shirtNumber: 8, name: "Giuly", position: "RWF", secondaryPositions: ["RMF", "SS"], overall: 84, age: 30 },
    { shirtNumber: 7, name: "Guðjohnsen", position: "CF", secondaryPositions: ["SS", "AMF"], overall: 83, age: 28 },
    { shirtNumber: 18, name: "Ezquerro", position: "LWF", secondaryPositions: ["CF"], overall: 79, age: 29 },
    { shirtNumber: 22, name: "Saviola", position: "SS", secondaryPositions: ["CF", "RWF"], overall: 84, age: 24 },
  ],
  mil: [
    { shirtNumber: 16, name: "Kalac", position: "GK", overall: 78, age: 33 },
    { shirtNumber: 4, name: "Kaladze", position: "LB", secondaryPositions: ["CB"], overall: 84, age: 28, preferredFoot: "left" },
    { shirtNumber: 18, name: "Jankulovski", position: "LB", secondaryPositions: ["LMF", "LWB"], overall: 83, age: 29, preferredFoot: "left" },
    { shirtNumber: 5, name: "Costacurta", position: "CB", secondaryPositions: ["SW"], overall: 80, age: 40 },
    { shirtNumber: 23, name: "Ambrosini", position: "DMF", secondaryPositions: ["CMF"], overall: 83, age: 29 },
    { shirtNumber: 27, name: "Serginho", position: "LMF", secondaryPositions: ["LB", "LWF"], overall: 84, age: 35, preferredFoot: "left" },
    { shirtNumber: 20, name: "Gourcuff", position: "AMF", secondaryPositions: ["CMF", "RMF"], overall: 80, age: 20 },
    { shirtNumber: 11, name: "Gilardino", position: "CF", secondaryPositions: ["SS"], overall: 86, age: 24 },
    { shirtNumber: 17, name: "Šimić", position: "RB", secondaryPositions: ["CB"], overall: 80, age: 30 },
  ],
  int: [
    { shirtNumber: 1, name: "Toldo", position: "GK", overall: 85, age: 34 },
    { shirtNumber: 11, name: "Grosso", position: "LB", secondaryPositions: ["LWB", "LMF"], overall: 83, age: 28, preferredFoot: "left" },
    { shirtNumber: 13, name: "Maicon", position: "RB", secondaryPositions: ["RWB", "RMF"], overall: 85, age: 25 },
    { shirtNumber: 23, name: "Materazzi", position: "CB", overall: 86, age: 33, preferredFoot: "left" },
    { shirtNumber: 15, name: "Dacourt", position: "DMF", secondaryPositions: ["CMF"], overall: 81, age: 32 },
    { shirtNumber: 21, name: "Solari", position: "LMF", secondaryPositions: ["LWF", "AMF"], overall: 82, age: 29, preferredFoot: "left" },
    { shirtNumber: 20, name: "Recoba", position: "SS", secondaryPositions: ["AMF", "LWF"], overall: 85, age: 30, preferredFoot: "left" },
    { shirtNumber: 18, name: "Crespo", position: "CF", overall: 88, age: 31 },
    { shirtNumber: 9, name: "Julio Cruz", position: "CF", secondaryPositions: ["SS"], overall: 84, age: 32 },
  ],
  mun: [
    { shirtNumber: 29, name: "Kuszczak", position: "GK", overall: 79, age: 24 },
    { shirtNumber: 2, name: "Gary Neville", position: "RB", secondaryPositions: ["CB"], overall: 84, age: 31 },
    { shirtNumber: 4, name: "Heinze", position: "LB", secondaryPositions: ["CB"], overall: 85, age: 28, preferredFoot: "left" },
    { shirtNumber: 6, name: "Wes Brown", position: "CB", secondaryPositions: ["RB"], overall: 81, age: 26 },
    { shirtNumber: 22, name: "O'Shea", position: "RB", secondaryPositions: ["LB", "CB", "DMF"], overall: 80, age: 25 },
    { shirtNumber: 24, name: "Fletcher", position: "CMF", secondaryPositions: ["RMF", "DMF"], overall: 80, age: 22 },
    { shirtNumber: 13, name: "Park Ji-Sung", position: "LMF", secondaryPositions: ["RMF", "AMF", "CMF"], overall: 83, age: 25 },
    { shirtNumber: 20, name: "Solskjær", position: "CF", secondaryPositions: ["SS", "RWF"], overall: 84, age: 33 },
    { shirtNumber: 14, name: "Alan Smith", position: "CF", secondaryPositions: ["CMF", "SS"], overall: 81, age: 25 },
  ],
  che: [
    { shirtNumber: 23, name: "Cudicini", position: "GK", overall: 83, age: 33 },
    { shirtNumber: 20, name: "Paulo Ferreira", position: "RB", secondaryPositions: ["LB"], overall: 83, age: 27 },
    { shirtNumber: 18, name: "Bridge", position: "LB", secondaryPositions: ["LWB"], overall: 81, age: 26, preferredFoot: "left" },
    { shirtNumber: 9, name: "Boulahrouz", position: "CB", secondaryPositions: ["RB"], overall: 82, age: 24 },
    { shirtNumber: 13, name: "Ballack", position: "CMF", secondaryPositions: ["AMF", "DMF"], overall: 90, age: 30 },
    { shirtNumber: 12, name: "Mikel", position: "DMF", secondaryPositions: ["CMF"], overall: 79, age: 19 },
    { shirtNumber: 24, name: "Wright-Phillips", position: "RWF", secondaryPositions: ["RMF"], overall: 83, age: 24 },
    { shirtNumber: 21, name: "Kalou", position: "LWF", secondaryPositions: ["CF", "SS"], overall: 81, age: 21 },
    { shirtNumber: 7, name: "Shevchenko", position: "CF", secondaryPositions: ["SS"], overall: 92, age: 30 },
  ],
  liv: [
    { shirtNumber: 1, name: "Dudek", position: "GK", overall: 81, age: 33 },
    { shirtNumber: 3, name: "Finnan", position: "RB", secondaryPositions: ["RWB"], overall: 82, age: 30 },
    { shirtNumber: 5, name: "Agger", position: "CB", overall: 81, age: 21, preferredFoot: "left" },
    { shirtNumber: 12, name: "Fábio Aurélio", position: "LB", secondaryPositions: ["LMF"], overall: 81, age: 27, preferredFoot: "left" },
    { shirtNumber: 22, name: "Sissoko", position: "DMF", secondaryPositions: ["CMF"], overall: 82, age: 21 },
    { shirtNumber: 16, name: "Pennant", position: "RMF", secondaryPositions: ["RWF"], overall: 81, age: 23 },
    { shirtNumber: 7, name: "Kewell", position: "LMF", secondaryPositions: ["LWF", "AMF"], overall: 83, age: 28, preferredFoot: "left" },
    { shirtNumber: 11, name: "Mark González", position: "LWF", secondaryPositions: ["LMF"], overall: 80, age: 22, preferredFoot: "left" },
    { shirtNumber: 17, name: "Bellamy", position: "CF", secondaryPositions: ["SS", "RWF"], overall: 83, age: 27 },
    { shirtNumber: 9, name: "Fowler", position: "CF", overall: 81, age: 31 },
  ],
  bay: [
    { shirtNumber: 22, name: "Rensing", position: "GK", overall: 78, age: 22 },
    { shirtNumber: 2, name: "Sagnol", position: "RB", secondaryPositions: ["RWB"], overall: 85, age: 29 },
    { shirtNumber: 5, name: "Van Buyten", position: "CB", overall: 84, age: 28 },
    { shirtNumber: 6, name: "Demichelis", position: "CB", secondaryPositions: ["DMF"], overall: 83, age: 25 },
    { shirtNumber: 23, name: "Hargreaves", position: "DMF", secondaryPositions: ["CMF", "RB"], overall: 84, age: 25 },
    { shirtNumber: 20, name: "Salihamidžić", position: "RMF", secondaryPositions: ["RB", "LMF"], overall: 83, age: 29 },
    { shirtNumber: 7, name: "Scholl", position: "AMF", secondaryPositions: ["LMF", "SS"], overall: 83, age: 35 },
    { shirtNumber: 26, name: "Deisler", position: "RMF", secondaryPositions: ["AMF", "RWF"], overall: 84, age: 26 },
    { shirtNumber: 14, name: "Pizarro", position: "CF", secondaryPositions: ["SS"], overall: 85, age: 28 },
    { shirtNumber: 24, name: "Santa Cruz", position: "CF", secondaryPositions: ["SS"], overall: 82, age: 25 },
  ],
  pal: [
    { shirtNumber: 1, name: "Diego Cavalieri", position: "GK", overall: 78, age: 23 },
    { shirtNumber: 6, name: "Lúcio", position: "LB", secondaryPositions: ["LWB", "LMF"], overall: 79, age: 27, preferredFoot: "left" },
    { shirtNumber: 13, name: "Nen", position: "CB", overall: 77, age: 25 },
    { shirtNumber: 14, name: "Dininho", position: "CB", overall: 78, age: 31 },
    { shirtNumber: 8, name: "Corrêa", position: "CMF", secondaryPositions: ["DMF", "RMF"], overall: 79, age: 25 },
    { shirtNumber: 15, name: "Alceu", position: "DMF", secondaryPositions: ["CB"], overall: 77, age: 22 },
    { shirtNumber: 18, name: "Valdivia", position: "AMF", secondaryPositions: ["SS", "LMF"], overall: 82, age: 23 },
    { shirtNumber: 11, name: "Roger", position: "LMF", secondaryPositions: ["LWF", "AMF"], overall: 78, age: 24, preferredFoot: "left" },
    { shirtNumber: 17, name: "Osmar", position: "CF", overall: 77, age: 26 },
    { shirtNumber: 19, name: "Washington", position: "CF", secondaryPositions: ["SS"], overall: 78, age: 28 },
  ],
};

function fnv1a32(input: string, initialSeed = 0x811c9dc5): number {
  let hash = initialSeed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function seededRange(seed: string, min: number, max: number): number {
  if (max <= min) return min;
  return min + (fnv1a32(seed) % (max - min + 1));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function buildAttributesFromSeed(
  seedKey: string,
  overall: number,
  category: PositionCategory,
): Pes6Attributes {
  const jitter = (key: string) => seededRange(`${seedKey}:${key}`, -3, 3);
  const c = (v: number) => clamp(Math.round(v), 40, 99);
  const isGk = category === "GK";
  const isDef = category === "DEF";
  const isMid = category === "MID";
  const isFwd = category === "FWD";

  return {
    topSpeed: c(overall - (isGk ? 24 : isDef ? 4 : isMid ? 2 : -2) + jitter("ts")),
    acceleration: c(overall - (isGk ? 23 : isDef ? 5 : isMid ? 1 : -2) + jitter("ac")),
    agility: c(overall - (isGk ? 8 : isDef ? 6 : 0) + jitter("ag")),
    balance: c(overall - (isGk ? 6 : isDef ? -2 : 2) + jitter("ba")),
    jump: c(overall - (isGk ? 2 : isDef ? 1 : 6) + jitter("ju")),
    stamina: c(overall - (isGk ? 20 : isMid ? -2 : 2) + jitter("st")),
    condition: c(overall - 3 + jitter("co")),
    attack: c(overall - (isGk ? 42 : isDef ? 18 : isMid ? 5 : -2) + jitter("at")),
    shotAccuracy: c(overall - (isGk ? 44 : isDef ? 20 : isMid ? 6 : -2) + jitter("sa")),
    shotPower: c(overall - (isGk ? 14 : isDef ? 8 : isMid ? 2 : -1) + jitter("sp")),
    shotTechnique: c(overall - (isGk ? 42 : isDef ? 19 : isMid ? 4 : -2) + jitter("stq")),
    header: c(overall - (isGk ? 32 : isDef ? 2 : isMid ? 10 : 4) + jitter("he")),
    freeKickAccuracy: c(overall - (isGk ? 38 : isDef ? 18 : isMid ? 6 : 7) + jitter("fk")),
    curling: c(overall - (isGk ? 36 : isDef ? 16 : isMid ? 4 : 5) + jitter("cu")),
    shortPassAccuracy: c(overall - (isGk ? 22 : isDef ? 9 : isMid ? -2 : 6) + jitter("spa")),
    shortPassSpeed: c(overall - (isGk ? 22 : isDef ? 8 : isMid ? -1 : 7) + jitter("sps")),
    longPassAccuracy: c(overall - (isGk ? 14 : isDef ? 8 : isMid ? -1 : 10) + jitter("lpa")),
    longPassSpeed: c(overall - (isGk ? 12 : isDef ? 7 : isMid ? 0 : 9) + jitter("lps")),
    teamwork: c(overall - 2 + jitter("tw")),
    dribbleAccuracy: c(overall - (isGk ? 38 : isDef ? 14 : isMid ? 1 : -1) + jitter("da")),
    dribbleSpeed: c(overall - (isGk ? 38 : isDef ? 13 : isMid ? 2 : -1) + jitter("ds")),
    technique: c(overall - (isGk ? 34 : isDef ? 12 : isMid ? -1 : -1) + jitter("te")),
    weakFootFrequency: c(overall - 12 + jitter("wff")),
    weakFootAccuracy: c(overall - 14 + jitter("wfa")),
    defense: c(overall - (isGk ? 30 : isDef ? -3 : isMid ? 10 : 32) + jitter("df")),
    response: c(overall - (isGk ? -2 : isDef ? 1 : isMid ? 2 : 1) + jitter("rs")),
    aggressiveness: c(overall - (isGk ? 16 : isDef ? 2 : isMid ? 4 : 6) + jitter("agr")),
    mentality: c(overall - 2 + jitter("me")),
    goalkeepingSkills: c(isGk ? overall + 1 + jitter("gk") : 44 + (isFwd ? 0 : 4)),
  };
}

function estimatePlayerEconomy(overall: number, age: number): {
  salary: number;
  marketValue: number;
  releaseClause: number;
} {
  // Aritmética inteira em pontos-base (sem ponto flutuante binário em valores monetários)
  const tierFactor = Math.max(1, overall - 68);
  const ageFactorBps = age <= 24 ? 118 : age <= 30 ? 100 : 78;
  const rawMarket = Math.round(
    (tierFactor * tierFactor * 68_000 * ageFactorBps) / 100,
  );
  const marketValue = Math.max(
    450_000,
    Math.round(rawMarket / 50_000) * 50_000,
  );
  const rawSalary = Math.round((marketValue * 85) / 1_000);
  const salary = Math.max(85_000, Math.round(rawSalary / 5_000) * 5_000);
  const rawClause = Math.round((marketValue * 145) / 100);
  const releaseClause = Math.round(rawClause / 50_000) * 50_000;
  return { salary, marketValue, releaseClause };
}

function pickUniqueShirtNumber(preferred: number, used: Set<number>): number {
  if (
    Number.isInteger(preferred) &&
    preferred >= 1 &&
    preferred <= 99 &&
    !used.has(preferred)
  ) {
    used.add(preferred);
    return preferred;
  }
  for (let num = 1; num <= 99; num += 1) {
    if (!used.has(num)) {
      used.add(num);
      return num;
    }
  }
  return 99;
}

function pickFormArrow(seed: string): PlayerFormArrow {
  const roll = seededRange(seed, 0, 99);
  if (roll < 16) return "up";
  if (roll < 48) return "slight_up";
  if (roll < 82) return "flat";
  if (roll < 95) return "slight_down";
  return "down";
}

/**
 * Avalia o rendimento efetivo (OVR) de um atleta atuando em determinada função PES 6.
 */
export function evaluatePlayerAtRole(
  player: Pick<SquadPlayer, "overall" | "position" | "secondaryPositions" | "positionCategory">,
  targetRole: TacticalRoleCode,
): EffectiveRoleEvaluation {
  if (player.position === targetRole) {
    return {
      effectiveOverall: player.overall,
      delta: 0,
      fit: "natural",
      fitLabel: "Posição Natural",
    };
  }

  if (player.secondaryPositions.includes(targetRole)) {
    const effectiveOverall = clamp(player.overall - 1, 40, 99);
    return {
      effectiveOverall,
      delta: effectiveOverall - player.overall,
      fit: "adapted",
      fitLabel: "Adaptado",
    };
  }

  // Goleiro fora do gol ou atleta de linha no gol sofre penalidade severa do PES 6
  if (player.position === "GK" || targetRole === "GK") {
    const effectiveOverall = clamp(player.overall - 28, 40, 99);
    return {
      effectiveOverall,
      delta: effectiveOverall - player.overall,
      fit: "out_of_position",
      fitLabel: "Fora de Posição",
    };
  }

  const adjacentPenalty = ADJACENT_ROLE_PENALTIES[player.position]?.[targetRole];
  if (adjacentPenalty !== undefined) {
    const effectiveOverall = clamp(player.overall - adjacentPenalty, 40, 99);
    return {
      effectiveOverall,
      delta: effectiveOverall - player.overall,
      fit: adjacentPenalty <= 3 ? "adapted" : "improvised",
      fitLabel: adjacentPenalty <= 3 ? "Adaptado" : "Improvisado",
    };
  }

  // Penalidade entre setores diferentes (ex.: atacante na zaga)
  const targetCategory = getPositionCategory(targetRole);
  if (player.positionCategory === targetCategory) {
    const effectiveOverall = clamp(player.overall - 6, 40, 99);
    return {
      effectiveOverall,
      delta: effectiveOverall - player.overall,
      fit: "improvised",
      fitLabel: "Improvisado",
    };
  }

  const sectorDistance = Math.abs(
    sectorIndex(player.positionCategory) - sectorIndex(targetCategory),
  );
  const penalty = sectorDistance === 1 ? 10 : 16;
  const effectiveOverall = clamp(player.overall - penalty, 40, 99);
  return {
    effectiveOverall,
    delta: effectiveOverall - player.overall,
    fit: "out_of_position",
    fitLabel: "Fora de Posição",
  };
}

function sectorIndex(category: PositionCategory): number {
  if (category === "GK") return 0;
  if (category === "DEF") return 1;
  if (category === "MID") return 2;
  return 3;
}

/**
 * Deriva automaticamente a posição tática oficial do PES 6 a partir das
 * coordenadas normalizadas no gramado (x: 0..100, y: 0..100 onde topo é ataque).
 */
export function derivePes6RoleFromCoords(
  x: number,
  y: number,
  isGoalkeeperSlot: boolean,
): TacticalRoleCode {
  if (isGoalkeeperSlot) return "GK";

  const clampedX = clamp(x, 10, 90);
  const clampedY = clamp(y, 12, 82);

  // Linha defensiva (y >= 67)
  if (clampedY >= 67) {
    if (clampedX <= 26) return clampedY < 72 ? "LWB" : "LB";
    if (clampedX >= 74) return clampedY < 72 ? "RWB" : "RB";
    if (clampedY >= 79) return "SW";
    return "CB";
  }

  // Faixa de volantes e alas defensivos (56 <= y < 67)
  if (clampedY >= 56) {
    if (clampedX <= 24) return "LWB";
    if (clampedX >= 76) return "RWB";
    return "DMF";
  }

  // Faixa central de meio-campo (42 <= y < 56)
  if (clampedY >= 42) {
    if (clampedX <= 25) return "LMF";
    if (clampedX >= 75) return "RMF";
    return "CMF";
  }

  // Faixa de armação / meias abertos (30 <= y < 42)
  if (clampedY >= 30) {
    if (clampedX <= 26) return "LMF";
    if (clampedX >= 74) return "RMF";
    return "AMF";
  }

  // Terço final / ataque (y < 30)
  if (clampedX <= 29) return "LWF";
  if (clampedX >= 71) return "RWF";
  if (clampedY >= 20) return "SS";
  return "CF";
}

/**
 * Algoritmo Húngaro (Kuhn-Munkres) para atribuição ótima máxima em grafo bipartido.
 * Encontra a combinação exata de jogadores × vagas que maximiza o score total.
 * Complexidade O(R^2 * C) com R=11 e C<=32 (< 0.1ms).
 */
export function solveMaxWeightAssignment(
  scoreMatrix: readonly (readonly number[])[],
): number[] {
  const numRows = scoreMatrix.length;
  if (numRows === 0) return [];
  const numCols = scoreMatrix[0]?.length ?? 0;
  if (numCols === 0) return Array.from({ length: numRows }, () => -1);

  // Valida matriz retangular e valores finitos para garantir terminação determinística
  let maxScore = -Infinity;
  let minScore = Infinity;
  for (let r = 0; r < numRows; r += 1) {
    const row = scoreMatrix[r];
    if (!row || row.length !== numCols) {
      return Array.from({ length: numRows }, () => -1);
    }
    for (let c = 0; c < numCols; c += 1) {
      const val = row[c];
      if (typeof val !== "number" || !Number.isFinite(val)) {
        return Array.from({ length: numRows }, () => -1);
      }
      if (val > maxScore) maxScore = val;
      if (val < minScore) minScore = val;
    }
  }
  if (!Number.isFinite(maxScore) || !Number.isFinite(minScore)) {
    return Array.from({ length: numRows }, () => -1);
  }

  const dim = Math.max(numRows, numCols);
  const span = Math.max(1, maxScore - minScore);
  const dummyCost = span + 1_000_000;

  // Converte maximização em minimização com custos finitos não-negativos (1-indexed)
  const cost: number[][] = Array.from({ length: dim + 1 }, () =>
    Array.from({ length: dim + 1 }, () => 0),
  );
  for (let r = 1; r <= dim; r += 1) {
    for (let c = 1; c <= dim; c += 1) {
      if (r <= numRows && c <= numCols) {
        cost[r]![c] = maxScore - scoreMatrix[r - 1]![c - 1]!;
      } else {
        cost[r]![c] = dummyCost;
      }
    }
  }

  const u = new Array<number>(dim + 1).fill(0);
  const v = new Array<number>(dim + 1).fill(0);
  const p = new Array<number>(dim + 1).fill(0);
  const way = new Array<number>(dim + 1).fill(0);

  for (let i = 1; i <= dim; i += 1) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(dim + 1).fill(Infinity);
    const used = new Array<boolean>(dim + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0]!;
      let delta = Infinity;
      let j1 = 0;

      for (let j = 1; j <= dim; j += 1) {
        if (!used[j]) {
          const cur = cost[i0]![j]! - u[i0]! - v[j]!;
          if (cur < minv[j]!) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j]! < delta) {
            delta = minv[j]!;
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= dim; j += 1) {
        if (used[j]) {
          u[p[j]!] = u[p[j]!]! + delta;
          v[j] = v[j]! - delta;
        } else {
          minv[j] = minv[j]! - delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0 !== 0);
  }

  const assignment = new Array<number>(numRows).fill(-1);
  for (let j = 1; j <= dim; j += 1) {
    const rowIdx = p[j]! - 1;
    const colIdx = j - 1;
    if (rowIdx >= 0 && rowIdx < numRows && colIdx >= 0 && colIdx < numCols) {
      assignment[rowIdx] = colIdx;
    }
  }
  return assignment;
}

/**
 * Monta o elenco completo (18–20 atletas) com atributos PES 6, contratos e
 * sobreposição em tempo real de evoluções vindas do Centro de Treinos.
 */
export function buildClubSquadRoster(params: {
  club: OnboardingClub;
  federationId: string;
  trainingState?: ClubTrainingState | null;
}): SquadPlayer[] {
  const { club, federationId, trainingState = null } = params;
  const isMatchingTrainingTenant = Boolean(
    trainingState &&
      trainingState.federationId === federationId &&
      trainingState.clubId === club.id,
  );
  const baseTrainingPlayers: TrainingRosterPlayer[] = isMatchingTrainingTenant
    ? trainingState!.players
    : buildClubTrainingRoster(club, federationId);

  const activeSessionByPlayerId = new Map<string, string>();
  if (isMatchingTrainingTenant && trainingState) {
    for (const session of trainingState.sessions) {
      if (
        session.status === "in_progress" ||
        session.status === "ready_to_claim"
      ) {
        activeSessionByPlayerId.set(session.playerId, session.drillShortLabel);
      }
    }
  }

  const usedNumbers = new Set<number>();
  const squadPlayers: SquadPlayer[] = [];

  const toSquadPlayer = (
    raw: TrainingRosterPlayer,
    override?: {
      secondaryPositions?: readonly TacticalRoleCode[];
      preferredFoot?: PlayerPreferredFoot;
    },
    index = 0,
  ): SquadPlayer => {
    const role = normalizeTacticalRole(raw.position);
    const known = KNOWN_PLAYER_OVERRIDES[raw.name];
    const secondary = [
      ...(override?.secondaryPositions ??
        known?.secondaryPositions ??
        DEFAULT_SECONDARY_BY_ROLE[role]),
    ].filter((pos) => pos !== role);

    const preferredFoot: PlayerPreferredFoot =
      override?.preferredFoot ??
      known?.preferredFoot ??
      (role === "LB" || role === "LWB" || role === "LMF" ? "left" : "right");

    const seed = `${federationId}:${club.id}:${raw.id}`;
    const economy = estimatePlayerEconomy(raw.overall, raw.age);
    const shirtNumber = pickUniqueShirtNumber(raw.shirtNumber, usedNumbers);

    const isFwd = raw.positionCategory === "FWD";
    const isMid = raw.positionCategory === "MID";
    const isGk = raw.positionCategory === "GK";

    const matchesSeason = seededRange(`${seed}:m`, 6, 11);
    const goalsSeason = isGk
      ? 0
      : isFwd
        ? seededRange(`${seed}:g`, 2, 11)
        : isMid
          ? seededRange(`${seed}:g`, 0, 5)
          : seededRange(`${seed}:g`, 0, 2);
    const assistsSeason = isGk
      ? 0
      : isMid
        ? seededRange(`${seed}:a`, 1, 7)
        : isFwd
          ? seededRange(`${seed}:a`, 1, 5)
          : seededRange(`${seed}:a`, 0, 2);

    const origins: readonly PlayerContractOrigin[] = [
      "base",
      "draft",
      "auction",
      "transfer",
    ];
    const contractOrigin =
      index < 4
        ? "base"
        : origins[seededRange(`${seed}:orig`, 0, origins.length - 1)]!;

    const trainingDrillLabel = activeSessionByPlayerId.get(raw.id) ?? null;

    return {
      id: raw.id,
      shirtNumber,
      name: raw.name,
      position: role,
      secondaryPositions: secondary,
      positionCategory: raw.positionCategory,
      overall: raw.overall,
      baseOverall: raw.baseOverall,
      age: raw.age,
      preferredFoot,
      formArrow: pickFormArrow(`${seed}:form`),
      availability: "available",
      unavailableReason: null,
      stamina: raw.attributes.stamina,
      attributes: { ...raw.attributes },
      specialSkills: [...raw.specialSkills],
      salary: economy.salary,
      marketValue: economy.marketValue,
      releaseClause: economy.releaseClause,
      contractSeasonsLeft: seededRange(`${seed}:ctr`, 1, 4),
      contractOrigin,
      transferListing: "none",
      goalsSeason,
      assistsSeason,
      matchesSeason,
      isTrainingActive: Boolean(trainingDrillLabel),
      trainingDrillLabel,
    };
  };

  for (let i = 0; i < baseTrainingPlayers.length; i += 1) {
    squadPlayers.push(toSquadPlayer(baseTrainingPlayers[i]!, undefined, i));
  }

  // Garante banco completo de 18+ atletas usando banco autêntico ou gerador balanceado
  const existingNames = new Set(squadPlayers.map((p) => p.name.toLowerCase()));
  const benchSeeds = CLUB_BENCH_SUPPLEMENTS[club.id] ?? [];

  for (let idx = 0; idx < benchSeeds.length; idx += 1) {
    const seed = benchSeeds[idx]!;
    if (existingNames.has(seed.name.toLowerCase())) continue;
    existingNames.add(seed.name.toLowerCase());

    const id = `${club.id}-sq-b-${idx + 1}`;
    const category = getPositionCategory(seed.position);
    const seedKey = `${federationId}:${club.id}:${id}`;
    const attributes = buildAttributesFromSeed(seedKey, seed.overall, category);
    const skills: Pes6SpecialSkillId[] =
      category === "GK"
        ? ["goleiro_1x1"]
        : category === "DEF"
          ? ["marcacao"]
          : category === "MID"
            ? ["passador"]
            : ["posicionamento"];

    const pseudoTraining: TrainingRosterPlayer = {
      id,
      shirtNumber: seed.shirtNumber,
      name: seed.name,
      position: seed.position,
      positionCategory: category,
      overall: seed.overall,
      baseOverall: seed.overall,
      age: seed.age,
      staminaLoad: 24,
      attributes,
      specialSkills: skills,
      completedDrillsCount: 0,
    };
    squadPlayers.push(
      toSquadPlayer(
        pseudoTraining,
        {
          secondaryPositions: seed.secondaryPositions,
          preferredFoot: seed.preferredFoot,
        },
        squadPlayers.length,
      ),
    );
  }

  // Fallback para clubes genéricos/personalizados: completa até 18 jogadores balanceados
  const fallbackPool: readonly BenchPlayerSeed[] = [
    { shirtNumber: 12, name: `Goleiro Reserva (${club.abbreviation})`, position: "GK", overall: 77, age: 24 },
    { shirtNumber: 2, name: `Lateral Direito (${club.abbreviation})`, position: "RB", overall: 80, age: 25 },
    { shirtNumber: 3, name: `Lateral Esquerdo (${club.abbreviation})`, position: "LB", overall: 80, age: 24, preferredFoot: "left" },
    { shirtNumber: 13, name: `Zagueiro de Área (${club.abbreviation})`, position: "CB", overall: 81, age: 27 },
    { shirtNumber: 14, name: `Zagueiro Veloz (${club.abbreviation})`, position: "CB", overall: 79, age: 22 },
    { shirtNumber: 15, name: `Líbero Tático (${club.abbreviation})`, position: "CB", overall: 78, age: 29 },
    { shirtNumber: 5, name: `Primeiro Volante (${club.abbreviation})`, position: "DMF", overall: 81, age: 26 },
    { shirtNumber: 16, name: `Volante Construtor (${club.abbreviation})`, position: "DMF", overall: 79, age: 23 },
    { shirtNumber: 17, name: `Meia Box-to-Box (${club.abbreviation})`, position: "CMF", overall: 80, age: 25 },
    { shirtNumber: 18, name: `Meia Esquerda (${club.abbreviation})`, position: "LMF", overall: 79, age: 23, preferredFoot: "left" },
    { shirtNumber: 19, name: `Meia Direita (${club.abbreviation})`, position: "RMF", overall: 80, age: 24 },
    { shirtNumber: 20, name: `Camisa 10 Reserva (${club.abbreviation})`, position: "AMF", overall: 80, age: 22 },
    { shirtNumber: 21, name: `Ponta Esquerda (${club.abbreviation})`, position: "LWF", overall: 80, age: 21 },
    { shirtNumber: 22, name: `Segundo Atacante (${club.abbreviation})`, position: "SS", overall: 81, age: 24 },
    { shirtNumber: 23, name: `Centroavante Área (${club.abbreviation})`, position: "CF", overall: 80, age: 26 },
  ];

  let fallbackCursor = 0;
  while (squadPlayers.length < 18 && fallbackCursor < fallbackPool.length) {
    const seed = fallbackPool[fallbackCursor]!;
    fallbackCursor += 1;
    if (existingNames.has(seed.name.toLowerCase())) continue;
    existingNames.add(seed.name.toLowerCase());

    const id = `${club.id}-sq-gen-${fallbackCursor}`;
    const category = getPositionCategory(seed.position);
    const seedKey = `${federationId}:${club.id}:${id}`;
    const attributes = buildAttributesFromSeed(seedKey, seed.overall, category);

    const pseudoTraining: TrainingRosterPlayer = {
      id,
      shirtNumber: seed.shirtNumber,
      name: seed.name,
      position: seed.position,
      positionCategory: category,
      overall: seed.overall,
      baseOverall: seed.overall,
      age: seed.age,
      staminaLoad: 22,
      attributes,
      specialSkills: [],
      completedDrillsCount: 0,
    };
    squadPlayers.push(
      toSquadPlayer(
        pseudoTraining,
        { preferredFoot: seed.preferredFoot },
        squadPlayers.length,
      ),
    );
  }

  return squadPlayers;
}

export function buildFederationSquadRules(params: {
  club: OnboardingClub;
  seasonLabel: string;
}): SquadFederationRules {
  const { club, seasonLabel } = params;
  // Teto salarial realista compatível com porte da divisão
  const salaryCap =
    club.divisionLevel === 1
      ? 95_000_000
      : club.divisionLevel === 2
        ? 62_000_000
        : 40_000_000;

  return {
    minSquadSize: 16,
    maxSquadSize: 26,
    salaryCap,
    currencySymbol: club.currencySymbol || "€",
    seasonLabel,
  };
}

function buildEmptySlotsForFormation(
  formationId: FormationId,
): PitchSlotAssignment[] {
  const def = FORMATION_MAP[formationId];
  return def.slots.map((slot) => ({
    slotId: slot.slotId,
    defaultRole: slot.role,
    role: slot.role,
    defaultX: slot.x,
    defaultY: slot.y,
    x: slot.x,
    y: slot.y,
    isCustomPosition: false,
    playerId: null,
  }));
}

/**
 * Calcula a atribuição matematicamente ótima dos 11 titulares para uma lista de vagas.
 */
export function computeOptimalSlotsAssignment(params: {
  slots: readonly PitchSlotAssignment[];
  players: readonly SquadPlayer[];
}): {
  assignedSlots: PitchSlotAssignment[];
  totalEffectiveOverall: number;
  totalFitBonus: number;
} {
  const { slots, players } = params;
  if (slots.length === 0 || players.length === 0) {
    return {
      assignedSlots: slots.map((slot) => ({ ...slot, playerId: null })),
      totalEffectiveOverall: 0,
      totalFitBonus: 0,
    };
  }

  const healthyPlayers = players.filter((p) => p.availability === "available");
  const candidatePool =
    healthyPlayers.length >= slots.length ? healthyPlayers : [...players];

  // Pontuação inteira escalada (×100) eliminando deriva de ponto flutuante no Húngaro
  const scoreMatrix: number[][] = slots.map((slot) =>
    candidatePool.map((player) => {
      const evaluation = evaluatePlayerAtRole(player, slot.role);
      const naturalBonus =
        evaluation.fit === "natural"
          ? 45
          : evaluation.fit === "adapted"
            ? 20
            : 0;
      const availabilityPenalty = player.availability === "available" ? 0 : 12_000;
      return evaluation.effectiveOverall * 100 + naturalBonus - availabilityPenalty;
    }),
  );

  const chosenIndices = solveMaxWeightAssignment(scoreMatrix);
  let totalEffectiveOverall = 0;
  let totalFitBonus = 0;

  const assignedSlots = slots.map((slot, idx) => {
    const colIdx = chosenIndices[idx] ?? -1;
    const chosenPlayer =
      colIdx >= 0 && colIdx < candidatePool.length
        ? candidatePool[colIdx]!
        : null;
    if (chosenPlayer) {
      const evaluation = evaluatePlayerAtRole(chosenPlayer, slot.role);
      totalEffectiveOverall += evaluation.effectiveOverall;
      totalFitBonus +=
        evaluation.fit === "natural"
          ? 2
          : evaluation.fit === "adapted"
            ? 1
            : 0;
    }
    return {
      ...slot,
      playerId: chosenPlayer?.id ?? null,
    };
  });

  return { assignedSlots, totalEffectiveOverall, totalFitBonus };
}

function scorePlayerForSetPiece(
  player: SquadPlayer,
  role: SetPieceRoleKey,
): number {
  const attrs = player.attributes;
  const hasSkill = (skill: Pes6SpecialSkillId) =>
    player.specialSkills.includes(skill) ? 10 : 0;

  switch (role) {
    case "captain":
      return (
        attrs.mentality * 1.4 +
        attrs.teamwork * 1.1 +
        player.age * 0.6 +
        player.overall * 0.5
      );
    case "shortFreeKick":
      return (
        attrs.freeKickAccuracy * 1.6 +
        attrs.curling * 1.1 +
        attrs.shotAccuracy * 0.5
      );
    case "longFreeKick":
      return (
        attrs.shotPower * 1.2 +
        attrs.freeKickAccuracy * 1.1 +
        attrs.longPassAccuracy * 0.9
      );
    case "leftCorner":
      return (
        attrs.longPassAccuracy * 1.3 +
        attrs.curling * 1.2 +
        (player.preferredFoot === "right" ? 5 : 2)
      );
    case "rightCorner":
      return (
        attrs.longPassAccuracy * 1.3 +
        attrs.curling * 1.2 +
        (player.preferredFoot === "left" ? 5 : 2)
      );
    case "penalty":
      return (
        attrs.shotAccuracy * 1.2 +
        attrs.mentality * 1.1 +
        attrs.shotTechnique * 0.7 +
        hasSkill("penaltis")
      );
  }
}

export function computeRecommendedSetPieces(
  slots: readonly PitchSlotAssignment[],
  players: readonly SquadPlayer[],
): SetPieceAssignments {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const starters = slots
    .map((s) => (s.playerId ? playerMap.get(s.playerId) : undefined))
    .filter((p): p is SquadPlayer => Boolean(p));

  if (starters.length === 0) {
    return {
      captain: null,
      shortFreeKick: null,
      longFreeKick: null,
      leftCorner: null,
      rightCorner: null,
      penalty: null,
    };
  }

  const outfieldStarters = starters.filter((p) => p.positionCategory !== "GK");
  const kickPool = outfieldStarters.length > 0 ? outfieldStarters : starters;

  const pickBest = (pool: readonly SquadPlayer[], role: SetPieceRoleKey): string | null => {
    const sorted = [...pool].sort(
      (a, b) =>
        scorePlayerForSetPiece(b, role) - scorePlayerForSetPiece(a, role) ||
        b.overall - a.overall,
    );
    return sorted[0]?.id ?? null;
  };

  return {
    captain: pickBest(starters, "captain"),
    shortFreeKick: pickBest(kickPool, "shortFreeKick"),
    longFreeKick: pickBest(kickPool, "longFreeKick"),
    leftCorner: pickBest(kickPool, "leftCorner"),
    rightCorner: pickBest(kickPool, "rightCorner"),
    penalty: pickBest(kickPool, "penalty"),
  };
}

function buildDefaultInstructionsForPlan(
  planId: GamePlanId,
): TacticalInstructions {
  if (planId === "plan_b") {
    return {
      mentality: "attacking",
      defensiveLine: "high",
      pressing: "high_press",
      buildUp: "possession",
      quickStrategies: ["wing_play", "side_swap"],
    };
  }
  if (planId === "plan_c") {
    return {
      mentality: "defensive",
      defensiveLine: "low",
      pressing: "conservative",
      buildUp: "counter",
      quickStrategies: ["counter_attack", "total_defense"],
    };
  }
  return {
    mentality: "balanced",
    defensiveLine: "medium",
    pressing: "balanced",
    buildUp: "balanced",
    quickStrategies: ["counter_attack", "center_attack"],
  };
}

export function findBestFormationForRoster(
  players: readonly SquadPlayer[],
): {
  formationId: FormationId;
  slots: PitchSlotAssignment[];
  totalEffectiveOverall: number;
} {
  let bestFormationId: FormationId = "4-3-3";
  let bestSlots = buildEmptySlotsForFormation("4-3-3");
  let bestScore = -1;
  let bestFitBonus = -1;

  for (const formation of FORMATIONS_CATALOG) {
    const emptySlots = buildEmptySlotsForFormation(formation.id);
    const { assignedSlots, totalEffectiveOverall, totalFitBonus } =
      computeOptimalSlotsAssignment({
        slots: emptySlots,
        players,
      });

    if (
      totalEffectiveOverall > bestScore ||
      (totalEffectiveOverall === bestScore && totalFitBonus > bestFitBonus)
    ) {
      bestScore = totalEffectiveOverall;
      bestFitBonus = totalFitBonus;
      bestFormationId = formation.id;
      bestSlots = assignedSlots;
    }
  }

  return {
    formationId: bestFormationId,
    slots: bestSlots,
    totalEffectiveOverall: bestScore,
  };
}

export function buildInitialClubSquadState(params: {
  federationId: string;
  club: OnboardingClub;
  trainingState?: ClubTrainingState | null;
  nowIso?: string;
}): ClubSquadState {
  const {
    federationId,
    club,
    trainingState = null,
    nowIso = "2026-12-03T18:00:00.000Z",
  } = params;
  const players = buildClubSquadRoster({ club, federationId, trainingState });

  // Plano A já começa com a melhor formação natural do elenco!
  const bestForA = findBestFormationForRoster(players);

  const buildPlan = (
    id: GamePlanId,
    formationId: FormationId,
    precomputedSlots?: PitchSlotAssignment[],
  ): SquadGamePlan => {
    const meta = GAME_PLAN_META.find((item) => item.id === id)!;
    const slots =
      precomputedSlots ??
      computeOptimalSlotsAssignment({
        slots: buildEmptySlotsForFormation(formationId),
        players,
      }).assignedSlots;

    return {
      id,
      name: meta.name,
      shortLabel: meta.shortLabel,
      description: meta.description,
      formationId,
      slots,
      setPieces: computeRecommendedSetPieces(slots, players),
      instructions: buildDefaultInstructionsForPlan(id),
    };
  };

  const planA = buildPlan("plan_a", bestForA.formationId, bestForA.slots);
  const planB = buildPlan(
    "plan_b",
    bestForA.formationId === "3-4-3" ? "4-3-3" : "3-4-3",
  );
  const planC = buildPlan(
    "plan_c",
    bestForA.formationId === "5-3-2" ? "4-5-1" : "5-3-2",
  );

  return {
    federationId,
    clubId: club.id,
    clubName: club.name,
    activePlanId: "plan_a",
    plans: {
      plan_a: planA,
      plan_b: planB,
      plan_c: planC,
    },
    players,
    auditLog: [
      {
        id: `sq-audit-init-${federationId}-${club.id}`,
        action: "best_formation_applied",
        actorName: "Comissão Técnica",
        summary: `Prancheta inicial sincronizada no esquema ${FORMATION_MAP[planA.formationId].shortName} (${players.length} atletas no elenco).`,
        timestampIso: nowIso,
      },
    ],
    version: 1,
  };
}

/**
 * Mescla evoluções do Centro de Treinos em um estado de elenco já persistido,
 * validando rigorosamente o isolamento multi-tenant (federationId + clubId)
 * e preservando planos de jogo, numeração, contratos e ajustes táticos.
 */
export function syncTrainingEvolutionsIntoSquad(
  squadState: ClubSquadState,
  trainingState: ClubTrainingState | null,
): ClubSquadState {
  if (
    !trainingState ||
    trainingState.federationId !== squadState.federationId ||
    trainingState.clubId !== squadState.clubId
  ) {
    return squadState;
  }

  const trainingById = new Map(trainingState.players.map((p) => [p.id, p]));
  const activeSessionByPlayerId = new Map<string, string>();
  for (const session of trainingState.sessions) {
    if (
      session.status === "in_progress" ||
      session.status === "ready_to_claim"
    ) {
      activeSessionByPlayerId.set(session.playerId, session.drillShortLabel);
    }
  }

  let changed = false;
  const nextPlayers = squadState.players.map((player) => {
    const trained = trainingById.get(player.id);
    const drillLabel = activeSessionByPlayerId.get(player.id) ?? null;
    const isTrainingActive = Boolean(drillLabel);

    if (!trained) {
      if (
        player.isTrainingActive !== isTrainingActive ||
        player.trainingDrillLabel !== drillLabel
      ) {
        changed = true;
        return { ...player, isTrainingActive, trainingDrillLabel: drillLabel };
      }
      return player;
    }

    // Mescla monotônica de atributos e estrelas evoluídos no CT sem regressão nem mutação compartilhada
    let attrsUpgraded = false;
    const mergedAttributes: Pes6Attributes = { ...player.attributes };
    for (const attr of PES6_ATTRIBUTES_CATALOG) {
      const trainedVal = trained.attributes[attr.key];
      if (trainedVal > player.attributes[attr.key]) {
        mergedAttributes[attr.key] = trainedVal;
        attrsUpgraded = true;
      }
    }

    const mergedSkillSet = new Set<Pes6SpecialSkillId>(player.specialSkills);
    let skillsUpgraded = false;
    for (const skill of trained.specialSkills) {
      if (!mergedSkillSet.has(skill)) {
        mergedSkillSet.add(skill);
        skillsUpgraded = true;
      }
    }

    const nextOverall = Math.max(player.overall, trained.overall);
    const overallUpgraded = nextOverall > player.overall;
    const trainingFlagChanged =
      player.isTrainingActive !== isTrainingActive ||
      player.trainingDrillLabel !== drillLabel;

    if (
      !attrsUpgraded &&
      !skillsUpgraded &&
      !overallUpgraded &&
      !trainingFlagChanged
    ) {
      return player;
    }

    changed = true;
    return {
      ...player,
      overall: nextOverall,
      attributes: attrsUpgraded ? mergedAttributes : { ...player.attributes },
      stamina: mergedAttributes.stamina,
      specialSkills: skillsUpgraded
        ? Array.from(mergedSkillSet)
        : [...player.specialSkills],
      isTrainingActive,
      trainingDrillLabel: drillLabel,
    };
  });

  if (!changed) return squadState;
  return {
    ...squadState,
    players: nextPlayers,
  };
}

export function getActiveGamePlan(state: ClubSquadState): SquadGamePlan {
  return state.plans[state.activePlanId];
}

export function getStarterSlotByPlayerId(
  plan: SquadGamePlan,
): Map<string, PitchSlotAssignment> {
  const map = new Map<string, PitchSlotAssignment>();
  for (const slot of plan.slots) {
    if (slot.playerId) {
      map.set(slot.playerId, slot);
    }
  }
  return map;
}

export function computeSquadKpiSummary(
  state: ClubSquadState,
  rules: SquadFederationRules,
): SquadKpiSummary {
  const plan = getActiveGamePlan(state);
  const playerMap = new Map(state.players.map((p) => [p.id, p]));

  let effSum = 0;
  let filledCount = 0;
  let fitScoreSum = 0;
  let outOfPositionCount = 0;
  let unavailableStartersCount = 0;

  let atkSum = 0;
  let atkCount = 0;
  let midSum = 0;
  let midCount = 0;
  let defSum = 0;
  let defCount = 0;

  for (const slot of plan.slots) {
    if (!slot.playerId) continue;
    const player = playerMap.get(slot.playerId);
    if (!player) continue;

    filledCount += 1;
    const evalRole = evaluatePlayerAtRole(player, slot.role);
    effSum += evalRole.effectiveOverall;

    if (evalRole.fit === "natural") fitScoreSum += 100;
    else if (evalRole.fit === "adapted") fitScoreSum += 88;
    else if (evalRole.fit === "improvised") {
      fitScoreSum += 65;
      outOfPositionCount += 1;
    } else {
      fitScoreSum += 35;
      outOfPositionCount += 1;
    }

    if (player.availability !== "available") {
      unavailableStartersCount += 1;
    }

    const slotCat = getPositionCategory(slot.role);
    if (slotCat === "FWD") {
      atkSum += evalRole.effectiveOverall;
      atkCount += 1;
    } else if (slotCat === "MID") {
      midSum += evalRole.effectiveOverall;
      midCount += 1;
    } else {
      defSum += evalRole.effectiveOverall;
      defCount += 1;
    }
  }

  const startingOverall =
    filledCount > 0 ? Math.round(effSum / filledCount) : 0;
  const attackRating = atkCount > 0 ? Math.round(atkSum / atkCount) : startingOverall;
  const midfieldRating = midCount > 0 ? Math.round(midSum / midCount) : startingOverall;
  const defenseRating = defCount > 0 ? Math.round(defSum / defCount) : startingOverall;
  const tacticalFitPercent =
    filledCount > 0 ? Math.round(fitScoreSum / filledCount) : 0;

  const totalPlayersCount = state.players.length;
  const benchCount = Math.max(0, totalPlayersCount - filledCount);
  const averageSquadOverall =
    totalPlayersCount > 0
      ? Number(
          (
            state.players.reduce((acc, p) => acc + p.overall, 0) /
            totalPlayersCount
          ).toFixed(1),
        )
      : 0;
  const averageAge =
    totalPlayersCount > 0
      ? Number(
          (
            state.players.reduce((acc, p) => acc + p.age, 0) /
            totalPlayersCount
          ).toFixed(1),
        )
      : 0;
  const totalSalary = state.players.reduce((acc, p) => acc + p.salary, 0);
  const salaryCapUsagePercent =
    rules.salaryCap > 0
      ? Math.round((totalSalary / rules.salaryCap) * 100)
      : 0;
  const totalMarketValue = state.players.reduce(
    (acc, p) => acc + p.marketValue,
    0,
  );
  const listedForMarketCount = state.players.filter(
    (p) => p.transferListing !== "none",
  ).length;
  const hasCustomPositions = plan.slots.some((slot) => slot.isCustomPosition);

  return {
    startingOverall,
    attackRating,
    midfieldRating,
    defenseRating,
    tacticalFitPercent,
    outOfPositionCount,
    unavailableStartersCount,
    filledStartersCount: filledCount,
    totalPlayersCount,
    benchCount,
    averageSquadOverall,
    averageAge,
    totalSalary,
    salaryCapUsagePercent,
    isOverSalaryCap: totalSalary > rules.salaryCap,
    totalMarketValue,
    listedForMarketCount,
    hasCustomPositions,
  };
}

export function computeSectorDepth(
  players: readonly SquadPlayer[],
): SectorDepthEntry[] {
  const specs: ReadonlyArray<{
    category: PositionCategory;
    label: string;
    recommendedMin: number;
  }> = [
    { category: "GK", label: "Goleiros", recommendedMin: 2 },
    { category: "DEF", label: "Defensores", recommendedMin: 6 },
    { category: "MID", label: "Meio-Campistas", recommendedMin: 6 },
    { category: "FWD", label: "Atacantes", recommendedMin: 4 },
  ];

  return specs.map((spec) => {
    const group = players.filter((p) => p.positionCategory === spec.category);
    const avg =
      group.length > 0
        ? Math.round(
            group.reduce((sum, p) => sum + p.overall, 0) / group.length,
          )
        : 0;
    const status: SectorDepthEntry["status"] =
      group.length < spec.recommendedMin
        ? "shortage"
        : group.length >= spec.recommendedMin + 2
          ? "deep"
          : "balanced";
    return {
      category: spec.category,
      label: spec.label,
      count: group.length,
      recommendedMin: spec.recommendedMin,
      averageOverall: avg,
      status,
    };
  });
}

function assertCanManageClub(
  state: ClubSquadState,
  actor: SquadActor,
): SquadActionResult | null {
  if (actor.federationId !== state.federationId) {
    return {
      ok: false,
      code: "FORBIDDEN_CLUB",
      message: "Sem permissão para alterar elenco fora da federação ativa.",
    };
  }
  if (actor.clubId !== state.clubId && actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_CLUB",
      message: "Você só pode alterar escalação e contratos do seu próprio clube.",
    };
  }
  return null;
}

function sanitizeSetPiecesAfterLineupChange(
  setPieces: SetPieceAssignments,
  slots: readonly PitchSlotAssignment[],
  players: readonly SquadPlayer[],
): SetPieceAssignments {
  const starterIds = new Set(
    slots.map((s) => s.playerId).filter((id): id is string => Boolean(id)),
  );
  const recommended = computeRecommendedSetPieces(slots, players);

  return {
    captain:
      setPieces.captain && starterIds.has(setPieces.captain)
        ? setPieces.captain
        : recommended.captain,
    shortFreeKick:
      setPieces.shortFreeKick && starterIds.has(setPieces.shortFreeKick)
        ? setPieces.shortFreeKick
        : recommended.shortFreeKick,
    longFreeKick:
      setPieces.longFreeKick && starterIds.has(setPieces.longFreeKick)
        ? setPieces.longFreeKick
        : recommended.longFreeKick,
    leftCorner:
      setPieces.leftCorner && starterIds.has(setPieces.leftCorner)
        ? setPieces.leftCorner
        : recommended.leftCorner,
    rightCorner:
      setPieces.rightCorner && starterIds.has(setPieces.rightCorner)
        ? setPieces.rightCorner
        : recommended.rightCorner,
    penalty:
      setPieces.penalty && starterIds.has(setPieces.penalty)
        ? setPieces.penalty
        : recommended.penalty,
  };
}

function withUpdatedActivePlan(
  state: ClubSquadState,
  nextPlan: SquadGamePlan,
  auditEntry: Omit<SquadAuditEntry, "id">,
): ClubSquadState {
  const nextVersion = state.version + 1;
  return {
    ...state,
    plans: {
      ...state.plans,
      [state.activePlanId]: nextPlan,
    },
    auditLog: [
      { ...auditEntry, id: `sq-audit-${nextVersion}` },
      ...state.auditLog,
    ].slice(0, 60),
    version: nextVersion,
  };
}

/**
 * Alterna o plano de jogo ativo (Plano A / Plano B / Plano C).
 */
export function switchSquadGamePlan(params: {
  state: ClubSquadState;
  actor: SquadActor;
  planId: GamePlanId;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, planId, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const targetPlan = state.plans[planId];
  if (!targetPlan) {
    return {
      ok: false,
      code: "PLAN_NOT_FOUND",
      message: "Plano de jogo não localizado.",
    };
  }

  if (state.activePlanId === planId) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: `${targetPlan.name} já está ativo na prancheta.`,
    };
  }

  const nextVersion = state.version + 1;
  const auditEntry: SquadAuditEntry = {
    id: `sq-audit-${nextVersion}`,
    action: "plan_switched",
    actorName: actor.displayName,
    summary: `Prancheta alternada para ${targetPlan.name} (${FORMATION_MAP[targetPlan.formationId].shortName}).`,
    timestampIso: nowIso,
  };
  return {
    ok: true,
    state: {
      ...state,
      activePlanId: planId,
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: nextVersion,
    },
    message: `${targetPlan.name} ativado (${FORMATION_MAP[targetPlan.formationId].name}).`,
  };
}

/**
 * Troca a formação do plano ativo mantendo os 11 titulares atuais realocados
 * de forma inteligente nas vagas mais compatíveis do novo esquema.
 */
export function changeActiveFormation(params: {
  state: ClubSquadState;
  actor: SquadActor;
  formationId: FormationId;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, formationId, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const formation = FORMATION_MAP[formationId];
  if (!formation) {
    return {
      ok: false,
      code: "FORMATION_NOT_FOUND",
      message: "Esquema tático inválido.",
    };
  }

  const activePlan = getActiveGamePlan(state);
  const playerMap = new Map(state.players.map((p) => [p.id, p]));
  const currentStarters = activePlan.slots
    .map((s) => (s.playerId ? playerMap.get(s.playerId) : undefined))
    .filter((p): p is SquadPlayer => Boolean(p));

  const emptySlots = buildEmptySlotsForFormation(formationId);
  const poolForRemap =
    currentStarters.length === emptySlots.length
      ? currentStarters
      : state.players;

  const { assignedSlots } = computeOptimalSlotsAssignment({
    slots: emptySlots,
    players: poolForRemap,
  });

  const nextPlan: SquadGamePlan = {
    ...activePlan,
    formationId,
    slots: assignedSlots,
    setPieces: sanitizeSetPiecesAfterLineupChange(
      activePlan.setPieces,
      assignedSlots,
      state.players,
    ),
  };

  return {
    ok: true,
    state: withUpdatedActivePlan(state, nextPlan, {
      action: "formation_changed",
      actorName: actor.displayName,
      summary: `${activePlan.shortLabel} alterado para o esquema ${formation.name}.`,
      timestampIso: nowIso,
    }),
    message: `Esquema alterado para ${formation.name} — titulares realocados por afinidade.`,
  };
}

/**
 * Escala um jogador numa vaga específica do gramado.
 * - Se o atleta já for titular em outra vaga, faz SWAP (troca direta entre as duas vagas).
 * - Se o atleta vier do banco, entra na vaga e o antigo ocupante vai para o banco.
 */
export function assignOrSwapPlayerToSlot(params: {
  state: ClubSquadState;
  actor: SquadActor;
  playerId: string;
  targetSlotId: string;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, playerId, targetSlotId, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const incomingPlayer = state.players.find((p) => p.id === playerId);
  if (!incomingPlayer) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não localizado no elenco.",
    };
  }

  const activePlan = getActiveGamePlan(state);
  const targetSlot = activePlan.slots.find((s) => s.slotId === targetSlotId);
  if (!targetSlot) {
    return {
      ok: false,
      code: "SLOT_NOT_FOUND",
      message: "Posição tática não localizada no gramado.",
    };
  }

  if (targetSlot.playerId === incomingPlayer.id) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: `${incomingPlayer.name} já ocupa a vaga de ${targetSlot.role}.`,
    };
  }

  const sourceSlot = activePlan.slots.find(
    (s) => s.playerId === incomingPlayer.id,
  );
  const outgoingPlayer = targetSlot.playerId
    ? (state.players.find((p) => p.id === targetSlot.playerId) ?? null)
    : null;

  const nextSlots = activePlan.slots.map((slot) => {
    if (slot.slotId === targetSlot.slotId) {
      return { ...slot, playerId: incomingPlayer.id };
    }
    if (sourceSlot && slot.slotId === sourceSlot.slotId) {
      return { ...slot, playerId: outgoingPlayer?.id ?? null };
    }
    return slot;
  });

  const nextPlan: SquadGamePlan = {
    ...activePlan,
    slots: nextSlots,
    setPieces: sanitizeSetPiecesAfterLineupChange(
      activePlan.setPieces,
      nextSlots,
      state.players,
    ),
  };

  const evalIncoming = evaluatePlayerAtRole(incomingPlayer, targetSlot.role);
  const summary = sourceSlot
    ? outgoingPlayer
      ? `Troca tática: ${incomingPlayer.name} (${targetSlot.role}) ↔ ${outgoingPlayer.name} (${sourceSlot.role}).`
      : `${incomingPlayer.name} movido de ${sourceSlot.role} para ${targetSlot.role}.`
    : outgoingPlayer
      ? `${incomingPlayer.name} entrou como titular em ${targetSlot.role} (OVR efetivo ${evalIncoming.effectiveOverall}) no lugar de ${outgoingPlayer.name}.`
      : `${incomingPlayer.name} escalado em ${targetSlot.role}.`;

  return {
    ok: true,
    state: withUpdatedActivePlan(state, nextPlan, {
      action: "lineup_updated",
      actorName: actor.displayName,
      summary,
      timestampIso: nowIso,
    }),
    message: summary,
  };
}

/**
 * Troca direta entre dois jogadores (titular ↔ titular ou titular ↔ banco).
 */
export function swapTwoPlayers(params: {
  state: ClubSquadState;
  actor: SquadActor;
  playerAId: string;
  playerBId: string;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, playerAId, playerBId, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const playerA = state.players.find((p) => p.id === playerAId);
  const playerB = state.players.find((p) => p.id === playerBId);
  if (!playerA || !playerB) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não localizado no elenco.",
    };
  }

  if (playerAId === playerBId) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: "Selecione dois atletas diferentes para trocar.",
    };
  }

  const activePlan = getActiveGamePlan(state);
  const slotA = activePlan.slots.find((s) => s.playerId === playerAId);
  const slotB = activePlan.slots.find((s) => s.playerId === playerBId);

  if (slotB) {
    return assignOrSwapPlayerToSlot({
      state,
      actor,
      playerId: playerAId,
      targetSlotId: slotB.slotId,
      nowIso,
    });
  }
  if (slotA) {
    return assignOrSwapPlayerToSlot({
      state,
      actor,
      playerId: playerBId,
      targetSlotId: slotA.slotId,
      nowIso,
    });
  }

  return {
    ok: false,
    code: "NO_CHANGES",
    message: "Ambos os atletas estão no banco — selecione um titular no gramado.",
  };
}

/**
 * Reposiciona livremente uma vaga de linha no gramado (Posição Livre PES 6),
 * recalculando automaticamente a função tática pela zona de campo.
 */
export function repositionPitchSlot(params: {
  state: ClubSquadState;
  actor: SquadActor;
  slotId: string;
  x: number;
  y: number;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, slotId, x, y, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const activePlan = getActiveGamePlan(state);
  const targetSlot = activePlan.slots.find((s) => s.slotId === slotId);
  if (!targetSlot) {
    return {
      ok: false,
      code: "SLOT_NOT_FOUND",
      message: "Vaga tática não encontrada no gramado.",
    };
  }

  if (targetSlot.defaultRole === "GK") {
    return {
      ok: false,
      code: "GK_POSITION_LOCKED",
      message: "A posição do goleiro permanece fixa na pequena área.",
    };
  }

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return {
      ok: false,
      code: "INVALID_COORDINATES",
      message: "Coordenadas inválidas para reposicionamento no gramado.",
    };
  }

  // Snap magnético suave no eixo central (x = 50)
  const rawX = clamp(Math.round(x), 10, 90);
  const clampedX = Math.abs(rawX - 50) <= 2 ? 50 : rawX;
  const clampedY = clamp(Math.round(y), 12, 82);
  const nextRole = derivePes6RoleFromCoords(clampedX, clampedY, false);

  if (
    clampedX === targetSlot.x &&
    clampedY === targetSlot.y &&
    nextRole === targetSlot.role
  ) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: "Posição mantida no limite do gramado.",
    };
  }

  const isMovedFromDefault =
    clampedX !== targetSlot.defaultX ||
    clampedY !== targetSlot.defaultY ||
    nextRole !== targetSlot.defaultRole;

  const nextSlots = activePlan.slots.map((slot) =>
    slot.slotId === slotId
      ? {
          ...slot,
          x: clampedX,
          y: clampedY,
          role: nextRole,
          isCustomPosition: isMovedFromDefault,
        }
      : slot,
  );

  const occupant = targetSlot.playerId
    ? state.players.find((p) => p.id === targetSlot.playerId)
    : null;

  const roleChanged = nextRole !== targetSlot.role;
  const summary = occupant
    ? roleChanged
      ? `${occupant.name} reposicionado no gramado: função atualizada de ${targetSlot.role} → ${nextRole}.`
      : `Ajuste posicional fino aplicado para ${occupant.name} (${nextRole}, ${clampedX}%, ${clampedY}%).`
    : `Vaga tática reposicionada como ${nextRole}.`;

  return {
    ok: true,
    state: withUpdatedActivePlan(
      state,
      { ...activePlan, slots: nextSlots },
      {
        action: "slot_repositioned",
        actorName: actor.displayName,
        summary,
        timestampIso: nowIso,
      },
    ),
    message: summary,
  };
}

/**
 * Restaura todas as coordenadas e funções do plano ativo para o padrão da formação.
 */
export function resetActiveFormationPositions(params: {
  state: ClubSquadState;
  actor: SquadActor;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const activePlan = getActiveGamePlan(state);
  const hasCustom = activePlan.slots.some((s) => s.isCustomPosition);
  if (!hasCustom) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: "As posições já estão alinhadas ao padrão da formação.",
    };
  }

  const nextSlots = activePlan.slots.map((slot) => ({
    ...slot,
    x: slot.defaultX,
    y: slot.defaultY,
    role: slot.defaultRole,
    isCustomPosition: false,
  }));

  return {
    ok: true,
    state: withUpdatedActivePlan(
      state,
      { ...activePlan, slots: nextSlots },
      {
        action: "positions_reset",
        actorName: actor.displayName,
        summary: `Posições restauradas ao desenho padrão do ${FORMATION_MAP[activePlan.formationId].shortName}.`,
        timestampIso: nowIso,
      },
    ),
    message: `Posições restauradas ao padrão do ${FORMATION_MAP[activePlan.formationId].name}.`,
  };
}

/**
 * Escala automaticamente os 11 melhores jogadores possíveis para a formação
 * atual (respeitando posições customizadas e afinidade PES 6 via Algoritmo Húngaro).
 */
export function applyBestLineupForCurrentFormation(params: {
  state: ClubSquadState;
  actor: SquadActor;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const activePlan = getActiveGamePlan(state);
  if (state.players.length < activePlan.slots.length) {
    return {
      ok: false,
      code: "INSUFFICIENT_PLAYERS",
      message: "Elenco insuficiente para preencher os 11 titulares.",
    };
  }

  const { assignedSlots, totalEffectiveOverall } = computeOptimalSlotsAssignment({
    slots: activePlan.slots,
    players: state.players,
  });

  const avgOvr = Math.round(totalEffectiveOverall / assignedSlots.length);
  const nextSetPieces = computeRecommendedSetPieces(assignedSlots, state.players);

  const nextPlan: SquadGamePlan = {
    ...activePlan,
    slots: assignedSlots,
    setPieces: nextSetPieces,
  };

  return {
    ok: true,
    state: withUpdatedActivePlan(state, nextPlan, {
      action: "best_xi_applied",
      actorName: actor.displayName,
      summary: `Melhor XI escalado automaticamente no ${FORMATION_MAP[activePlan.formationId].shortName} (OVR titular ${avgOvr}).`,
      timestampIso: nowIso,
    }),
    message: `Melhor XI escalado no ${FORMATION_MAP[activePlan.formationId].name} — OVR efetivo ${avgOvr} + cobradores otimizados!`,
  };
}

/**
 * Avalia TODAS as formações do catálogo e aplica o esquema + 11 titulares que
 * produzem a maior força efetiva combinada para o elenco atual.
 */
export function applyBestFormationAndLineup(params: {
  state: ClubSquadState;
  actor: SquadActor;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  if (state.players.length < 11) {
    return {
      ok: false,
      code: "INSUFFICIENT_PLAYERS",
      message: "Elenco insuficiente para calcular o melhor esquema tático.",
    };
  }

  const activePlan = getActiveGamePlan(state);
  const best = findBestFormationForRoster(state.players);
  const avgOvr = Math.round(best.totalEffectiveOverall / best.slots.length);
  const formation = FORMATION_MAP[best.formationId];

  const nextPlan: SquadGamePlan = {
    ...activePlan,
    formationId: best.formationId,
    slots: best.slots,
    setPieces: computeRecommendedSetPieces(best.slots, state.players),
  };

  return {
    ok: true,
    state: withUpdatedActivePlan(state, nextPlan, {
      action: "best_formation_applied",
      actorName: actor.displayName,
      summary: `Melhor combinação calculada: ${formation.name} com OVR titular ${avgOvr}.`,
      timestampIso: nowIso,
    }),
    message: `Esquema ótimo aplicado: ${formation.name} (OVR titular ${avgOvr})!`,
  };
}

export function updateSetPieceAssignment(params: {
  state: ClubSquadState;
  actor: SquadActor;
  role: SetPieceRoleKey;
  playerId: string;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, role, playerId, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não encontrado no elenco.",
    };
  }

  const activePlan = getActiveGamePlan(state);
  const isStarter = activePlan.slots.some((slot) => slot.playerId === player.id);
  if (!isStarter) {
    return {
      ok: false,
      code: "PLAYER_NOT_STARTER",
      message: `Apenas titulares podem assumir a função de ${SET_PIECE_ROLE_LABELS[role].label}.`,
    };
  }

  if (activePlan.setPieces[role] === player.id) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: `${player.name} já ocupa a função de ${SET_PIECE_ROLE_LABELS[role].label}.`,
    };
  }

  const nextPlan: SquadGamePlan = {
    ...activePlan,
    setPieces: {
      ...activePlan.setPieces,
      [role]: player.id,
    },
  };

  const label = SET_PIECE_ROLE_LABELS[role].label;
  return {
    ok: true,
    state: withUpdatedActivePlan(state, nextPlan, {
      action: "set_pieces_updated",
      actorName: actor.displayName,
      summary: `${player.name} definido como ${label}.`,
      timestampIso: nowIso,
    }),
    message: `${player.name} assumiu a função: ${label}.`,
  };
}

export function autoAssignAllSetPieces(params: {
  state: ClubSquadState;
  actor: SquadActor;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const activePlan = getActiveGamePlan(state);
  const recommended = computeRecommendedSetPieces(activePlan.slots, state.players);

  return {
    ok: true,
    state: withUpdatedActivePlan(
      state,
      { ...activePlan, setPieces: recommended },
      {
        action: "set_pieces_updated",
        actorName: actor.displayName,
        summary: "Capitão e cobradores de bola parada recalculados pelos atributos PES 6.",
        timestampIso: nowIso,
      },
    ),
    message: "Capitão e cobradores definidos automaticamente pelos melhores atributos PES 6.",
  };
}

export function updateTacticalInstructions(params: {
  state: ClubSquadState;
  actor: SquadActor;
  patch: Partial<TacticalInstructions>;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, patch, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const activePlan = getActiveGamePlan(state);
  const nextQuickStrategies = patch.quickStrategies
    ? Array.from(new Set(patch.quickStrategies)).slice(0, 4)
    : [...activePlan.instructions.quickStrategies];
  const nextInstructions: TacticalInstructions = {
    ...activePlan.instructions,
    ...patch,
    quickStrategies: nextQuickStrategies,
  };

  return {
    ok: true,
    state: withUpdatedActivePlan(
      state,
      { ...activePlan, instructions: nextInstructions },
      {
        action: "tactics_updated",
        actorName: actor.displayName,
        summary: `Instruções táticas do ${activePlan.shortLabel} atualizadas (${TACTICAL_MENTALITY_LABELS[nextInstructions.mentality]}).`,
        timestampIso: nowIso,
      },
    ),
    message: `Instruções táticas do ${activePlan.shortLabel} salvas.`,
  };
}

export function updatePlayerShirtNumber(params: {
  state: ClubSquadState;
  actor: SquadActor;
  playerId: string;
  shirtNumber: number;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, playerId, shirtNumber, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  if (!Number.isInteger(shirtNumber) || shirtNumber < 1 || shirtNumber > 99) {
    return {
      ok: false,
      code: "INVALID_SHIRT_NUMBER",
      message: "Escolha um número de camisa inteiro entre 1 e 99.",
    };
  }

  const target = state.players.find((p) => p.id === playerId);
  if (!target) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não localizado no elenco.",
    };
  }

  if (target.shirtNumber === shirtNumber) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: `${target.name} já veste a camisa #${shirtNumber}.`,
    };
  }

  const conflicting = state.players.find(
    (p) => p.id !== target.id && p.shirtNumber === shirtNumber,
  );
  const oldNumber = target.shirtNumber;

  const nextPlayers = state.players.map((p) => {
    if (p.id === target.id) return { ...p, shirtNumber };
    if (conflicting && p.id === conflicting.id) {
      return { ...p, shirtNumber: oldNumber };
    }
    return p;
  });

  const nextVersion = state.version + 1;
  const summary = conflicting
    ? `Numeração trocada: ${target.name} (#${shirtNumber}) ↔ ${conflicting.name} (#${oldNumber}).`
    : `${target.name} passou a vestir a camisa #${shirtNumber}.`;
  const auditEntry: SquadAuditEntry = {
    id: `sq-audit-${nextVersion}`,
    action: "shirt_number_updated",
    actorName: actor.displayName,
    summary,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    state: {
      ...state,
      players: nextPlayers,
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: nextVersion,
    },
    message: summary,
  };
}

export function updatePlayerTransferListing(params: {
  state: ClubSquadState;
  actor: SquadActor;
  playerId: string;
  listing: TransferListingStatus;
  nowIso: string;
}): SquadActionResult {
  const { state, actor, playerId, listing, nowIso } = params;
  const denied = assertCanManageClub(state, actor);
  if (denied) return denied;

  const target = state.players.find((p) => p.id === playerId);
  if (!target) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não localizado no elenco.",
    };
  }

  if (target.transferListing === listing) {
    return {
      ok: false,
      code: "NO_CHANGES",
      message: "Status de mercado já aplicado para este atleta.",
    };
  }

  const nextPlayers = state.players.map((p) =>
    p.id === target.id ? { ...p, transferListing: listing } : p,
  );

  const label =
    listing === "for_sale"
      ? "colocado na lista de transferências (Venda)"
      : listing === "for_loan"
        ? "disponibilizado para empréstimo"
        : "retirado da lista de mercado (Inegociável)";

  const nextVersion = state.version + 1;
  const summary = `${target.name} ${label}.`;
  const auditEntry: SquadAuditEntry = {
    id: `sq-audit-${nextVersion}`,
    action: "transfer_status_updated",
    actorName: actor.displayName,
    summary,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    state: {
      ...state,
      players: nextPlayers,
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: nextVersion,
    },
    message: summary,
  };
}

export function formatSquadCurrency(
  amount: number,
  currencySymbol = "€",
): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 999_500) {
    const millions = abs / 1_000_000;
    const formatted =
      millions >= 10
        ? millions.toFixed(1).replace(/\.0$/, "")
        : millions.toFixed(2).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
    return `${sign}${currencySymbol} ${formatted.replace(".", ",")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${currencySymbol} ${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${currencySymbol} ${Math.round(abs)}`;
}

export function getPlayerSetPieceBadges(
  playerId: string,
  setPieces: SetPieceAssignments,
): string[] {
  const badges: string[] = [];
  if (setPieces.captain === playerId) badges.push("C");
  if (setPieces.shortFreeKick === playerId || setPieces.longFreeKick === playerId) {
    badges.push("FK");
  }
  if (setPieces.penalty === playerId) badges.push("P");
  return badges;
}

export function getSetPieceRoleTopStatHint(
  player: SquadPlayer,
  role: SetPieceRoleKey,
): string {
  switch (role) {
    case "captain":
      return `${PES6_ATTRIBUTE_MAP.mentality.shortLabel} ${player.attributes.mentality} • ${PES6_ATTRIBUTE_MAP.teamwork.shortLabel} ${player.attributes.teamwork}`;
    case "shortFreeKick":
      return `${PES6_ATTRIBUTE_MAP.freeKickAccuracy.shortLabel} ${player.attributes.freeKickAccuracy} • ${PES6_ATTRIBUTE_MAP.curling.shortLabel} ${player.attributes.curling}`;
    case "longFreeKick":
      return `${PES6_ATTRIBUTE_MAP.shotPower.shortLabel} ${player.attributes.shotPower} • ${PES6_ATTRIBUTE_MAP.longPassAccuracy.shortLabel} ${player.attributes.longPassAccuracy}`;
    case "leftCorner":
    case "rightCorner":
      return `${PES6_ATTRIBUTE_MAP.longPassAccuracy.shortLabel} ${player.attributes.longPassAccuracy} • ${PES6_ATTRIBUTE_MAP.curling.shortLabel} ${player.attributes.curling}`;
    case "penalty": {
      const hasPenStar = player.specialSkills.includes("penaltis");
      return `${PES6_ATTRIBUTE_MAP.shotAccuracy.shortLabel} ${player.attributes.shotAccuracy}${hasPenStar ? ` • ★ ${PES6_SPECIAL_SKILL_MAP.penaltis.label}` : ""}`;
    }
  }
}
