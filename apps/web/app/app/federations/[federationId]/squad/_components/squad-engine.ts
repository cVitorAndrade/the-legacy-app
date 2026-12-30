import {
  PES6_ATTACK_ARROW_GK_MASK,
  PES6_ATTACK_ARROW_MAX_BITS,
  PES6_CB_OVERLAP_STRATEGY_CODE,
  PES6_FORMATION_PRESETS,
  PES6_LEGACY_ASW_ROLE_CODE,
  PES6_QUICK_STRATEGY_MAX,
  PES6_QUICK_STRATEGY_MIN,
  PES6_ROLE_CODE_TABLE,
  PES6_SECTOR_COUNT_BOUNDS,
  SHIRT_NUMBER_MAX,
  SHIRT_NUMBER_MIN,
  calculateAverageOverall,
  calculateStartingElevenAverageOverall,
  clampPes6CoordsForRole,
  countSetBits8,
  formatCompactCurrency,
  formatOverallDecimal,
  isCenterBackRoleCode,
  type Pes6RoleCodeDescriptor,
  type Pes6TacticalFlank,
  type Pes6TacticalSector,
} from "@repo/contracts";
import { getPositionCategory } from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import type {
  GetClubSquadApiResponse,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6DefenseMentality,
  Pes6FavouredSide,
  Pes6GamePlanId,
  Pes6GrowthCurveId,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6SpecialSkill,
  Pes6TeamSettingLevel,
  PlayerPreferredFoot,
  SquadClubAuditEntryApi,
  SquadGamePlanApi,
  SquadMarketValueBasis,
  SquadPlayerApi,
  SquadSetPieces364BApi,
  SquadTacticalSlot364BApi,
  SquadTeamSettings364BApi,
  SquadTransferListing,
  TacticalRoleCode,
  TransferWindowRegime,
  UpdateClubTacticsPayload,
} from "../../../../../../types/squad";

export {
  PES6_ATTACK_ARROW_GK_MASK,
  PES6_ATTACK_ARROW_MAX_BITS,
  PES6_CB_OVERLAP_STRATEGY_CODE,
  PES6_LEGACY_ASW_ROLE_CODE,
  PES6_ROLE_CODE_TABLE,
  SHIRT_NUMBER_MAX,
  SHIRT_NUMBER_MIN,
  countSetBits8,
  formatOverallDecimal,
  isCenterBackRoleCode,
};
export type {
  Pes6RoleCodeDescriptor,
  Pes6TacticalFlank,
  Pes6TacticalSector,
  PlayerPreferredFoot,
  TacticalRoleCode,
};

/** Alias de compatibilidade apontando para a fonte única em `@repo/contracts` (A16-14). */
export const PES6_FORMATION_PRESETS_RAW = PES6_FORMATION_PRESETS;

export type SquadViewTab = "tactics" | "roster" | "strategy";
export type GamePlanId = Pes6GamePlanId;
export type TransferListingStatus = SquadTransferListing;
export type SetPieceRoleKey = keyof SquadSetPieces364BApi;
export type PositionFitLevel =
  | "natural"
  | "adapted"
  | "improvised"
  | "out_of_position";

/**
 * Mapeamento geométrico das 8 setas do PES 6 (campo horizontal →)
 * para o campo vertical da prancheta web (ataque ↑).
 */
export interface Pes6AttackArrowDirectionMeta {
  bit: number;
  mask: number;
  label: string;
  shortLabel: string;
  /** Ângulo em graus no gramado vertical (0° = ↑ atacando, 90° = → direita, 180° = ↓ defesa). */
  verticalDeg: number;
  gridCol: 0 | 1 | 2;
  gridRow: 0 | 1 | 2;
  allowedForGk: boolean;
}

export const PES6_ATTACK_ARROW_DIRECTIONS: readonly Pes6AttackArrowDirectionMeta[] =
  [
    { bit: 3, mask: 0x08, label: "Diagonal Ofensiva Esq.", shortLabel: "↖", verticalDeg: 315, gridCol: 0, gridRow: 0, allowedForGk: false },
    { bit: 4, mask: 0x10, label: "Avançar (Ataque)", shortLabel: "↑", verticalDeg: 0, gridCol: 1, gridRow: 0, allowedForGk: true },
    { bit: 5, mask: 0x20, label: "Diagonal Ofensiva Dir.", shortLabel: "↗", verticalDeg: 45, gridCol: 2, gridRow: 0, allowedForGk: false },
    { bit: 2, mask: 0x04, label: "Abrir pela Esquerda", shortLabel: "←", verticalDeg: 270, gridCol: 0, gridRow: 1, allowedForGk: false },
    { bit: 6, mask: 0x40, label: "Abrir pela Direita", shortLabel: "→", verticalDeg: 90, gridCol: 2, gridRow: 1, allowedForGk: false },
    { bit: 1, mask: 0x02, label: "Recuar pela Esquerda", shortLabel: "↙", verticalDeg: 225, gridCol: 0, gridRow: 2, allowedForGk: false },
    { bit: 0, mask: 0x01, label: "Recuar (Defesa)", shortLabel: "↓", verticalDeg: 180, gridCol: 1, gridRow: 2, allowedForGk: true },
    { bit: 7, mask: 0x80, label: "Recuar pela Direita", shortLabel: "↘", verticalDeg: 135, gridCol: 2, gridRow: 2, allowedForGk: false },
  ];

export type FormationId = string;

export interface FormationDefinition {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
}

const PRESET_TAGLINES: Readonly<Record<string, string>> = {
  "4-4-2 A": "Losango aberto clássico com 1 volante, 2 meias abertos e 1 armador",
  "4-4-2 B": "Dupla de volantes e 2 armadores por trás dos 2 atacantes",
  "4-4-2 C": "Linha de 4 meio-campistas compactos em bloco central",
  "4-3-3 A": "1 volante, 2 meias ofensivos e trio de ataque aberto",
  "4-3-3 B": "Dupla de volantes sustentando 1 armador e 2 pontas",
  "4-3-3 C": "3 meio-campistas em linha abastecendo pontas e centroavante",
  "4-5-1 A": "Meio povoado com 1 volante, alas e 2 armadores",
  "4-5-1 B": "Dupla de volantes, meias abertos e 1 meia de ligação",
  "3-5-2 A": "3 zagueiros, 1 volante, 2 meias abertos e 2 armadores",
  "3-5-2 B": "3 zagueiros com dupla de volantes e 1 armador",
  "3-4-3 A": "3 zagueiros, losango no meio e tridente ofensivo",
  "3-4-3 B": "3 zagueiros, dupla de volantes e 2 meias ofensivos",
  "3-4-3 C": "3 zagueiros, linha de 4 meias centrais e 3 atacantes",
  "3-6-1 A": "Domínio total de posse com 6 meio-campistas",
  "3-6-1 B": "Bloco sólido com dupla de volantes e 2 armadores",
  "5-4-1 A": "Linha de 5 defensores com 1 volante e 1 armador",
  "5-4-1 B": "5 defensores com dupla de volantes e 2 meias ofensivos",
  "5-4-1 C": "5 defensores e 4 meias centrais em bloco baixo",
  "5-3-2 A": "5 defensores, 1 volante, 2 armadores e dupla de ataque",
  "5-3-2 B": "5 defensores, dupla de volantes e contra-ataque rápido",
  "5-3-2 C": "5 defensores e trio de meio-campo físico",
};

const FORMATIONS_DISPLAY_ORDER = [
  "4-4-2 A",
  "4-4-2 B",
  "4-4-2 C",
  "4-3-3 A",
  "4-3-3 B",
  "4-3-3 C",
  "4-5-1 A",
  "4-5-1 B",
  "3-5-2 A",
  "3-5-2 B",
  "3-4-3 A",
  "3-4-3 B",
  "3-4-3 C",
  "3-6-1 A",
  "3-6-1 B",
  "5-4-1 A",
  "5-4-1 B",
  "5-4-1 C",
  "5-3-2 A",
  "5-3-2 B",
  "5-3-2 C",
] as const;

export const FORMATIONS_CATALOG: readonly FormationDefinition[] =
  FORMATIONS_DISPLAY_ORDER.filter((id) =>
    Boolean(PES6_FORMATION_PRESETS[id]),
  ).map((id) => ({
    id,
    name: id,
    shortName: id,
    tagline: PRESET_TAGLINES[id] ?? "Formação oficial PES 6",
  }));

export const FORMATION_MAP: Readonly<Record<string, FormationDefinition>> =
  FORMATIONS_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<string, FormationDefinition>,
  );

export const GAME_PLAN_META: ReadonlyArray<{
  id: GamePlanId;
  name: string;
  shortLabel: string;
  pes6Name: string;
  description: string;
}> = [
  {
    id: "plan_a",
    name: "Plano A — Normal (Principal)",
    shortLabel: "Plano A",
    pes6Name: "Normal · Slot 0",
    description:
      "Formação principal carregada ao iniciar a partida no PES 6 (.opt Slot 0).",
  },
  {
    id: "plan_b",
    name: "Plano B — Estratégia A",
    shortLabel: "Plano B",
    pes6Name: "Strategy Plan A · Slot 1",
    description:
      "Variação tática acionável via botão rápido (código 10) durante a partida.",
  },
  {
    id: "plan_c",
    name: "Plano C — Estratégia B",
    shortLabel: "Plano C",
    pes6Name: "Strategy Plan B · Slot 2",
    description:
      "Segunda variação tática acionável via botão rápido (código 11) durante a partida.",
  },
];

export const PES6_QUICK_STRATEGY_BUTTONS: ReadonlyArray<{
  index: 0 | 1 | 2 | 3;
  symbol: string;
  label: string;
}> = [
  { index: 0, symbol: "○", label: "Botão ○" },
  { index: 1, symbol: "×", label: "Botão ×" },
  { index: 2, symbol: "△", label: "Botão △" },
  { index: 3, symbol: "□", label: "Botão □" },
];

export const PES6_QUICK_STRATEGY_OPTIONS: ReadonlyArray<{
  code: number;
  label: string;
  description: string;
}> = [
  { code: 0, label: "Nenhuma", description: "Botão desativado." },
  { code: 1, label: "Ataque pelo Centro", description: "Concentra infiltração pelo corredor central." },
  { code: 2, label: "Ataque pela Direita", description: "Sobrecarrega o flanco direito no ataque." },
  { code: 3, label: "Ataque pela Esquerda", description: "Sobrecarrega o flanco esquerdo no ataque." },
  { code: 4, label: "Ataque pelo Lado Oposto", description: "Inverte a bola para o lado mais livre." },
  { code: 5, label: "Troca de Pontas", description: "Pontas e meias abertos trocam de lado." },
  { code: 6, label: "Zagueiro Surpresa (CB Overlap)", description: "Zagueiro designado no Plano A sobe ao ataque como elemento surpresa." },
  { code: 7, label: "Pressão", description: "Aumenta marcação pressão na saída adversária." },
  { code: 8, label: "Contra-Ataque", description: "Lança atacantes em velocidade na retomada." },
  { code: 9, label: "Linha de Impedimento", description: "Linha defensiva avança em bloco para deixar rivais impedidos." },
  { code: 10, label: "Plano Tático A (Plano B Web)", description: "Ativa a formação do Strategy Plan A durante a partida." },
  { code: 11, label: "Plano Tático B (Plano C Web)", description: "Ativa a formação do Strategy Plan B durante a partida." },
];

export const PES6_DEFENSE_MENTALITY_LABELS: Readonly<
  Record<
    Pes6DefenseMentality,
    { label: string; badge: string; description: string }
  >
> = {
  high: {
    label: "Alta",
    badge: "ALT",
    description: "Acompanha marcação e volta forte para recompor a defesa.",
  },
  normal: {
    label: "Normal",
    badge: "NOR",
    description: "Equilíbrio padrão entre posicionamento e recomposição.",
  },
  low: {
    label: "Baixa",
    badge: "BAI",
    description: "Poupa energia defensiva e permanece avançado para contra-ataque.",
  },
};

export const PES6_TEAM_SETTINGS_META: ReadonlyArray<{
  key: keyof SquadTeamSettings364BApi;
  label: string;
  levels: Record<Pes6TeamSettingLevel, string>;
}> = [
  {
    key: "backLine",
    label: "Linha Defensiva",
    levels: { A: "A • Alta", B: "B • Média", C: "C • Recuada" },
  },
  {
    key: "pressure",
    label: "Pressão",
    levels: { A: "A • Forte", B: "B • Equilibrada", C: "C • Conservadora" },
  },
  {
    key: "offsideTrap",
    label: "Linha de Impedimento",
    levels: { A: "A • Frequente", B: "B • Ocasional", C: "C • Desligada" },
  },
  {
    key: "counterAttack",
    label: "Contra-Ataque",
    levels: { A: "A • Imediato", B: "B • Moderado", C: "C • Posse" },
  },
];

export const SET_PIECE_ROLE_LABELS: Readonly<
  Record<
    SetPieceRoleKey,
    { label: string; shortBadge: string; description: string }
  >
> = {
  captain: {
    label: "Capitão",
    shortBadge: "C",
    description: "Liderança em campo (Mentalidade + Trabalho em Equipe).",
  },
  shortFreeKick: {
    label: "Falta Curta",
    shortBadge: "FC",
    description: "Cobranças diretas próximas da área (Prec. Falta + Curva).",
  },
  longFreeKick: {
    label: "Falta Longa",
    shortBadge: "FL",
    description: "Bolas alçadas ou chutes de longa distância (Falta + Força).",
  },
  leftCorner: {
    label: "Escanteio Esq.",
    shortBadge: "EE",
    description: "Cruzamentos fechados ou abertos pela esquerda.",
  },
  rightCorner: {
    label: "Escanteio Dir.",
    shortBadge: "ED",
    description: "Cruzamentos fechados ou abertos pela direita.",
  },
  penalty: {
    label: "Pênaltis",
    shortBadge: "PEN",
    description: "Cobrador oficial de penalidades (Prec. Chute + Mentalidade).",
  },
};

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
    description: "Gramado interativo PES 6, setas, mentalidade e 21 formações",
  },
  {
    key: "roster",
    label: "Elenco & Contratos",
    shortLabel: "Contratos",
    description: "Folha salarial, camisas, empréstimos e vitrine de mercado",
  },
  {
    key: "strategy",
    label: "Tática & Bolas Paradas",
    shortLabel: "Tática 364B",
    description:
      "Ajustes A/B/C, estratégias rápidas (○ × △ □), CB Overlap e cobradores",
  },
];

export const PES6_ATTR99_GROUPS: ReadonlyArray<{
  key: string;
  label: string;
  attrs: ReadonlyArray<{ key: keyof Pes6Attributes99; label: string }>;
}> = [
  {
    key: "attack",
    label: "Ataque & Finalização",
    attrs: [
      { key: "attack", label: "Ataque" },
      { key: "shotAccuracy", label: "Precisão de Chute" },
      { key: "shotPower", label: "Força do Chute" },
      { key: "shotTechnique", label: "Técnica de Chute" },
      { key: "header", label: "Cabeceio" },
    ],
  },
  {
    key: "passing",
    label: "Passe & Bola Parada",
    attrs: [
      { key: "shortPassAccuracy", label: "Precisão Passe Curto" },
      { key: "shortPassSpeed", label: "Velocidade Passe Curto" },
      { key: "longPassAccuracy", label: "Precisão Passe Longo" },
      { key: "longPassSpeed", label: "Velocidade Passe Longo" },
      { key: "freeKickAccuracy", label: "Precisão de Falta" },
      { key: "curling", label: "Curva / Efeito" },
    ],
  },
  {
    key: "dribbling",
    label: "Controle & Condução",
    attrs: [
      { key: "technique", label: "Técnica" },
      { key: "dribbleAccuracy", label: "Precisão de Drible" },
      { key: "dribbleSpeed", label: "Velocidade de Drible" },
    ],
  },
  {
    key: "physical",
    label: "Físico & Velocidade",
    attrs: [
      { key: "topSpeed", label: "Velocidade Máxima" },
      { key: "acceleration", label: "Aceleração" },
      { key: "agility", label: "Agilidade" },
      { key: "balance", label: "Equilíbrio / Força" },
      { key: "stamina", label: "Resistência" },
      { key: "jump", label: "Impulsão" },
      { key: "response", label: "Resposta / Reflexo" },
    ],
  },
  {
    key: "defense",
    label: "Defesa, Mental & Goleiro",
    attrs: [
      { key: "defense", label: "Defesa" },
      { key: "aggressiveness", label: "Agressividade" },
      { key: "mentality", label: "Mentalidade" },
      { key: "teamwork", label: "Trabalho em Equipe" },
      { key: "goalkeepingSkills", label: "Habilidade de Goleiro" },
    ],
  },
];

export const PES6_ATTR8_META: ReadonlyArray<{
  key: keyof Pes6Attributes8;
  label: string;
}> = [
  { key: "condition", label: "Condição / Forma" },
  { key: "consistency", label: "Consistência" },
  { key: "weakFootAccuracy", label: "Prec. Pé Fraco" },
  { key: "weakFootFrequency", label: "Freq. Pé Fraco" },
];

export const PES6_SPECIAL_SKILL_LABELS: Readonly<
  Record<Pes6SpecialSkill, string>
> = {
  drible: "Drible",
  drible_tatico: "Drible Tático",
  posicionamento: "Posicionamento",
  reacao: "Reação",
  criador_jogadas: "Armador",
  passador: "Passador",
  artilheiro: "Artilheiro",
  matador_1x1: "Matador 1x1",
  pivo: "Pivô",
  posicionamento_linha: "Infiltração na Linha",
  chute_media_distancia: "Chute de Longe",
  lado_campo: "Lado do Campo",
  centro: "Centro",
  penaltis: "Pênaltis",
  passe_de_primeira: "Passe de 1ª",
  chute_de_tres_dedos: "Trivela",
  marcacao: "Marcação",
  carrinho: "Carrinho",
  cobertura: "Cobertura",
  linha_de_impedimento: "Linha de Impedimento",
  goleiro_pegador_penalti: "Pegador de Pênaltis",
  goleiro_1x1: "Goleiro 1x1",
  arremesso_longo: "Lateral Longo",
};

export interface PitchSlotAssignment {
  slotIndex: number;
  slotId: string;
  roleCode: number;
  defaultRole: TacticalRoleCode;
  role: TacticalRoleCode;
  pesX: number | null;
  pesY: number | null;
  defaultX: number;
  defaultY: number;
  x: number;
  y: number;
  isCustomPosition: boolean;
  attackArrows: number;
  defenseMentality: Pes6DefenseMentality;
  playerId: string | null;
}

export interface SquadGamePlanUi {
  id: GamePlanId;
  name: string;
  shortLabel: string;
  pes6Name: string;
  description: string;
  formationId: string;
  /** Último preset oficial escolhido para este plano (preservado ao customizar posições — A16-11). */
  baseFormationId: string;
  slots: PitchSlotAssignment[];
  teamSettings: SquadTeamSettings364BApi;
}

export interface SquadPlayer {
  id: string;
  clubPlayerId: string;
  optPlayerId: number | null;
  optSlotIndex: number | null;
  shirtNumber: number;
  name: string;
  shirtName: string | null;
  originalClubName: string | null;
  nationality: string;
  age: number;
  heightCm: number | null;
  weightKg: number | null;
  preferredFoot: PlayerPreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  basePlayablePositions: Pes6Position[];
  position: TacticalRoleCode;
  secondaryPositions: TacticalRoleCode[];
  positionCategory: PositionCategory;
  overall: number;
  baseOverall: number;
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  growthType: number | null;
  growthCurveId: Pes6GrowthCurveId;
  growthCurveLabel: string;
  growthCurveShortLabel: string;
  retiringAtSeasonEnd: boolean;
  salary: number;
  effectivePayrollSalary: number;
  isSalaryPaidByOriginClub: boolean;
  marketValue: number | null;
  acquiredPrice: number;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubName: string | null;
  transferListing: TransferListingStatus;
  isRetired: boolean;
}

export interface ClubSquadState {
  federationId: string;
  seasonId: string;
  clubId: string;
  clubName: string;
  /** Plano atualmente aberto para visualização/edição na prancheta (A/B/C). */
  activePlanId: GamePlanId;
  starterPlayerIds: string[];
  setPieces: SquadSetPieces364BApi;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  strategyAuto: boolean;
  plans: Record<GamePlanId, SquadGamePlanUi>;
  players: SquadPlayer[];
  auditLog: SquadClubAuditEntryApi[];
  version: number;
}

export interface SquadKpiSummary {
  /** Média natural dos 11 titulares reais do Plano A (1 casa decimal — SQD-OVR-01, T01-07, A16-15). */
  startingOverall: number;
  /** Média tática efetiva (com adaptação posicional) do plano atualmente em edição (1 casa decimal). */
  startingEffectiveOverall: number;
  attackRating: number;
  midfieldRating: number;
  defenseRating: number;
  tacticalFitPercent: number;
  outOfPositionCount: number;
  filledStartersCount: number;
  totalPlayersCount: number;
  benchCount: number;
  averageSquadOverall: number;
  averageAge: number;
  totalSalary: number;
  totalMarketValue: number | null;
  marketValueBasis: SquadMarketValueBasis;
  listedForSaleCount: number;
  listedForLoanCount: number;
  listedForMarketCount: number;
  onLoanCount: number;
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

export interface EffectiveRoleEvaluation {
  effectiveOverall: number;
  delta: number;
  fit: PositionFitLevel;
  fitLabel: string;
  /** Regra: SQD-TAC-01 (A16-12, D4.2) — aviso visual discreto de flanco invertido sem penalizar OVR. */
  isInvertedFoot: boolean;
}

export type SquadMutationResult =
  | { ok: true; state: ClubSquadState; message: string }
  | { ok: false; message: string };

export function isSquadViewTab(
  value: string | null | undefined,
): value is SquadViewTab {
  return value === "tactics" || value === "roster" || value === "strategy";
}

export function isCbOverlapQuickStrategyActive(
  quickStrategies: readonly number[],
): boolean {
  return quickStrategies.includes(PES6_CB_OVERLAP_STRATEGY_CODE);
}

export function mapPes6BaseToUiRole(
  pos: Pes6Position,
  preferredFoot: PlayerPreferredFoot,
  favouredSide: Pes6FavouredSide,
): TacticalRoleCode {
  const preferLeft =
    (preferredFoot === "left" && favouredSide !== "O") ||
    (preferredFoot === "right" && favouredSide === "O");
  switch (pos) {
    case "GK":
      return "GK";
    case "SW":
      return "SW";
    case "CB":
      return "CB";
    case "SB":
      return preferLeft ? "LB" : "RB";
    case "DM":
      return "DMF";
    case "WB":
      return preferLeft ? "LWB" : "RWB";
    case "CM":
      return "CMF";
    case "SM":
      return preferLeft ? "LMF" : "RMF";
    case "AM":
      return "AMF";
    case "WF":
      return preferLeft ? "LWF" : "RWF";
    case "SS":
      return "SS";
    case "CF":
      return "CF";
  }
}

export function mapUiRoleToBasePosition(role: TacticalRoleCode): Pes6Position {
  switch (role) {
    case "GK":
      return "GK";
    case "SW":
      return "SW";
    case "CB":
      return "CB";
    case "LB":
    case "RB":
      return "SB";
    case "DMF":
      return "DM";
    case "LWB":
    case "RWB":
      return "WB";
    case "CMF":
      return "CM";
    case "LMF":
    case "RMF":
      return "SM";
    case "AMF":
      return "AM";
    case "LWF":
    case "RWF":
      return "WF";
    case "SS":
      return "SS";
    case "CF":
      return "CF";
  }
}

function getUiRoleFlank(role: TacticalRoleCode): Pes6TacticalFlank {
  if (role === "LB" || role === "LWB" || role === "LMF" || role === "LWF") {
    return "left";
  }
  if (role === "RB" || role === "RWB" || role === "RMF" || role === "RWF") {
    return "right";
  }
  return "any";
}

const WEB_PITCH_X_MIN = 4;
const WEB_PITCH_X_MAX = 96;
const WEB_PITCH_Y_MIN = 8;
const WEB_PITCH_Y_MAX = 86;

/** Conversão biunívoca PES 6 (X=2..47, Y=6..99) -> Prancheta Web Vertical (x=4..96, y=8..86). */
export function pesToWebCoords(
  pesX: number | null,
  pesY: number | null,
): { x: number; y: number } {
  if (pesX === null || pesY === null) {
    return { x: 50, y: 90 };
  }
  const webX = Math.max(
    WEB_PITCH_X_MIN,
    Math.min(
      WEB_PITCH_X_MAX,
      Math.round(
        WEB_PITCH_X_MIN +
          ((pesY - 6) / 93) * (WEB_PITCH_X_MAX - WEB_PITCH_X_MIN),
      ),
    ),
  );
  const webY = Math.max(
    WEB_PITCH_Y_MIN,
    Math.min(
      WEB_PITCH_Y_MAX,
      Math.round(
        WEB_PITCH_Y_MIN +
          ((47 - pesX) / 45) * (WEB_PITCH_Y_MAX - WEB_PITCH_Y_MIN),
      ),
    ),
  );
  return { x: webX, y: webY };
}

/** Conversão biunívoca Web Vertical (x=4..96, y=8..86) -> PES 6 (X/Y) com clamping obrigatório de setor e flanco. */
export function webToPesCoordsForRole(
  roleCode: number,
  webX: number,
  webY: number,
): { pesX: number; pesY: number } {
  const desc = PES6_ROLE_CODE_TABLE[roleCode];
  if (!desc || desc.sector === "GK") {
    return { pesX: 2, pesY: 52 };
  }
  const normY =
    (Math.max(WEB_PITCH_Y_MIN, Math.min(WEB_PITCH_Y_MAX, webY)) -
      WEB_PITCH_Y_MIN) /
    (WEB_PITCH_Y_MAX - WEB_PITCH_Y_MIN);
  const normX =
    (Math.max(WEB_PITCH_X_MIN, Math.min(WEB_PITCH_X_MAX, webX)) -
      WEB_PITCH_X_MIN) /
    (WEB_PITCH_X_MAX - WEB_PITCH_X_MIN);
  const rawX = Math.round(47 - normY * 45);
  const rawY = Math.round(6 + normX * 93);
  return clampPes6CoordsForRole(roleCode, rawX, rawY);
}

export function detectFormationPresetIdFromSlots(
  slots: readonly PitchSlotAssignment[],
): string {
  const ordered = [...slots].sort((a, b) => a.slotIndex - b.slotIndex);
  if (ordered.length !== 11) return "custom";
  for (const [presetId, bytes] of Object.entries(PES6_FORMATION_PRESETS)) {
    let matches = true;
    for (let i = 0; i < 11; i++) {
      if (ordered[i]?.roleCode !== bytes[20 + i]) {
        matches = false;
        break;
      }
    }
    if (matches) return presetId;
  }
  return "custom";
}

const DEFAULT_GK_DESC: Pes6RoleCodeDescriptor = {
  code: 0,
  pes6Name: "GK",
  uiRole: "GK",
  basePosition: "GK",
  sector: "GK",
  flank: "any",
};

const DEFAULT_FORMATION_BYTES: readonly number[] =
  PES6_FORMATION_PRESETS["4-4-2 A"] ?? [];

function getRoleDescriptor(roleCode: number): Pes6RoleCodeDescriptor {
  return PES6_ROLE_CODE_TABLE[roleCode] ?? DEFAULT_GK_DESC;
}

function getPresetDefaultSlot(
  formationId: string,
  slotIndex: number,
): { roleCode: number; pesX: number | null; pesY: number | null } {
  const bytes = PES6_FORMATION_PRESETS[formationId] ?? DEFAULT_FORMATION_BYTES;
  const roleCode = bytes[20 + slotIndex] ?? 0;
  if (slotIndex === 0) {
    return { roleCode: 0, pesX: null, pesY: null };
  }
  return {
    roleCode,
    pesX: bytes[2 * (slotIndex - 1)] ?? 25,
    pesY: bytes[2 * (slotIndex - 1) + 1] ?? 52,
  };
}

export function mapApiPlayerToSquadPlayer(
  apiPlayer: SquadPlayerApi,
): SquadPlayer {
  const preferredFoot: PlayerPreferredFoot =
    apiPlayer.preferredFoot === "L" ? "left" : "right";
  const primaryRole = mapPes6BaseToUiRole(
    apiPlayer.registeredPosition,
    preferredFoot,
    apiPlayer.favouredSide,
  );

  // Regra: A16-12 — para `favouredSide === "B"`, expande ambos os flancos inclusive na posição registrada
  const secondarySet = new Set<TacticalRoleCode>();
  const allPositions = new Set<Pes6Position>([
    apiPlayer.registeredPosition,
    ...apiPlayer.playablePositions,
  ]);
  for (const pos of allPositions) {
    if (pos === "SB" && apiPlayer.favouredSide === "B") {
      secondarySet.add("LB");
      secondarySet.add("RB");
    } else if (pos === "SM" && apiPlayer.favouredSide === "B") {
      secondarySet.add("LMF");
      secondarySet.add("RMF");
    } else if (pos === "WB" && apiPlayer.favouredSide === "B") {
      secondarySet.add("LWB");
      secondarySet.add("RWB");
    } else if (pos === "WF" && apiPlayer.favouredSide === "B") {
      secondarySet.add("LWF");
      secondarySet.add("RWF");
    } else if (pos !== apiPlayer.registeredPosition) {
      secondarySet.add(
        mapPes6BaseToUiRole(pos, preferredFoot, apiPlayer.favouredSide),
      );
    }
  }
  secondarySet.delete(primaryRole);

  return {
    id: apiPlayer.id,
    clubPlayerId: apiPlayer.clubPlayerId,
    optPlayerId: apiPlayer.optPlayerId,
    optSlotIndex: apiPlayer.optSlotIndex,
    shirtNumber: apiPlayer.shirtNumber,
    name: apiPlayer.name,
    shirtName: apiPlayer.shirtName,
    originalClubName: apiPlayer.originalClubName,
    nationality: apiPlayer.nationality,
    age: apiPlayer.age,
    heightCm: apiPlayer.heightCm,
    weightKg: apiPlayer.weightKg,
    preferredFoot,
    favouredSide: apiPlayer.favouredSide,
    injuryTolerance: apiPlayer.injuryTolerance,
    registeredPosition: apiPlayer.registeredPosition,
    playablePositions: [...apiPlayer.playablePositions],
    basePlayablePositions:
      apiPlayer.basePlayablePositions &&
      apiPlayer.basePlayablePositions.length > 0
        ? [...apiPlayer.basePlayablePositions]
        : [...apiPlayer.playablePositions],
    position: primaryRole,
    secondaryPositions: Array.from(secondarySet),
    positionCategory: getPositionCategory(apiPlayer.registeredPosition),
    overall: apiPlayer.overall,
    baseOverall: apiPlayer.baseOverall,
    attributes99: { ...apiPlayer.attributes99 },
    baseAttributes99: { ...apiPlayer.baseAttributes99 },
    attributes8: { ...apiPlayer.attributes8 },
    baseAttributes8: { ...apiPlayer.baseAttributes8 },
    specialSkills: [...apiPlayer.specialSkills],
    growthType: apiPlayer.growthType ?? null,
    growthCurveId: apiPlayer.growthCurveId ?? "standard",
    growthCurveLabel: apiPlayer.growthCurveLabel ?? "Padrão",
    growthCurveShortLabel: apiPlayer.growthCurveShortLabel ?? "Padrão",
    retiringAtSeasonEnd: apiPlayer.retiringAtSeasonEnd === true,
    salary: apiPlayer.salary,
    effectivePayrollSalary:
      apiPlayer.effectivePayrollSalary ?? apiPlayer.salary,
    isSalaryPaidByOriginClub: apiPlayer.isSalaryPaidByOriginClub === true,
    marketValue: apiPlayer.marketValue ?? null,
    acquiredPrice: apiPlayer.acquiredPrice,
    isPreAllocated: apiPlayer.isPreAllocated,
    isOnLoan: apiPlayer.isOnLoan,
    loanFromClubName: apiPlayer.loanFromClubName,
    transferListing: apiPlayer.transferListing,
    isRetired: apiPlayer.isRetired,
  };
}

/**
 * Regra: SQD-ELE-01, D5 (A16-13) — hidrata atletas mesmo quando o clube tem 1..10 jogadores (`gamePlan === null`).
 */
export function hydrateSquadRosterFromApi(
  response: GetClubSquadApiResponse,
): SquadPlayer[] {
  return response.roster.map(mapApiPlayerToSquadPlayer);
}

function hydratePlanFromApi(
  planId: GamePlanId,
  apiGamePlan: SquadGamePlanApi,
  previousBaseFormationId?: string,
): SquadGamePlanUi {
  const meta = GAME_PLAN_META.find((m) => m.id === planId) ?? {
    id: "plan_a" as GamePlanId,
    name: "Plano A — Normal (Principal)",
    shortLabel: "Plano A",
    pes6Name: "Normal · Slot 0",
    description:
      "Formação principal carregada ao iniciar a partida no PES 6 (.opt Slot 0).",
  };
  const rawPlan = apiGamePlan.plans[planId];
  const isKnownPreset = Boolean(PES6_FORMATION_PRESETS[rawPlan.formationId]);
  const baseFormationId = isKnownPreset
    ? rawPlan.formationId
    : previousBaseFormationId && PES6_FORMATION_PRESETS[previousBaseFormationId]
      ? previousBaseFormationId
      : "4-4-2 A";

  const orderedSlots = [...rawPlan.slots].sort(
    (a, b) => a.slotIndex - b.slotIndex,
  );

  const slots: PitchSlotAssignment[] = orderedSlots.map((rawSlot) => {
    const desc = getRoleDescriptor(rawSlot.roleCode);
    const presetDefault = getPresetDefaultSlot(
      baseFormationId,
      rawSlot.slotIndex,
    );
    const defaultDesc = getRoleDescriptor(presetDefault.roleCode);
    const defaultWeb = pesToWebCoords(presetDefault.pesX, presetDefault.pesY);
    const currentWeb = pesToWebCoords(rawSlot.pesX, rawSlot.pesY);
    const isCustomPosition =
      rawSlot.slotIndex > 0 &&
      (rawSlot.roleCode !== presetDefault.roleCode ||
        rawSlot.pesX !== presetDefault.pesX ||
        rawSlot.pesY !== presetDefault.pesY);

    return {
      slotIndex: rawSlot.slotIndex,
      slotId: `slot-${rawSlot.slotIndex}`,
      roleCode: rawSlot.roleCode,
      defaultRole: defaultDesc.uiRole,
      role: desc.uiRole,
      pesX: rawSlot.pesX,
      pesY: rawSlot.pesY,
      defaultX: defaultWeb.x,
      defaultY: defaultWeb.y,
      x: currentWeb.x,
      y: currentWeb.y,
      isCustomPosition,
      attackArrows: rawSlot.attackArrows,
      defenseMentality: rawSlot.defenseMentality,
      playerId: apiGamePlan.starterPlayerIds[rawSlot.slotIndex] ?? null,
    };
  });

  return {
    id: planId,
    name: meta.name,
    shortLabel: meta.shortLabel,
    pes6Name: meta.pes6Name,
    description: meta.description,
    formationId: rawPlan.formationId,
    baseFormationId,
    slots,
    teamSettings: { ...rawPlan.teamSettings },
  };
}

export function hydrateSquadStateFromApi(
  response: GetClubSquadApiResponse,
  options?: {
    preserveEditingPlanId?: GamePlanId;
    previousBaseFormations?: Partial<Record<GamePlanId, string>>;
  },
): ClubSquadState | null {
  if (!response.gamePlan) return null;
  const players = hydrateSquadRosterFromApi(response);
  const gp = response.gamePlan;

  return {
    federationId: response.federation.id,
    seasonId: response.season.id,
    clubId: response.club.id,
    clubName: response.club.name,
    activePlanId: options?.preserveEditingPlanId ?? gp.activePlanId,
    starterPlayerIds: [...gp.starterPlayerIds],
    setPieces: { ...gp.setPieces },
    quickStrategies: [...gp.quickStrategies] as [
      number,
      number,
      number,
      number,
    ],
    cbOverlapStarterIndex: gp.cbOverlapStarterIndex,
    strategyAuto: gp.strategyAuto,
    plans: {
      plan_a: hydratePlanFromApi(
        "plan_a",
        gp,
        options?.previousBaseFormations?.plan_a,
      ),
      plan_b: hydratePlanFromApi(
        "plan_b",
        gp,
        options?.previousBaseFormations?.plan_b,
      ),
      plan_c: hydratePlanFromApi(
        "plan_c",
        gp,
        options?.previousBaseFormations?.plan_c,
      ),
    },
    players,
    auditLog: [...response.recentAuditLogs],
    version: gp.version,
  };
}

export function serializeSquadStateToTacticsPayload(
  state: ClubSquadState,
): UpdateClubTacticsPayload {
  const sanitized = sanitizeCbOverlap(state);
  const serializePlan = (planId: GamePlanId) => {
    const plan = sanitized.plans[planId];
    return {
      planId,
      formationId: plan.formationId,
      slots: plan.slots
        .slice()
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map(
          (slot): SquadTacticalSlot364BApi => ({
            slotIndex: slot.slotIndex,
            roleCode: slot.roleCode,
            pesX: slot.slotIndex === 0 ? null : slot.pesX,
            pesY: slot.slotIndex === 0 ? null : slot.pesY,
            attackArrows: slot.attackArrows,
            defenseMentality: slot.defenseMentality,
          }),
        ),
      teamSettings: { ...plan.teamSettings },
    };
  };

  return {
    expectedVersion: sanitized.version,
    activePlanId: sanitized.activePlanId,
    starterPlayerIds: [...sanitized.starterPlayerIds],
    setPieces: { ...sanitized.setPieces },
    quickStrategies: [...sanitized.quickStrategies] as [
      number,
      number,
      number,
      number,
    ],
    cbOverlapStarterIndex: sanitized.cbOverlapStarterIndex,
    strategyAuto: sanitized.strategyAuto,
    plans: {
      plan_a: serializePlan("plan_a"),
      plan_b: serializePlan("plan_b"),
      plan_c: serializePlan("plan_c"),
    },
  };
}

export function getActiveGamePlan(state: ClubSquadState): SquadGamePlanUi {
  return state.plans[state.activePlanId];
}

export function getStarterSlotByPlayerId(
  plan: SquadGamePlanUi,
): Map<string, PitchSlotAssignment> {
  const map = new Map<string, PitchSlotAssignment>();
  for (const slot of plan.slots) {
    if (slot.playerId) {
      map.set(slot.playerId, slot);
    }
  }
  return map;
}

/**
 * Regra: SQD-OVR-01, SQD-TAC-01 (A16-03, A16-12, D4):
 * - Nunca aplica pisos 30/35/40 que elevem OVR de atletas < 40 (usa `Math.max(1, overall - penalty)`).
 * - Trata `WB`/`LWB`/`RWB` como posição ponte (`DEF` + `MID`) avaliando `SB` e `SM` como Improvisado (-6).
 * - Flanco invertido exibe tag visual `"Pé invertido"` sem penalizar OVR.
 */
export function evaluatePlayerAtRole(
  player: SquadPlayer,
  role: TacticalRoleCode,
): EffectiveRoleEvaluation {
  const targetBase = mapUiRoleToBasePosition(role);
  const roleFlank = getUiRoleFlank(role);
  const preferLeft =
    (player.preferredFoot === "left" && player.favouredSide !== "O") ||
    (player.preferredFoot === "right" && player.favouredSide === "O");
  const naturalFlank: "left" | "right" = preferLeft ? "left" : "right";
  const isInvertedFoot =
    roleFlank !== "any" &&
    player.favouredSide !== "B" &&
    roleFlank !== naturalFlank;

  if (player.registeredPosition === targetBase) {
    return {
      effectiveOverall: player.overall,
      delta: 0,
      fit: "natural",
      fitLabel: "Natural",
      isInvertedFoot,
    };
  }
  if (player.playablePositions.includes(targetBase)) {
    const eff = Math.max(1, player.overall - 2);
    return {
      effectiveOverall: eff,
      delta: eff - player.overall,
      fit: "adapted",
      fitLabel: "Adaptado",
      isInvertedFoot,
    };
  }

  if (targetBase === "GK" || player.registeredPosition === "GK") {
    const eff = Math.max(1, player.overall - 25);
    return {
      effectiveOverall: eff,
      delta: eff - player.overall,
      fit: "out_of_position",
      fitLabel: "Fora de Posição",
      isInvertedFoot: false,
    };
  }

  const playerCat = getPositionCategory(player.registeredPosition);
  const targetCat = getPositionCategory(targetBase);
  const sameSector = playerCat === targetCat;
  const isWingBackBridge =
    (targetBase === "WB" && (playerCat === "DEF" || playerCat === "MID")) ||
    (player.registeredPosition === "WB" &&
      (targetCat === "DEF" || targetCat === "MID"));

  if (sameSector || isWingBackBridge) {
    const eff = Math.max(1, player.overall - 6);
    return {
      effectiveOverall: eff,
      delta: eff - player.overall,
      fit: "improvised",
      fitLabel: "Improvisado",
      isInvertedFoot,
    };
  }

  const eff = Math.max(1, player.overall - 13);
  return {
    effectiveOverall: eff,
    delta: eff - player.overall,
    fit: "out_of_position",
    fitLabel: "Fora de Posição",
    isInvertedFoot,
  };
}

function syncStarterIdsAcrossPlans(
  state: ClubSquadState,
  nextStarters: string[],
): ClubSquadState {
  const starterSet = new Set(nextStarters);
  const fallbackOutfield = nextStarters[1] ?? nextStarters[0] ?? "";

  const fixPiece = (currentId: string): string =>
    starterSet.has(currentId) ? currentId : fallbackOutfield;

  const syncPlanSlots = (plan: SquadGamePlanUi): SquadGamePlanUi => ({
    ...plan,
    slots: plan.slots.map((slot) => ({
      ...slot,
      playerId: nextStarters[slot.slotIndex] ?? null,
    })),
  });

  return {
    ...state,
    starterPlayerIds: nextStarters,
    setPieces: {
      longFreeKick: fixPiece(state.setPieces.longFreeKick),
      shortFreeKick: fixPiece(state.setPieces.shortFreeKick),
      leftCorner: fixPiece(state.setPieces.leftCorner),
      rightCorner: fixPiece(state.setPieces.rightCorner),
      penalty: fixPiece(state.setPieces.penalty),
      captain: fixPiece(state.setPieces.captain),
    },
    plans: {
      plan_a: syncPlanSlots(state.plans.plan_a),
      plan_b: syncPlanSlots(state.plans.plan_b),
      plan_c: syncPlanSlots(state.plans.plan_c),
    },
  };
}

/**
 * Regra: SQD-TAC-01 (A16-05, A16-11, D2) — valida `cbOverlapStarterIndex` exclusivamente contra
 * o Plano A (Normal / Slot 0) e exige código `6` (CB Overlap) nos 4 botões rápidos.
 */
function sanitizeCbOverlap(state: ClubSquadState): ClubSquadState {
  if (state.cbOverlapStarterIndex === 0) return state;
  if (!isCbOverlapQuickStrategyActive(state.quickStrategies)) {
    return { ...state, cbOverlapStarterIndex: 0 };
  }
  const primaryPlan = state.plans.plan_a;
  const slot = primaryPlan.slots.find(
    (s) => s.slotIndex === state.cbOverlapStarterIndex,
  );
  if (!slot || !isCenterBackRoleCode(slot.roleCode)) {
    return { ...state, cbOverlapStarterIndex: 0 };
  }
  return state;
}

/**
 * Regra: SQD-TAC-01, OPT-EXP-01 (A16-05, D1) — troca o plano `plan_b` ou `plan_c` com o `plan_a` (Normal / Slot 0).
 */
export function promoteEditingPlanToPrimary(
  state: ClubSquadState,
  sourcePlanId: "plan_b" | "plan_c",
): SquadMutationResult {
  const prevPrimary = state.plans.plan_a;
  const prevSource = state.plans[sourcePlanId];

  const primaryMeta = GAME_PLAN_META[0]!;
  const sourceMeta =
    GAME_PLAN_META.find((m) => m.id === sourcePlanId) ?? GAME_PLAN_META[1]!;

  const nextPlanA: SquadGamePlanUi = {
    ...prevSource,
    id: "plan_a",
    name: primaryMeta.name,
    shortLabel: primaryMeta.shortLabel,
    pes6Name: primaryMeta.pes6Name,
    description: primaryMeta.description,
    slots: prevSource.slots.map((s) => ({ ...s })),
    teamSettings: { ...prevSource.teamSettings },
  };
  const nextSource: SquadGamePlanUi = {
    ...prevPrimary,
    id: sourcePlanId,
    name: sourceMeta.name,
    shortLabel: sourceMeta.shortLabel,
    pes6Name: sourceMeta.pes6Name,
    description: sourceMeta.description,
    slots: prevPrimary.slots.map((s) => ({ ...s })),
    teamSettings: { ...prevPrimary.teamSettings },
  };

  const nextState = sanitizeCbOverlap({
    ...state,
    activePlanId: "plan_a",
    plans: {
      ...state.plans,
      plan_a: nextPlanA,
      [sourcePlanId]: nextSource,
    },
  });

  const label = sourcePlanId === "plan_b" ? "Plano B" : "Plano C";
  return {
    ok: true,
    state: nextState,
    message: `${label} (${prevSource.formationId}) promovido para Plano A (Principal no .opt).`,
  };
}

export function changeActiveFormation(
  state: ClubSquadState,
  formationId: string,
): SquadMutationResult {
  const bytes = PES6_FORMATION_PRESETS[formationId];
  if (!bytes) {
    return { ok: false, message: "Formação PES 6 não reconhecida." };
  }

  const currentPlan = state.plans[state.activePlanId];
  const nextSlots: PitchSlotAssignment[] = Array.from(
    { length: 11 },
    (_, slotIndex) => {
      const roleCode = bytes[20 + slotIndex] ?? 0;
      const desc = getRoleDescriptor(roleCode);
      const pesX = slotIndex === 0 ? null : (bytes[2 * (slotIndex - 1)] ?? 25);
      const pesY =
        slotIndex === 0 ? null : (bytes[2 * (slotIndex - 1) + 1] ?? 52);
      const web = pesToWebCoords(pesX, pesY);
      const prevSlot = currentPlan.slots[slotIndex];

      return {
        slotIndex,
        slotId: `slot-${slotIndex}`,
        roleCode,
        defaultRole: desc.uiRole,
        role: desc.uiRole,
        pesX,
        pesY,
        defaultX: web.x,
        defaultY: web.y,
        x: web.x,
        y: web.y,
        isCustomPosition: false,
        attackArrows:
          slotIndex === 0
            ? (prevSlot?.attackArrows ?? 0) & PES6_ATTACK_ARROW_GK_MASK
            : (prevSlot?.attackArrows ?? 0),
        defenseMentality: prevSlot?.defenseMentality ?? "normal",
        playerId: state.starterPlayerIds[slotIndex] ?? null,
      };
    },
  );

  const nextState = sanitizeCbOverlap({
    ...state,
    plans: {
      ...state.plans,
      [state.activePlanId]: {
        ...currentPlan,
        formationId,
        baseFormationId: formationId,
        slots: nextSlots,
      },
    },
  });

  return {
    ok: true,
    state: nextState,
    message: `Formação alterada para ${formationId} no ${currentPlan.shortLabel}.`,
  };
}

export function assignOrSwapPlayerToSlot(
  state: ClubSquadState,
  playerId: string,
  targetSlotIndex: number,
): SquadMutationResult {
  if (targetSlotIndex < 0 || targetSlotIndex > 10) {
    return { ok: false, message: "Vaga tática inválida." };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { ok: false, message: "Jogador não encontrado no elenco." };
  }

  const nextStarters = [...state.starterPlayerIds];
  const currentIdx = nextStarters.indexOf(playerId);
  const displacedId = nextStarters[targetSlotIndex];

  if (currentIdx === targetSlotIndex) {
    return { ok: false, message: `${player.name} já ocupa esta posição.` };
  }

  if (currentIdx >= 0 && displacedId !== undefined) {
    nextStarters[currentIdx] = displacedId;
    nextStarters[targetSlotIndex] = playerId;
  } else {
    nextStarters[targetSlotIndex] = playerId;
  }

  const nextState = syncStarterIdsAcrossPlans(state, nextStarters);
  const targetRole =
    nextState.plans[nextState.activePlanId].slots[targetSlotIndex]?.role ?? "";

  return {
    ok: true,
    state: nextState,
    message: `${player.name} escalado como ${targetRole}.`,
  };
}

export function swapTwoPlayers(
  state: ClubSquadState,
  playerAId: string,
  playerBId: string,
): SquadMutationResult {
  if (playerAId === playerBId) {
    return { ok: false, message: "Selecione dois atletas diferentes." };
  }
  const idxA = state.starterPlayerIds.indexOf(playerAId);
  const idxB = state.starterPlayerIds.indexOf(playerBId);
  if (idxA === -1 && idxB === -1) {
    return {
      ok: false,
      message: "Ao menos um dos jogadores precisa estar entre os 11 titulares.",
    };
  }

  const nextStarters = [...state.starterPlayerIds];
  if (idxA >= 0 && idxB >= 0) {
    nextStarters[idxA] = playerBId;
    nextStarters[idxB] = playerAId;
  } else if (idxA >= 0) {
    nextStarters[idxA] = playerBId;
  } else {
    nextStarters[idxB] = playerAId;
  }

  const nameA = state.players.find((p) => p.id === playerAId)?.name ?? "Atleta";
  const nameB = state.players.find((p) => p.id === playerBId)?.name ?? "Atleta";

  return {
    ok: true,
    state: syncStarterIdsAcrossPlans(state, nextStarters),
    message: `Troca concluída entre ${nameA} e ${nameB}.`,
  };
}

export type ResolveDropRoleResult =
  | { ok: true; roleCode: number; pesX: number; pesY: number }
  | { ok: false; reason: string };

const SECTOR_LABELS_PT: Readonly<Record<"DEF" | "MID" | "ATT", string>> = {
  DEF: "Defesa (DEF)",
  MID: "Meio-Campo (MEI)",
  ATT: "Ataque (ATA)",
};

/**
 * Escolhe o roleCode PES 6 (1..40) fiel às coordenadas (webX, webY) garantindo:
 * - unicidade entre os 10 titulares de linha
 * - nunca gera ASW (5) legado (A16-11)
 * - sem teleporte silencioso para outro setor quando o setor alvo está cheio ou o de origem fica no mínimo (A16-11)
 * - limites DEF 2..5 / MID 2..6 / ATT 1..5 e exclusividade lateral LWB(15) / RWB(16).
 */
export function resolveValidPes6RoleForDropDetailed(params: {
  slots: readonly PitchSlotAssignment[];
  movingSlotIndex: number;
  webX: number;
  webY: number;
}): ResolveDropRoleResult {
  const { slots, movingSlotIndex, webX, webY } = params;
  const movingSlot = slots.find((s) => s.slotIndex === movingSlotIndex);
  const previousSector = movingSlot
    ? PES6_ROLE_CODE_TABLE[movingSlot.roleCode]?.sector
    : null;
  const otherSlots = slots.filter(
    (s) => s.slotIndex !== 0 && s.slotIndex !== movingSlotIndex,
  );
  const usedRoles = new Set(otherSlots.map((s) => s.roleCode));

  let otherDef = 0;
  let otherMid = 0;
  let otherAtt = 0;
  for (const s of otherSlots) {
    const sector = PES6_ROLE_CODE_TABLE[s.roleCode]?.sector;
    if (sector === "DEF") otherDef += 1;
    else if (sector === "MID") otherMid += 1;
    else if (sector === "ATT") otherAtt += 1;
  }

  const normY =
    (Math.max(WEB_PITCH_Y_MIN, Math.min(WEB_PITCH_Y_MAX, webY)) -
      WEB_PITCH_Y_MIN) /
    (WEB_PITCH_Y_MAX - WEB_PITCH_Y_MIN);
  const normX =
    (Math.max(WEB_PITCH_X_MIN, Math.min(WEB_PITCH_X_MAX, webX)) -
      WEB_PITCH_X_MIN) /
    (WEB_PITCH_X_MAX - WEB_PITCH_X_MIN);
  const desiredPesX = Math.round(47 - normY * 45);
  const desiredPesY = Math.round(6 + normX * 93);

  const targetSector: "DEF" | "MID" | "ATT" =
    desiredPesX <= 15 ? "DEF" : desiredPesX <= 34 ? "MID" : "ATT";

  const nextCounts = {
    DEF: otherDef + (targetSector === "DEF" ? 1 : 0),
    MID: otherMid + (targetSector === "MID" ? 1 : 0),
    ATT: otherAtt + (targetSector === "ATT" ? 1 : 0),
  };

  // Checa limite máximo do setor destino sem teleportar para outro setor
  if (nextCounts[targetSector] > PES6_SECTOR_COUNT_BOUNDS[targetSector].max) {
    return {
      ok: false,
      reason: `Setor ${SECTOR_LABELS_PT[targetSector]} já atingiu o limite máximo do PES 6 (${PES6_SECTOR_COUNT_BOUNDS[targetSector].max} atletas).`,
    };
  }

  // Checa mínimo do setor de origem (ou qualquer outro setor)
  for (const sec of ["DEF", "MID", "ATT"] as const) {
    if (nextCounts[sec] < PES6_SECTOR_COUNT_BOUNDS[sec].min) {
      return {
        ok: false,
        reason: `Movimento bloqueado: o PES 6 exige no mínimo ${PES6_SECTOR_COUNT_BOUNDS[sec].min} atleta(s) no setor ${SECTOR_LABELS_PT[sec]}${
          previousSector === sec ? " (setor de origem no limite mínimo)" : ""
        }.`,
      };
    }
  }

  // Regra: A16-11 — nunca inclui código 5 (ASW legado) em novos reposicionamentos
  const preferredOrderForTargetSector = (): number[] => {
    const isLeft = desiredPesY <= 36;
    const isRight = desiredPesY >= 68;

    if (targetSector === "DEF") {
      if (isLeft) return [8, 1, 2, 3, 6, 7, 4];
      if (isRight) return [9, 7, 6, 3, 2, 1, 4];
      if (desiredPesX <= 6) return [4, 3, 1, 7, 2, 6];
      return [3, 1, 7, 2, 6, 4, 8, 9];
    }
    if (targetSector === "MID") {
      if (desiredPesX <= 22) {
        if (isLeft) return [15, 22, 10, 11, 12, 13, 14, 17, 18];
        if (isRight) return [16, 23, 14, 13, 12, 11, 10, 20, 21];
        return [12, 10, 14, 11, 13, 19, 17, 21, 18, 20];
      }
      if (desiredPesX <= 29) {
        if (isLeft) return [22, 15, 17, 18, 19, 24, 25];
        if (isRight) return [23, 16, 21, 20, 19, 28, 27];
        return [19, 17, 21, 18, 20, 26, 24, 28, 12, 10];
      }
      if (isLeft) return [22, 24, 25, 26, 17, 18];
      if (isRight) return [23, 28, 27, 26, 21, 20];
      return [26, 24, 28, 25, 27, 19, 17, 21];
    }
    if (isLeft) return [29, 31, 32, 36, 37, 38];
    if (isRight) return [30, 35, 34, 40, 39, 38];
    if (desiredPesX <= 39) return [33, 31, 35, 32, 34, 38, 36, 40];
    return [38, 36, 40, 37, 39, 33, 31, 35, 29, 30];
  };

  const allCodesInTargetSector = Object.values(PES6_ROLE_CODE_TABLE)
    .filter(
      (d) => d.sector === targetSector && d.code !== PES6_LEGACY_ASW_ROLE_CODE,
    )
    .map((d) => d.code);

  const canUseRole = (code: number): boolean => {
    if (code === PES6_LEGACY_ASW_ROLE_CODE) return false;
    if (usedRoles.has(code)) return false;
    const desc = PES6_ROLE_CODE_TABLE[code];
    if (!desc || desc.sector !== targetSector) return false;
    // Se já existe um ASW (5) legado no plano, não cria CWP (4) duplicando líbero
    if (code === 4 && usedRoles.has(PES6_LEGACY_ASW_ROLE_CODE)) return false;
    if (code === 15 && (usedRoles.has(8) || usedRoles.has(22))) return false;
    if ((code === 8 || code === 22) && usedRoles.has(15)) return false;
    if (code === 16 && (usedRoles.has(9) || usedRoles.has(23))) return false;
    if ((code === 9 || code === 23) && usedRoles.has(16)) return false;
    return true;
  };

  const candidates = [
    ...preferredOrderForTargetSector(),
    ...allCodesInTargetSector,
  ];

  for (const code of candidates) {
    if (canUseRole(code)) {
      const clamped = webToPesCoordsForRole(code, webX, webY);
      return { ok: true, roleCode: code, ...clamped };
    }
  }

  return {
    ok: false,
    reason: `Não há função tática livre no setor ${SECTOR_LABELS_PT[targetSector]} compatível com a exclusividade lateral do PES 6 (LWB/RWB).`,
  };
}

export function resolveValidPes6RoleForDrop(params: {
  slots: readonly PitchSlotAssignment[];
  movingSlotIndex: number;
  webX: number;
  webY: number;
}): { roleCode: number; pesX: number; pesY: number } | null {
  const result = resolveValidPes6RoleForDropDetailed(params);
  if (!result.ok) return null;
  return {
    roleCode: result.roleCode,
    pesX: result.pesX,
    pesY: result.pesY,
  };
}

export function derivePes6PreviewRole(
  slots: readonly PitchSlotAssignment[],
  movingSlotIndex: number,
  webX: number,
  webY: number,
): TacticalRoleCode {
  const resolved = resolveValidPes6RoleForDropDetailed({
    slots,
    movingSlotIndex,
    webX,
    webY,
  });
  if (!resolved.ok) {
    return slots[movingSlotIndex]?.role ?? "CMF";
  }
  return PES6_ROLE_CODE_TABLE[resolved.roleCode]?.uiRole ?? "CMF";
}

export function repositionPitchSlot(
  state: ClubSquadState,
  slotIndex: number,
  webX: number,
  webY: number,
): SquadMutationResult {
  if (slotIndex === 0) {
    return {
      ok: false,
      message: "O goleiro possui posição fixa na meta no PES 6.",
    };
  }

  const activePlan = state.plans[state.activePlanId];
  const targetSlot = activePlan.slots.find((s) => s.slotIndex === slotIndex);
  if (!targetSlot) {
    return { ok: false, message: "Posição não encontrada no plano ativo." };
  }

  const resolved = resolveValidPes6RoleForDropDetailed({
    slots: activePlan.slots,
    movingSlotIndex: slotIndex,
    webX,
    webY,
  });
  if (!resolved.ok) {
    return {
      ok: false,
      message: resolved.reason,
    };
  }

  const desc = getRoleDescriptor(resolved.roleCode);
  const finalWeb = pesToWebCoords(resolved.pesX, resolved.pesY);
  const nextSlots = activePlan.slots.map((slot) =>
    slot.slotIndex === slotIndex
      ? {
          ...slot,
          roleCode: resolved.roleCode,
          role: desc.uiRole,
          pesX: resolved.pesX,
          pesY: resolved.pesY,
          x: finalWeb.x,
          y: finalWeb.y,
          isCustomPosition: true,
        }
      : slot,
  );

  const nextFormationId = detectFormationPresetIdFromSlots(nextSlots);

  const nextState = sanitizeCbOverlap({
    ...state,
    plans: {
      ...state.plans,
      [state.activePlanId]: {
        ...activePlan,
        formationId: nextFormationId,
        baseFormationId: PES6_FORMATION_PRESETS[nextFormationId]
          ? nextFormationId
          : activePlan.baseFormationId,
        slots: nextSlots,
      },
    },
  });

  const playerName =
    state.players.find((p) => p.id === targetSlot.playerId)?.name ?? "Titular";

  return {
    ok: true,
    state: nextState,
    message: `${playerName} reposicionado como ${desc.uiRole} (X:${resolved.pesX} · Y:${resolved.pesY}).`,
  };
}

/**
 * Regra: A16-11 — restaura a última formação-base escolhida do plano (em vez de forçar 4-4-2 A).
 */
export function resetActiveFormationPositions(
  state: ClubSquadState,
): SquadMutationResult {
  const activePlan = state.plans[state.activePlanId];
  const presetKey = PES6_FORMATION_PRESETS[activePlan.formationId]
    ? activePlan.formationId
    : PES6_FORMATION_PRESETS[activePlan.baseFormationId]
      ? activePlan.baseFormationId
      : "4-4-2 A";
  return changeActiveFormation(state, presetKey);
}

function solveBestStartersForSlots(
  players: readonly SquadPlayer[],
  slots: readonly PitchSlotAssignment[],
): string[] {
  const remaining = [...players];
  const chosen: string[] = [];

  for (const slot of slots) {
    if (remaining.length === 0) break;
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (!candidate) continue;
      const evalFit = evaluatePlayerAtRole(candidate, slot.role);
      const fitBonus =
        evalFit.fit === "natural"
          ? 20
          : evalFit.fit === "adapted"
            ? 10
            : evalFit.fit === "improvised"
              ? 0
              : -25;
      const score = evalFit.effectiveOverall + fitBonus;
      const currentBest = remaining[bestIdx];
      if (
        score > bestScore ||
        (score === bestScore &&
          currentBest !== undefined &&
          candidate.overall > currentBest.overall)
      ) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    if (picked) {
      chosen.push(picked.id);
    }
  }

  return chosen;
}

export function applyBestLineupForCurrentFormation(
  state: ClubSquadState,
): SquadMutationResult {
  if (state.players.length < 11) {
    return {
      ok: false,
      message: "São necessários ao menos 11 atletas no elenco.",
    };
  }

  const activePlan = state.plans[state.activePlanId];
  const bestStarters = solveBestStartersForSlots(
    state.players,
    activePlan.slots,
  );
  const nextState = syncStarterIdsAcrossPlans(state, bestStarters);

  return {
    ok: true,
    state: nextState,
    message: `Melhor XI aplicado para ${activePlan.formationId}.`,
  };
}

export function applyBestFormationAndLineup(
  state: ClubSquadState,
): SquadMutationResult {
  if (state.players.length < 11) {
    return {
      ok: false,
      message: "São necessários ao menos 11 atletas no elenco.",
    };
  }

  let bestFormationId = "4-4-2 A";
  let bestScore = -Infinity;
  let bestState: ClubSquadState | null = null;

  for (const preset of FORMATIONS_CATALOG) {
    const changed = changeActiveFormation(state, preset.id);
    if (!changed.ok) continue;
    const plan = changed.state.plans[changed.state.activePlanId];
    const starters = solveBestStartersForSlots(state.players, plan.slots);
    const candidateState = syncStarterIdsAcrossPlans(changed.state, starters);
    const kpi = computeSquadKpiSummary(candidateState);
    const score =
      kpi.startingEffectiveOverall * 100 +
      kpi.tacticalFitPercent -
      kpi.outOfPositionCount * 15;
    if (score > bestScore) {
      bestScore = score;
      bestFormationId = preset.id;
      bestState = candidateState;
    }
  }

  if (!bestState) {
    return { ok: false, message: "Não foi possível otimizar a formação." };
  }

  return {
    ok: true,
    state: bestState,
    message: `Formação ideal encontrada: ${bestFormationId} com Melhor XI escalado.`,
  };
}

export function toggleSlotAttackArrow(
  state: ClubSquadState,
  slotIndex: number,
  bitMask: number,
): SquadMutationResult {
  const activePlan = state.plans[state.activePlanId];
  const slot = activePlan.slots.find((s) => s.slotIndex === slotIndex);
  if (!slot) {
    return { ok: false, message: "Slot tático não encontrado." };
  }

  if (slotIndex === 0 && (bitMask & ~PES6_ATTACK_ARROW_GK_MASK) !== 0) {
    return {
      ok: false,
      message:
        "No PES 6, o goleiro só aceita setas para frente (↑) ou recuo (↓).",
    };
  }

  const isCurrentlyActive = (slot.attackArrows & bitMask) !== 0;
  let nextArrows = isCurrentlyActive
    ? slot.attackArrows & ~bitMask
    : slot.attackArrows | bitMask;

  if (
    !isCurrentlyActive &&
    countSetBits8(nextArrows) > PES6_ATTACK_ARROW_MAX_BITS
  ) {
    return {
      ok: false,
      message:
        "Limite do PES 6 atingido: cada jogador pode ter no máximo 2 setas de ataque.",
    };
  }

  if (slotIndex === 0) {
    nextArrows = nextArrows & PES6_ATTACK_ARROW_GK_MASK;
  }

  const nextSlots = activePlan.slots.map((s) =>
    s.slotIndex === slotIndex ? { ...s, attackArrows: nextArrows } : s,
  );

  return {
    ok: true,
    state: {
      ...state,
      plans: {
        ...state.plans,
        [state.activePlanId]: {
          ...activePlan,
          slots: nextSlots,
        },
      },
    },
    message: "Setas de ataque atualizadas.",
  };
}

export function updateSlotDefenseMentality(
  state: ClubSquadState,
  slotIndex: number,
  defenseMentality: Pes6DefenseMentality,
): SquadMutationResult {
  const activePlan = state.plans[state.activePlanId];
  const nextSlots = activePlan.slots.map((s) =>
    s.slotIndex === slotIndex ? { ...s, defenseMentality } : s,
  );

  return {
    ok: true,
    state: {
      ...state,
      plans: {
        ...state.plans,
        [state.activePlanId]: {
          ...activePlan,
          slots: nextSlots,
        },
      },
    },
    message: `Mentalidade defensiva ajustada para ${PES6_DEFENSE_MENTALITY_LABELS[defenseMentality].label}.`,
  };
}

export function updateActivePlanTeamSettings(
  state: ClubSquadState,
  patch: Partial<SquadTeamSettings364BApi>,
): SquadMutationResult {
  const activePlan = state.plans[state.activePlanId];
  return {
    ok: true,
    state: {
      ...state,
      plans: {
        ...state.plans,
        [state.activePlanId]: {
          ...activePlan,
          teamSettings: {
            ...activePlan.teamSettings,
            ...patch,
          },
        },
      },
    },
    message: `Ajustes coletivos do ${activePlan.shortLabel} atualizados.`,
  };
}

export function updateSetPieceAssignment(
  state: ClubSquadState,
  roleKey: SetPieceRoleKey,
  playerId: string,
): SquadMutationResult {
  if (!state.starterPlayerIds.includes(playerId)) {
    return {
      ok: false,
      message: "O cobrador ou capitão precisa estar entre os 11 titulares.",
    };
  }
  const player = state.players.find((p) => p.id === playerId);
  return {
    ok: true,
    state: {
      ...state,
      setPieces: {
        ...state.setPieces,
        [roleKey]: playerId,
      },
    },
    message: `${player?.name ?? "Titular"} definido em ${SET_PIECE_ROLE_LABELS[roleKey].label}.`,
  };
}

export function autoAssignAllSetPieces(
  state: ClubSquadState,
): SquadMutationResult {
  const playerMap = new Map(state.players.map((p) => [p.id, p]));
  const outfield = state.starterPlayerIds
    .slice(1)
    .map((id) => playerMap.get(id))
    .filter((p): p is SquadPlayer => Boolean(p));

  const firstOutfield = outfield[0];
  if (!firstOutfield) {
    return { ok: false, message: "Nenhum jogador de linha escalado." };
  }

  const pickBest = (scoreFn: (p: SquadPlayer) => number): string => {
    let best: SquadPlayer = firstOutfield;
    let bestVal = -Infinity;
    for (const p of outfield) {
      const score = scoreFn(p);
      if (score > bestVal) {
        bestVal = score;
        best = p;
      }
    }
    return best.id;
  };

  return {
    ok: true,
    state: {
      ...state,
      setPieces: {
        longFreeKick: pickBest(
          (p) =>
            p.attributes99.freeKickAccuracy * 0.6 +
            p.attributes99.shotPower * 0.25 +
            p.attributes99.curling * 0.15,
        ),
        shortFreeKick: pickBest(
          (p) =>
            p.attributes99.freeKickAccuracy * 0.65 +
            p.attributes99.curling * 0.35,
        ),
        leftCorner: pickBest(
          (p) =>
            p.attributes99.longPassAccuracy * 0.55 +
            p.attributes99.curling * 0.35 +
            p.attributes99.freeKickAccuracy * 0.1,
        ),
        rightCorner: pickBest(
          (p) =>
            p.attributes99.longPassAccuracy * 0.55 +
            p.attributes99.curling * 0.35 +
            p.attributes99.freeKickAccuracy * 0.1,
        ),
        penalty: pickBest(
          (p) =>
            p.attributes99.shotAccuracy * 0.55 +
            p.attributes99.mentality * 0.25 +
            p.attributes99.shotTechnique * 0.2,
        ),
        captain: pickBest(
          (p) =>
            p.attributes99.mentality * 0.45 +
            p.attributes99.teamwork * 0.35 +
            p.overall * 0.2,
        ),
      },
    },
    message:
      "Capitão e cobradores de bola parada otimizados pelos atributos PES 6.",
  };
}

export function updateQuickStrategySlot(
  state: ClubSquadState,
  buttonIndex: 0 | 1 | 2 | 3,
  code: number,
): SquadMutationResult {
  if (
    !Number.isInteger(code) ||
    code < PES6_QUICK_STRATEGY_MIN ||
    code > PES6_QUICK_STRATEGY_MAX
  ) {
    return { ok: false, message: "Código de estratégia rápida inválido." };
  }
  const next: [number, number, number, number] = [...state.quickStrategies];
  next[buttonIndex] = code;

  // Regra: SQD-TAC-01 (A16-05, A16-11, D2) — CB Overlap sempre vinculado ao código 6 e ao Plano A (Normal)
  let nextCbOverlap = state.cbOverlapStarterIndex;
  if (!next.includes(PES6_CB_OVERLAP_STRATEGY_CODE)) {
    nextCbOverlap = 0;
  } else if (
    code === PES6_CB_OVERLAP_STRATEGY_CODE &&
    nextCbOverlap === 0
  ) {
    const firstCb = state.plans.plan_a.slots.find((s) =>
      isCenterBackRoleCode(s.roleCode),
    );
    if (firstCb) {
      nextCbOverlap = firstCb.slotIndex;
    }
  }

  const btnLabel =
    PES6_QUICK_STRATEGY_BUTTONS[buttonIndex]?.label ??
    `Botão ${buttonIndex + 1}`;
  return {
    ok: true,
    state: sanitizeCbOverlap({
      ...state,
      quickStrategies: next,
      cbOverlapStarterIndex: nextCbOverlap,
    }),
    message: `Estratégia rápida do ${btnLabel} atualizada.`,
  };
}

export function updateCbOverlapStarter(
  state: ClubSquadState,
  starterIndex: number,
): SquadMutationResult {
  if (starterIndex === 0) {
    return {
      ok: true,
      state: { ...state, cbOverlapStarterIndex: 0 },
      message: "Zagueiro Surpresa (CB Overlap) desativado.",
    };
  }
  if (!isCbOverlapQuickStrategyActive(state.quickStrategies)) {
    return {
      ok: false,
      message:
        "Atribua a estratégia código 6 (CB Overlap) a um dos 4 botões rápidos antes de selecionar o zagueiro.",
    };
  }
  const primaryPlan = state.plans.plan_a;
  const slot = primaryPlan.slots.find((s) => s.slotIndex === starterIndex);
  if (!slot || !isCenterBackRoleCode(slot.roleCode)) {
    return {
      ok: false,
      message:
        "Apenas titulares posicionados como zagueiro/líbero (CB/SW) no Plano A podem executar CB Overlap.",
    };
  }
  const player = state.players.find((p) => p.id === slot.playerId);
  return {
    ok: true,
    state: { ...state, cbOverlapStarterIndex: starterIndex },
    message: `${player?.name ?? "Zagueiro"} definido para Zagueiro Surpresa (CB Overlap).`,
  };
}

export function updateStrategyAuto(
  state: ClubSquadState,
  strategyAuto: boolean,
): SquadMutationResult {
  return {
    ok: true,
    state: { ...state, strategyAuto },
    message: strategyAuto
      ? "Modo automático de estratégias PES 6 ativado."
      : "Modo manual de estratégias PES 6 ativado.",
  };
}

function resolveMarketValueSummaryFromPlayers(
  players: readonly SquadPlayer[],
  apiSummary?: GetClubSquadApiResponse["summary"] | null,
): { totalMarketValue: number | null; marketValueBasis: SquadMarketValueBasis } {
  if (apiSummary) {
    return {
      totalMarketValue: apiSummary.totalMarketValue,
      marketValueBasis: apiSummary.marketValueBasis,
    };
  }
  const owned = players.filter((p) => !p.isOnLoan);
  const valued = owned.filter(
    (p): p is SquadPlayer & { marketValue: number } => p.marketValue !== null,
  );
  if (valued.length === 0) {
    return { totalMarketValue: null, marketValueBasis: "none" };
  }
  const hasAcquired = owned.some((p) => p.acquiredPrice > 0);
  const sum = valued.reduce((acc, p) => acc + p.marketValue, 0);
  return {
    totalMarketValue: sum,
    marketValueBasis:
      valued.length > owned.filter((p) => p.acquiredPrice > 0).length
        ? "ovr_table"
        : hasAcquired
          ? "acquired_cost"
          : "ovr_table",
  };
}

export function computeSquadKpiSummary(
  state: ClubSquadState,
  apiSummary?: GetClubSquadApiResponse["summary"] | null,
): SquadKpiSummary {
  const playerMap = new Map(state.players.map((p) => [p.id, p]));
  const editingPlan = state.plans[state.activePlanId];
  const primaryPlan = state.plans.plan_a;

  const evals: Array<{
    sector: Pes6TacticalSector;
    effective: number;
    fit: PositionFitLevel;
  }> = [];

  for (const slot of editingPlan.slots) {
    if (!slot.playerId) continue;
    const player = playerMap.get(slot.playerId);
    if (!player) continue;
    const evaluation = evaluatePlayerAtRole(player, slot.role);
    const sector = PES6_ROLE_CODE_TABLE[slot.roleCode]?.sector ?? "MID";
    evals.push({
      sector,
      effective: evaluation.effectiveOverall,
      fit: evaluation.fit,
    });
  }

  // Regra: SQD-OVR-01, T01-07, A16-15 — "XI Titular" é a média natural (1 casa decimal) dos 11 titulares reais do Plano A
  const primaryStarterNaturalOveralls: number[] = [];
  for (const slot of primaryPlan.slots) {
    if (!slot.playerId) continue;
    const player = playerMap.get(slot.playerId);
    if (player) {
      primaryStarterNaturalOveralls.push(player.overall);
    }
  }

  const avgRoundedInt = (values: number[]): number =>
    values.length === 0
      ? 0
      : Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);

  const startingOverall =
    calculateStartingElevenAverageOverall(primaryStarterNaturalOveralls) ?? 0;
  const startingEffectiveOverall =
    calculateAverageOverall(evals.map((e) => e.effective)) ?? 0;
  const defenseRating = avgRoundedInt(
    evals
      .filter((e) => e.sector === "GK" || e.sector === "DEF")
      .map((e) => e.effective),
  );
  const midfieldRating = avgRoundedInt(
    evals.filter((e) => e.sector === "MID").map((e) => e.effective),
  );
  const attackRating = avgRoundedInt(
    evals.filter((e) => e.sector === "ATT").map((e) => e.effective),
  );

  const fitPoints = evals.reduce((sum, e) => {
    if (e.fit === "natural") return sum + 100;
    if (e.fit === "adapted") return sum + 85;
    if (e.fit === "improvised") return sum + 65;
    return sum + 35;
  }, 0);

  const totalPlayersCount = state.players.length;
  const filledStartersCount = evals.length;
  const listedForSaleCount = state.players.filter(
    (p) => p.transferListing === "for_sale",
  ).length;
  const listedForLoanCount = state.players.filter(
    (p) => p.transferListing === "for_loan",
  ).length;

  const marketValueInfo = resolveMarketValueSummaryFromPlayers(
    state.players,
    apiSummary,
  );
  const totalSalary =
    apiSummary !== undefined && apiSummary !== null
      ? apiSummary.totalPayrollPerRound
      : state.players.reduce((s, p) => s + p.effectivePayrollSalary, 0);

  return {
    startingOverall,
    startingEffectiveOverall,
    attackRating,
    midfieldRating,
    defenseRating,
    tacticalFitPercent:
      evals.length > 0 ? Math.round(fitPoints / evals.length) : 0,
    outOfPositionCount: evals.filter((e) => e.fit === "out_of_position").length,
    filledStartersCount,
    totalPlayersCount,
    benchCount: Math.max(0, totalPlayersCount - filledStartersCount),
    averageSquadOverall:
      calculateAverageOverall(state.players.map((p) => p.overall)) ?? 0,
    averageAge:
      calculateAverageOverall(state.players.map((p) => p.age)) ?? 0,
    totalSalary,
    totalMarketValue: marketValueInfo.totalMarketValue,
    marketValueBasis: marketValueInfo.marketValueBasis,
    listedForSaleCount,
    listedForLoanCount,
    listedForMarketCount: listedForSaleCount + listedForLoanCount,
    onLoanCount: state.players.filter((p) => p.isOnLoan).length,
    hasCustomPositions: editingPlan.slots.some((s) => s.isCustomPosition),
  };
}

/**
 * Regra: D5 (A16-13) — resumo contratual para clubes temporariamente com 1..10 atletas (`gamePlan === null`).
 */
export function computeRosterOnlyKpiSummary(
  players: readonly SquadPlayer[],
  apiSummary?: GetClubSquadApiResponse["summary"] | null,
): SquadKpiSummary {
  const listedForSaleCount = players.filter(
    (p) => p.transferListing === "for_sale",
  ).length;
  const listedForLoanCount = players.filter(
    (p) => p.transferListing === "for_loan",
  ).length;
  const marketValueInfo = resolveMarketValueSummaryFromPlayers(
    players,
    apiSummary,
  );
  const totalSalary =
    apiSummary !== undefined && apiSummary !== null
      ? apiSummary.totalPayrollPerRound
      : players.reduce((s, p) => s + p.effectivePayrollSalary, 0);

  return {
    startingOverall: 0,
    startingEffectiveOverall: 0,
    attackRating: 0,
    midfieldRating: 0,
    defenseRating: 0,
    tacticalFitPercent: 0,
    outOfPositionCount: 0,
    filledStartersCount: 0,
    totalPlayersCount: players.length,
    benchCount: players.length,
    averageSquadOverall:
      calculateAverageOverall(players.map((p) => p.overall)) ?? 0,
    averageAge: calculateAverageOverall(players.map((p) => p.age)) ?? 0,
    totalSalary,
    totalMarketValue: marketValueInfo.totalMarketValue,
    marketValueBasis: marketValueInfo.marketValueBasis,
    listedForSaleCount,
    listedForLoanCount,
    listedForMarketCount: listedForSaleCount + listedForLoanCount,
    onLoanCount: players.filter((p) => p.isOnLoan).length,
    hasCustomPositions: false,
  };
}

export function computeSectorDepth(
  players: readonly SquadPlayer[],
): SectorDepthEntry[] {
  const sectors: ReadonlyArray<{
    category: PositionCategory;
    label: string;
    recommendedMin: number;
  }> = [
    { category: "GK", label: "Goleiros", recommendedMin: 2 },
    { category: "DEF", label: "Defensores", recommendedMin: 5 },
    { category: "MID", label: "Meio-Campistas", recommendedMin: 5 },
    { category: "FWD", label: "Atacantes", recommendedMin: 3 },
  ];

  return sectors.map((sector) => {
    const group = players.filter((p) => p.positionCategory === sector.category);
    const avg =
      calculateAverageOverall(group.map((p) => p.overall)) ?? 0;
    const status: SectorDepthEntry["status"] =
      group.length < sector.recommendedMin
        ? "shortage"
        : group.length >= sector.recommendedMin + 2
          ? "deep"
          : "balanced";
    return {
      category: sector.category,
      label: sector.label,
      count: group.length,
      recommendedMin: sector.recommendedMin,
      averageOverall: avg,
      status,
    };
  });
}

export function getPlayerSetPieceBadges(
  setPieces: SquadSetPieces364BApi,
  playerId: string,
): string[] {
  const badges: string[] = [];
  if (setPieces.captain === playerId) badges.push("C");
  if (setPieces.penalty === playerId) badges.push("PEN");
  if (
    setPieces.shortFreeKick === playerId ||
    setPieces.longFreeKick === playerId
  ) {
    badges.push("FK");
  }
  if (setPieces.leftCorner === playerId || setPieces.rightCorner === playerId) {
    badges.push("CK");
  }
  return badges;
}

export function getSetPieceRoleTopStatHint(
  player: SquadPlayer,
  roleKey: SetPieceRoleKey,
): string {
  const a = player.attributes99;
  switch (roleKey) {
    case "captain":
      return `MEN ${a.mentality} · EQP ${a.teamwork}`;
    case "shortFreeKick":
      return `FAL ${a.freeKickAccuracy} · CRV ${a.curling}`;
    case "longFreeKick":
      return `FAL ${a.freeKickAccuracy} · FCH ${a.shotPower}`;
    case "leftCorner":
    case "rightCorner":
      return `PSL ${a.longPassAccuracy} · CRV ${a.curling}`;
    case "penalty":
      return `PCH ${a.shotAccuracy} · MEN ${a.mentality}`;
  }
}

export function formatSquadCurrency(
  amount: number,
  currencySymbol: string,
): string {
  return formatCompactCurrency(amount, currencySymbol);
}

/**
 * Regra: MKT-LOA-01, MKT-TRF-02, FED-MEM-07, TRN-AGE-01 (A10-04, A16-01, D3) —
 * fonte única para decidir se um atleta possui bloqueio de domínio na vitrine.
 * Visualizadores somente leitura (`canManage === false`) mantêm o status real do jogador
 * ("Inegociável") sem exibir falso selo de "Vitrine bloqueada".
 */
export function resolvePlayerListingLockReason(params: {
  player: Pick<SquadPlayer, "isRetired" | "isOnLoan">;
  canManage: boolean;
  clubIsEconomyFrozen: boolean;
  windowRegime: TransferWindowRegime;
  hasOpenEmergencyWindow: boolean;
  canListForSale: boolean;
  canListForLoan: boolean;
}): string | null {
  if (params.player.isRetired) return "Aposentado";
  if (params.player.isOnLoan) return "Emprestado";
  if (params.clubIsEconomyFrozen) return "Economia congelada";
  if (params.windowRegime === "closed" && !params.hasOpenEmergencyWindow) {
    return "Janela fechada";
  }
  if (params.canManage && !params.canListForSale && !params.canListForLoan) {
    return "Vitrine bloqueada";
  }
  return null;
}

/**
 * Regra: PLT-TIM-01 (A16-14) — formata data/hora da auditoria no `Federation.timezone` (nunca slice UTC cru).
 */
export function formatAuditTimestampInTimezone(
  iso: string,
  timezone: string,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const safeTz = timezone.trim() || "America/Sao_Paulo";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: safeTz,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
}

export function getPlayerAttr99GroupAverage(
  attrs: Pes6Attributes99,
  groupKey: string,
): number {
  const group = PES6_ATTR99_GROUPS.find((g) => g.key === groupKey);
  if (!group || group.attrs.length === 0) return 0;
  const total = group.attrs.reduce((sum, item) => sum + attrs[item.key], 0);
  return Math.round(total / group.attrs.length);
}
