import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import type {
  TrainingDurationMultiplier,
  TrainingProgressBy,
} from "../../../new/market/_components/operations-types";
import { getPositionCategory } from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";

export type TrainingStationId =
  | "finishing"
  | "speed_stamina"
  | "passing_playmaking"
  | "dribbling_wing"
  | "defensive_block"
  | "goalkeeping";

export type TrainingDrillCategory = "stats" | "special_skill";

export type TrainingSessionStatus =
  | "in_progress"
  | "ready_to_claim"
  | "completed"
  | "cancelled";

export type TrainingViewTab = "pitch" | "board";

export type Pes6AttributeKey =
  | "topSpeed"
  | "acceleration"
  | "agility"
  | "balance"
  | "jump"
  | "stamina"
  | "condition"
  | "attack"
  | "shotAccuracy"
  | "shotPower"
  | "shotTechnique"
  | "header"
  | "freeKickAccuracy"
  | "curling"
  | "shortPassAccuracy"
  | "shortPassSpeed"
  | "longPassAccuracy"
  | "longPassSpeed"
  | "teamwork"
  | "dribbleAccuracy"
  | "dribbleSpeed"
  | "technique"
  | "weakFootFrequency"
  | "weakFootAccuracy"
  | "defense"
  | "response"
  | "aggressiveness"
  | "mentality"
  | "goalkeepingSkills";

export type Pes6AttributeGroupKey =
  | "pace"
  | "shooting"
  | "passing"
  | "technique"
  | "defense"
  | "goalkeeping";

export type Pes6Attributes = Record<Pes6AttributeKey, number>;

export type Pes6SpecialSkillId =
  | "drible"
  | "drible_tatico"
  | "posicionamento"
  | "reacao"
  | "criador_jogadas"
  | "passador"
  | "artilheiro"
  | "matador_1x1"
  | "pivo"
  | "posicionamento_linha"
  | "chute_media_distancia"
  | "lado_campo"
  | "centro"
  | "penaltis"
  | "passe_de_primeira"
  | "chute_de_tres_dedos"
  | "marcacao"
  | "carrinho"
  | "cobertura"
  | "linha_de_impedimento"
  | "goleiro_pegador_penalti"
  | "goleiro_1x1"
  | "arremesso_longo";

export interface Pes6AttributeDescriptor {
  key: Pes6AttributeKey;
  label: string;
  shortLabel: string;
  group: Pes6AttributeGroupKey;
}

export interface Pes6SpecialSkillDescriptor {
  id: Pes6SpecialSkillId;
  label: string;
  description: string;
  stationId: TrainingStationId;
  baseCycles: number;
  idealCategories: readonly PositionCategory[];
}

export interface TrainingStatDelta {
  key: Pes6AttributeKey;
  delta: number;
}

export interface TrainingDrillDefinition {
  id: string;
  stationId: TrainingStationId;
  category: TrainingDrillCategory;
  name: string;
  shortLabel: string;
  fieldDescription: string;
  baseCycles: number;
  statDeltas: readonly TrainingStatDelta[];
  unlocksSkillId: Pes6SpecialSkillId | null;
  idealCategories: readonly PositionCategory[];
}

export interface TrainingStationDefinition {
  id: TrainingStationId;
  name: string;
  shortName: string;
  zoneLabel: string;
  fieldPropLabel: string;
  description: string;
  accent: "primary" | "secondary" | "quaternary" | "tertiary";
  idealCategories: readonly PositionCategory[];
}

export interface FederationTrainingPolicy {
  trainingEnabled: boolean;
  progressBy: TrainingProgressBy;
  allowStats: boolean;
  allowSpecialSkills: boolean;
  durationMultiplier: TrainingDurationMultiplier;
  clubSlotLimit: number | null;
  maxAttributeCap: number;
  disabledReason?: string;
}

export interface TrainingRosterPlayer {
  id: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: PositionCategory;
  overall: number;
  baseOverall: number;
  age: number;
  staminaLoad: number;
  attributes: Pes6Attributes;
  specialSkills: Pes6SpecialSkillId[];
  completedDrillsCount: number;
}

export interface TrainingSession {
  id: string;
  federationId: string;
  clubId: string;
  playerId: string;
  playerName: string;
  playerPosition: string;
  stationId: TrainingStationId;
  drillId: string;
  drillName: string;
  drillShortLabel: string;
  category: TrainingDrillCategory;
  statDeltas: readonly TrainingStatDelta[];
  unlocksSkillId: Pes6SpecialSkillId | null;
  cyclesRequired: number;
  cyclesCompleted: number;
  status: TrainingSessionStatus;
  accelerated: boolean;
  startedAtIso: string;
  completedAtIso: string | null;
  startedCycleNumber: number;
}

export interface TrainingCompletionRecord {
  id: string;
  sessionId: string;
  playerId: string;
  playerName: string;
  playerPosition: string;
  stationId: TrainingStationId;
  drillName: string;
  category: TrainingDrillCategory;
  appliedDeltas: Array<{
    key: Pes6AttributeKey;
    label: string;
    before: number;
    after: number;
  }>;
  unlockedSkillId: Pes6SpecialSkillId | null;
  unlockedSkillLabel: string | null;
  overallBefore: number;
  overallAfter: number;
  completedAtIso: string;
  cycleNumber: number;
  accelerated: boolean;
}

export interface TrainingAuditEntry {
  id: string;
  action:
    | "session_started"
    | "session_accelerated"
    | "session_cancelled"
    | "cycle_advanced"
    | "evolution_applied"
    | "auto_assigned";
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface ClubTrainingState {
  federationId: string;
  clubId: string;
  trainingGroundName: string;
  currentCycleNumber: number;
  players: TrainingRosterPlayer[];
  sessions: TrainingSession[];
  completedHistory: TrainingCompletionRecord[];
  auditLog: TrainingAuditEntry[];
  version: number;
}

export interface TrainingKpiSummary {
  activeSessionsCount: number;
  readyToClaimCount: number;
  maxSlots: number;
  slotLimitIsCustom: boolean;
  utilizationPercent: number;
  squadIntensityPercent: number;
  intensityLabel: "Leve" | "Ideal" | "Intenso";
  completedSeasonCount: number;
  unlockedStarsSeasonCount: number;
  totalStatPointsGained: number;
  availablePlayersCount: number;
}

export interface TrainingActor {
  clubId: string | null;
  displayName: string;
  role: UserFederationRole;
}

export type TrainingDomainErrorCode =
  | "TRAINING_DISABLED"
  | "FORBIDDEN_CLUB"
  | "SLOT_LIMIT_REACHED"
  | "STATION_OCCUPIED"
  | "PLAYER_ALREADY_TRAINING"
  | "PLAYER_NOT_FOUND"
  | "DRILL_NOT_FOUND"
  | "CATEGORY_NOT_ALLOWED"
  | "STATS_AT_CAP"
  | "SKILL_ALREADY_UNLOCKED"
  | "SESSION_NOT_FOUND"
  | "INVALID_SESSION_STATUS"
  | "CANNOT_ACCELERATE"
  | "NO_AUTO_ASSIGN_CANDIDATE";

export type TrainingActionResult =
  | {
      ok: true;
      state: ClubTrainingState;
      message: string;
      highlightedSessionId?: string;
    }
  | {
      ok: false;
      code: TrainingDomainErrorCode;
      message: string;
    };

export const MAX_PITCH_STATIONS = 6;
export const PES6_ATTRIBUTE_CAP = 99;
export const PES6_ATTRIBUTE_MIN = 40;

export const TRAINING_VIEW_DESCRIPTORS: ReadonlyArray<{
  key: TrainingViewTab;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: "pitch",
    label: "Campo do CT",
    shortLabel: "Campo do CT",
    description: "Estações reais no gramado e alocação interativa do elenco",
  },
  {
    key: "board",
    label: "Prancheta & Evoluções",
    shortLabel: "Prancheta",
    description: "Sessões em andamento, evoluções homologadas e log auditável",
  },
];

export const PES6_ATTRIBUTE_GROUPS: ReadonlyArray<{
  key: Pes6AttributeGroupKey;
  label: string;
}> = [
  { key: "pace", label: "Ritmo & Físico" },
  { key: "shooting", label: "Ataque & Finalização" },
  { key: "passing", label: "Passe & Criação" },
  { key: "technique", label: "Técnica & Controle" },
  { key: "defense", label: "Defesa & Mentalidade" },
  { key: "goalkeeping", label: "Goleiro" },
];

export const PES6_ATTRIBUTES_CATALOG: readonly Pes6AttributeDescriptor[] = [
  { key: "topSpeed", label: "Vel. máxima", shortLabel: "VEL", group: "pace" },
  { key: "acceleration", label: "Aceleração", shortLabel: "ACE", group: "pace" },
  { key: "agility", label: "Agilidade", shortLabel: "AGI", group: "pace" },
  { key: "balance", label: "Equilíbrio", shortLabel: "EQU", group: "pace" },
  { key: "jump", label: "Salto", shortLabel: "SAL", group: "pace" },
  { key: "stamina", label: "Resistência", shortLabel: "RES", group: "pace" },
  { key: "condition", label: "Estabilidade", shortLabel: "EST", group: "pace" },

  { key: "attack", label: "Ataque", shortLabel: "ATA", group: "shooting" },
  { key: "shotAccuracy", label: "Precisão de chute", shortLabel: "PCH", group: "shooting" },
  { key: "shotPower", label: "Potência de chute", shortLabel: "POT", group: "shooting" },
  { key: "shotTechnique", label: "Téc. de chute", shortLabel: "TCH", group: "shooting" },
  { key: "header", label: "Cabeçada", shortLabel: "CAB", group: "shooting" },
  { key: "freeKickAccuracy", label: "Prec. tiro livre", shortLabel: "FAL", group: "shooting" },
  { key: "curling", label: "Efeito / Curva", shortLabel: "CUR", group: "shooting" },

  { key: "shortPassAccuracy", label: "Prec. passe curto", shortLabel: "PPC", group: "passing" },
  { key: "shortPassSpeed", label: "Vel. passe curto", shortLabel: "VPC", group: "passing" },
  { key: "longPassAccuracy", label: "Prec. passe longo", shortLabel: "PPL", group: "passing" },
  { key: "longPassSpeed", label: "Vel. passe longo", shortLabel: "VPL", group: "passing" },
  { key: "teamwork", label: "Trabalho em equipe", shortLabel: "EQP", group: "passing" },

  { key: "dribbleAccuracy", label: "Prec. drible", shortLabel: "PDR", group: "technique" },
  { key: "dribbleSpeed", label: "Vel. drible", shortLabel: "VDR", group: "technique" },
  { key: "technique", label: "Técnica", shortLabel: "TEC", group: "technique" },
  { key: "weakFootFrequency", label: "Freq. pé fraco", shortLabel: "FPF", group: "technique" },
  { key: "weakFootAccuracy", label: "Prec. pé fraco", shortLabel: "PPF", group: "technique" },

  { key: "defense", label: "Defesa", shortLabel: "DEF", group: "defense" },
  { key: "response", label: "Resposta / Reflexo", shortLabel: "RSP", group: "defense" },
  { key: "aggressiveness", label: "Agressividade", shortLabel: "AGR", group: "defense" },
  { key: "mentality", label: "Mentalidade", shortLabel: "MEN", group: "defense" },

  { key: "goalkeepingSkills", label: "Qualidades de goleiro", shortLabel: "GOL", group: "goalkeeping" },
];

export const PES6_ATTRIBUTE_MAP: Readonly<
  Record<Pes6AttributeKey, Pes6AttributeDescriptor>
> = Object.fromEntries(
  PES6_ATTRIBUTES_CATALOG.map((item) => [item.key, item]),
) as Record<Pes6AttributeKey, Pes6AttributeDescriptor>;

export const PES6_SPECIAL_SKILLS_CATALOG: readonly Pes6SpecialSkillDescriptor[] =
  [
    // 1–6: Área de Finalização (6 estrelas)
    {
      id: "artilheiro",
      label: "Artilheiro",
      description:
        "Finalizações de primeira e faro de gol letal dentro da grande área.",
      stationId: "finishing",
      baseCycles: 5,
      idealCategories: ["FWD", "MID"],
    },
    {
      id: "matador_1x1",
      label: "Matador 1×1",
      description:
        "Frieza máxima no mano a mano para deslocar o goleiro adversário.",
      stationId: "finishing",
      baseCycles: 5,
      idealCategories: ["FWD"],
    },
    {
      id: "posicionamento",
      label: "Posicionamento",
      description:
        "Leitura dos espaços livres na área para atacar cruzamentos e rebotes.",
      stationId: "finishing",
      baseCycles: 4,
      idealCategories: ["FWD", "MID"],
    },
    {
      id: "pivo",
      label: "Pivô",
      description:
        "Proteção de bola de costas para a zaga e escora limpa para quem chega.",
      stationId: "finishing",
      baseCycles: 4,
      idealCategories: ["FWD"],
    },
    {
      id: "chute_media_distancia",
      label: "Chute Média Distância",
      description:
        "Disparos colocados e bombas precisas de fora da meia-lua.",
      stationId: "finishing",
      baseCycles: 4,
      idealCategories: ["FWD", "MID"],
    },
    {
      id: "penaltis",
      label: "Pênaltis",
      description:
        "Precisão e compostura máxima em cobranças da marca da cal.",
      stationId: "finishing",
      baseCycles: 3,
      idealCategories: ["FWD", "MID", "DEF"],
    },

    // 7–10: Circuito de Drible & 1×1 (4 estrelas)
    {
      id: "drible",
      label: "Drible",
      description:
        "Condução colada ao pé em alta velocidade superando o marcador no 1×1.",
      stationId: "dribbling_wing",
      baseCycles: 4,
      idealCategories: ["FWD", "MID"],
    },
    {
      id: "drible_tatico",
      label: "Drible Tático",
      description:
        "Cortes curtos e controle orientado em espaços reduzidos sob marcação dupla.",
      stationId: "dribbling_wing",
      baseCycles: 5,
      idealCategories: ["MID", "FWD"],
    },
    {
      id: "lado_campo",
      label: "Lado de Campo",
      description:
        "Amplitude constante pelo corredor lateral abrindo a linha defensiva rival.",
      stationId: "dribbling_wing",
      baseCycles: 4,
      idealCategories: ["FWD", "MID", "DEF"],
    },
    {
      id: "chute_de_tres_dedos",
      label: "Chute de Três Dedos",
      description:
        "Finalizações e passes de trivela com efeito para fora usando o pé bom.",
      stationId: "dribbling_wing",
      baseCycles: 4,
      idealCategories: ["FWD", "MID"],
    },

    // 11–14: Rondo & Armação Tática (4 estrelas)
    {
      id: "criador_jogadas",
      label: "Criador de Jogadas",
      description:
        "Ritmo e leitura tática para comandar toda a construção ofensiva do time.",
      stationId: "passing_playmaking",
      baseCycles: 5,
      idealCategories: ["MID"],
    },
    {
      id: "passador",
      label: "Passador",
      description:
        "Enfiadas milimétricas entre linhas e lançamentos em diagonal.",
      stationId: "passing_playmaking",
      baseCycles: 4,
      idealCategories: ["MID", "DEF"],
    },
    {
      id: "centro",
      label: "Centro",
      description:
        "Domínio da faixa central distribuindo jogo e equilibrando as transições.",
      stationId: "passing_playmaking",
      baseCycles: 4,
      idealCategories: ["MID"],
    },
    {
      id: "passe_de_primeira",
      label: "Passe de Primeira",
      description:
        "Tabelas rápidas em um toque no rondo sem perder precisão no passe.",
      stationId: "passing_playmaking",
      baseCycles: 4,
      idealCategories: ["MID", "FWD"],
    },

    // 15–17: Pista de Explosão & Físico (3 estrelas)
    {
      id: "reacao",
      label: "Reação",
      description:
        "Arranque instantâneo em rebotes, segundas bolas e divididas.",
      stationId: "speed_stamina",
      baseCycles: 4,
      idealCategories: ["FWD", "MID", "DEF"],
    },
    {
      id: "posicionamento_linha",
      label: "Posicionamento Linha",
      description:
        "Ruptura explosiva no limite do impedimento aproveitando o espaço nas costas.",
      stationId: "speed_stamina",
      baseCycles: 4,
      idealCategories: ["FWD", "MID"],
    },
    {
      id: "arremesso_longo",
      label: "Arremesso Longo",
      description:
        "Cobranças de lateral com alcance até a grande área como arma de bola parada.",
      stationId: "speed_stamina",
      baseCycles: 3,
      idealCategories: ["DEF", "MID"],
    },

    // 18–21: Bloco Defensivo & Cobertura (4 estrelas)
    {
      id: "marcacao",
      label: "Marcação",
      description:
        "Pressão colada no atacante rival reduzindo giro, recepção e passe.",
      stationId: "defensive_block",
      baseCycles: 4,
      idealCategories: ["DEF", "MID"],
    },
    {
      id: "carrinho",
      label: "Carrinho",
      description:
        "Desarme limpo deslizando no tempo exato da bola sem cometer falta.",
      stationId: "defensive_block",
      baseCycles: 4,
      idealCategories: ["DEF", "MID"],
    },
    {
      id: "cobertura",
      label: "Cobertura",
      description:
        "Dobra defensiva e fechamento de linhas de passe quando um companheiro sai.",
      stationId: "defensive_block",
      baseCycles: 4,
      idealCategories: ["DEF", "MID"],
    },
    {
      id: "linha_de_impedimento",
      label: "Linha de Impedimento",
      description:
        "Coordenação da última linha defensiva para deixar atacantes em impedimento.",
      stationId: "defensive_block",
      baseCycles: 5,
      idealCategories: ["DEF"],
    },

    // 22–23: Estação de Goleiros (2 estrelas)
    {
      id: "goleiro_pegador_penalti",
      label: "Goleiro Pegador de Pênalti",
      description:
        "Leitura corporal e impulsão lateral em cobranças da marca da cal.",
      stationId: "goalkeeping",
      baseCycles: 4,
      idealCategories: ["GK"],
    },
    {
      id: "goleiro_1x1",
      label: "Goleiro 1×1",
      description:
        "Fechamento de ângulo agressivo nas saídas nos pés do atacante.",
      stationId: "goalkeeping",
      baseCycles: 5,
      idealCategories: ["GK"],
    },
  ];

export const PES6_SPECIAL_SKILL_MAP: Readonly<
  Record<Pes6SpecialSkillId, Pes6SpecialSkillDescriptor>
> = Object.fromEntries(
  PES6_SPECIAL_SKILLS_CATALOG.map((item) => [item.id, item]),
) as Record<Pes6SpecialSkillId, Pes6SpecialSkillDescriptor>;

export const TRAINING_STATIONS: readonly TrainingStationDefinition[] = [
  {
    id: "finishing",
    name: "Área de Finalização",
    shortName: "Finalização",
    zoneLabel: "Grande Área • Setor Ofensivo",
    fieldPropLabel: "Alvos de gol + barreira de falta",
    description:
      "Sessões de chute de primeira, cobranças de falta, jogo aéreo e frieza 1×1 na grande área.",
    accent: "primary",
    idealCategories: ["FWD", "MID"],
  },
  {
    id: "speed_stamina",
    name: "Pista de Explosão & Físico",
    shortName: "Velocidade",
    zoneLabel: "Corredor Esquerdo • Alta Intensidade",
    fieldPropLabel: "Escada de agilidade + portões de sprint",
    description:
      "Tiros curtos, arrancada, fôlego para 90 minutos e leitura de segunda bola.",
    accent: "secondary",
    idealCategories: ["FWD", "MID", "DEF"],
  },
  {
    id: "passing_playmaking",
    name: "Rondo & Armação Tática",
    shortName: "Rondo & Passe",
    zoneLabel: "Círculo Central • Construção",
    fieldPropLabel: "Triângulo de rondo + zonas de passe",
    description:
      "Bobinho em 1 toque, viradas de jogo, passes verticais e visão de meio-campo.",
    accent: "quaternary",
    idealCategories: ["MID", "DEF"],
  },
  {
    id: "dribbling_wing",
    name: "Circuito de Drible & 1×1",
    shortName: "Drible & 1×1",
    zoneLabel: "Ponta Direita • Slalom",
    fieldPropLabel: "Cones em zigue-zague + corredor de corte",
    description:
      "Condução colada, fintas curtas sob pressão, controle orientado e uso do pé fraco.",
    accent: "primary",
    idealCategories: ["FWD", "MID"],
  },
  {
    id: "defensive_block",
    name: "Bloco Defensivo & Cobertura",
    shortName: "Bloco Defensivo",
    zoneLabel: "Entrada da Área • Compactação",
    fieldPropLabel: "Linha de cobertura + zonas de desarme",
    description:
      "Tempo de bote, cobertura lateral, linha de impedimento e liderança defensiva.",
    accent: "secondary",
    idealCategories: ["DEF", "MID"],
  },
  {
    id: "goalkeeping",
    name: "Estação de Goleiros",
    shortName: "Goleiros",
    zoneLabel: "Pequena Área • Meta",
    fieldPropLabel: "Arcos de reflexo + cones de queda",
    description:
      "Reflexo à queima-roupa, fechamento de ângulo 1×1, bolas aéreas e reposição longa.",
    accent: "quaternary",
    idealCategories: ["GK"],
  },
];

export const TRAINING_STATION_MAP: Readonly<
  Record<TrainingStationId, TrainingStationDefinition>
> = Object.fromEntries(
  TRAINING_STATIONS.map((station) => [station.id, station]),
) as Record<TrainingStationId, TrainingStationDefinition>;

const STAT_DRILLS: readonly TrainingDrillDefinition[] = [
  // Finishing
  {
    id: "drill-finishing-clinical",
    stationId: "finishing",
    category: "stats",
    name: "Finalização Clínica na Área",
    shortLabel: "Finalização +2",
    fieldDescription:
      "Repetições de conclusão de primeira após cruzamento rasteiro e passe entrelinhas.",
    baseCycles: 3,
    statDeltas: [
      { key: "shotAccuracy", delta: 2 },
      { key: "shotTechnique", delta: 2 },
      { key: "attack", delta: 1 },
    ],
    unlocksSkillId: null,
    idealCategories: ["FWD", "MID"],
  },
  {
    id: "drill-finishing-setpieces",
    stationId: "finishing",
    category: "stats",
    name: "Bola Parada & Potência",
    shortLabel: "Chute & Falta +2",
    fieldDescription:
      "Barreira fixa na meia-lua para calibrar curva, batida seca e força no chute.",
    baseCycles: 3,
    statDeltas: [
      { key: "shotPower", delta: 2 },
      { key: "freeKickAccuracy", delta: 2 },
      { key: "curling", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["MID", "FWD", "DEF"],
  },
  {
    id: "drill-finishing-aerial",
    stationId: "finishing",
    category: "stats",
    name: "Jogo Aéreo & Pivô",
    shortLabel: "Cabeceio +2",
    fieldDescription:
      "Disputa pelo alto na marca do pênalti com impulsão e domínio sob contato.",
    baseCycles: 3,
    statDeltas: [
      { key: "header", delta: 2 },
      { key: "jump", delta: 2 },
      { key: "balance", delta: 1 },
    ],
    unlocksSkillId: null,
    idealCategories: ["FWD", "DEF"],
  },
  // Speed & Stamina
  {
    id: "drill-speed-burst",
    stationId: "speed_stamina",
    category: "stats",
    name: "Tiros de Explosão & Arranque",
    shortLabel: "Velocidade +2",
    fieldDescription:
      "Sprints de 20m com portões cronometrados e mudança brusca de direção.",
    baseCycles: 3,
    statDeltas: [
      { key: "topSpeed", delta: 2 },
      { key: "acceleration", delta: 2 },
      { key: "agility", delta: 1 },
    ],
    unlocksSkillId: null,
    idealCategories: ["FWD", "MID", "DEF"],
  },
  {
    id: "drill-speed-engine",
    stationId: "speed_stamina",
    category: "stats",
    name: "Resistência & Fôlego 90 min",
    shortLabel: "Físico +2",
    fieldDescription:
      "Circuito intervalado de alta intensidade mantendo estabilidade física até os acréscimos.",
    baseCycles: 2,
    statDeltas: [
      { key: "stamina", delta: 3 },
      { key: "balance", delta: 1 },
      { key: "condition", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["MID", "DEF", "FWD"],
  },
  // Passing & Playmaking
  {
    id: "drill-passing-rondo",
    stationId: "passing_playmaking",
    category: "stats",
    name: "Rondo de 1 Toque & Construção",
    shortLabel: "Passe Curto +2",
    fieldDescription:
      "Triangulações em espaço reduzido no círculo central com limite de um toque.",
    baseCycles: 3,
    statDeltas: [
      { key: "shortPassAccuracy", delta: 2 },
      { key: "shortPassSpeed", delta: 2 },
      { key: "teamwork", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["MID", "DEF"],
  },
  {
    id: "drill-passing-switches",
    stationId: "passing_playmaking",
    category: "stats",
    name: "Lançamento & Virada de Jogo",
    shortLabel: "Passe Longo +2",
    fieldDescription:
      "Inversões de corredor e bolas enfiadas em profundidade quebrando a linha rival.",
    baseCycles: 3,
    statDeltas: [
      { key: "longPassAccuracy", delta: 2 },
      { key: "longPassSpeed", delta: 2 },
      { key: "response", delta: 1 },
    ],
    unlocksSkillId: null,
    idealCategories: ["MID", "DEF"],
  },
  // Dribbling & Wing
  {
    id: "drill-dribbling-slalom",
    stationId: "dribbling_wing",
    category: "stats",
    name: "Slalom & Condução Curta",
    shortLabel: "Drible +2",
    fieldDescription:
      "Circuito de cones fechados na ponta direita exigindo controle colado em velocidade.",
    baseCycles: 3,
    statDeltas: [
      { key: "dribbleAccuracy", delta: 2 },
      { key: "dribbleSpeed", delta: 2 },
      { key: "technique", delta: 1 },
    ],
    unlocksSkillId: null,
    idealCategories: ["FWD", "MID"],
  },
  {
    id: "drill-dribbling-weakfoot",
    stationId: "dribbling_wing",
    category: "stats",
    name: "Finta, Giro & Pé Fraco",
    shortLabel: "Técnica +2",
    fieldDescription:
      "Cortes para dentro e finalizações/passes alternando obrigatoriamente a perna não dominante.",
    baseCycles: 2,
    statDeltas: [
      { key: "agility", delta: 2 },
      { key: "weakFootAccuracy", delta: 2 },
      { key: "weakFootFrequency", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["FWD", "MID"],
  },
  // Defensive Block
  {
    id: "drill-defense-marking",
    stationId: "defensive_block",
    category: "stats",
    name: "Marcação & Tempo de Desarme",
    shortLabel: "Defesa +2",
    fieldDescription:
      "Simulação de pressão na entrada da área, antecipação de passe e bote limpo.",
    baseCycles: 3,
    statDeltas: [
      { key: "defense", delta: 2 },
      { key: "response", delta: 2 },
      { key: "aggressiveness", delta: 1 },
    ],
    unlocksSkillId: null,
    idealCategories: ["DEF", "MID"],
  },
  {
    id: "drill-defense-composure",
    stationId: "defensive_block",
    category: "stats",
    name: "Linha Defensiva & Mentalidade",
    shortLabel: "Cobertura +2",
    fieldDescription:
      "Compactação em bloco baixo, comunicação de linha de impedimento e força no ombro a ombro.",
    baseCycles: 2,
    statDeltas: [
      { key: "mentality", delta: 2 },
      { key: "teamwork", delta: 2 },
      { key: "balance", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["DEF", "MID"],
  },
  // Goalkeeping
  {
    id: "drill-gk-reflexes",
    stationId: "goalkeeping",
    category: "stats",
    name: "Reflexo & Saída do Gol",
    shortLabel: "Goleiro +2",
    fieldDescription:
      "Disparos curtos desviados na pequena área para calibrar reação e queda rápida.",
    baseCycles: 3,
    statDeltas: [
      { key: "goalkeepingSkills", delta: 2 },
      { key: "response", delta: 2 },
      { key: "agility", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["GK"],
  },
  {
    id: "drill-gk-command",
    stationId: "goalkeeping",
    category: "stats",
    name: "Bola Aérea & Reposição Longa",
    shortLabel: "Saída Aérea +2",
    fieldDescription:
      "Saídas em escanteios sob pressão e ligação direta precisa para o contra-ataque.",
    baseCycles: 2,
    statDeltas: [
      { key: "jump", delta: 2 },
      { key: "longPassAccuracy", delta: 2 },
      { key: "mentality", delta: 2 },
    ],
    unlocksSkillId: null,
    idealCategories: ["GK"],
  },
];

const SPECIAL_SKILL_DRILLS: readonly TrainingDrillDefinition[] =
  PES6_SPECIAL_SKILLS_CATALOG.map((skill) => ({
    id: `skill-${skill.id}`,
    stationId: skill.stationId,
    category: "special_skill",
    name: `Estrela: ${skill.label}`,
    shortLabel: `★ ${skill.label}`,
    fieldDescription: skill.description,
    baseCycles: skill.baseCycles,
    statDeltas: [],
    unlocksSkillId: skill.id,
    idealCategories: skill.idealCategories,
  }));

export const TRAINING_DRILLS_CATALOG: readonly TrainingDrillDefinition[] = [
  ...STAT_DRILLS,
  ...SPECIAL_SKILL_DRILLS,
];

export const TRAINING_DRILL_MAP: Readonly<
  Record<string, TrainingDrillDefinition>
> = Object.fromEntries(
  TRAINING_DRILLS_CATALOG.map((drill) => [drill.id, drill]),
);

const CLUB_TRAINING_GROUNDS: Readonly<Record<string, string>> = {
  juv: "CT Vinovo • Campo 01",
  ars: "London Colney • Campo 01",
  rma: "Valdebebas • Campo Principal",
  bar: "Ciutat Esportiva • Campo Tito",
  mil: "Milanello • Campo Central",
  int: "Appiano Gentile • Pinetina",
  mun: "Carrington • Campo A",
  che: "Cobham • Campo Tático",
  liv: "Melwood • Campo 01",
  bay: "Säbener Straße • Campo 01",
  pal: "Academia de Futebol • Campo 01",
  atm: "Cerro del Espino • Campo 01",
  mci: "Carrington East • Campo 01",
  tot: "Chigwell Lodge • Campo 01",
  bvb: "Brackel • Campo Principal",
  psg: "Camp des Loges • Campo 01",
};

interface SeedPlayerTemplate {
  shirtNumber: number;
  name: string;
  position: string;
  overall: number;
  age: number;
  starterSkills?: readonly Pes6SpecialSkillId[];
}

const CLUB_EXTENDED_PES6_ROSTERS: Readonly<
  Record<string, readonly SeedPlayerTemplate[]>
> = {
  juv: [
    { shirtNumber: 1, name: "Buffon", position: "GK", overall: 96, age: 28, starterSkills: ["goleiro_1x1", "goleiro_pegador_penalti"] },
    { shirtNumber: 12, name: "Mirante", position: "GK", overall: 77, age: 23, starterSkills: [] },
    { shirtNumber: 28, name: "Cannavaro", position: "CB", overall: 93, age: 32, starterSkills: ["marcacao", "cobertura", "linha_de_impedimento"] },
    { shirtNumber: 21, name: "Thuram", position: "CB", overall: 90, age: 34, starterSkills: ["marcacao", "carrinho"] },
    { shirtNumber: 19, name: "Zambrotta", position: "RB", overall: 89, age: 29, starterSkills: ["lado_campo", "reacao"] },
    { shirtNumber: 3, name: "Chiellini", position: "LB", overall: 81, age: 21, starterSkills: ["marcacao"] },
    { shirtNumber: 8, name: "Emerson", position: "DMF", overall: 88, age: 30, starterSkills: ["marcacao", "centro", "passador"] },
    { shirtNumber: 16, name: "Camoranesi", position: "RMF", overall: 87, age: 29, starterSkills: ["drible", "lado_campo", "passador"] },
    { shirtNumber: 11, name: "Nedvěd", position: "AMF", overall: 92, age: 33, starterSkills: ["chute_media_distancia", "criador_jogadas", "centro"] },
    { shirtNumber: 10, name: "Del Piero", position: "SS", overall: 91, age: 31, starterSkills: ["penaltis", "drible_tatico", "artilheiro"] },
    { shirtNumber: 17, name: "Trezeguet", position: "CF", overall: 91, age: 28, starterSkills: ["artilheiro", "matador_1x1", "posicionamento"] },
    { shirtNumber: 9, name: "Ibrahimović", position: "CF", overall: 90, age: 24, starterSkills: ["drible", "pivo", "chute_de_tres_dedos"] },
  ],
  ars: [
    { shirtNumber: 1, name: "Lehmann", position: "GK", overall: 87, age: 36, starterSkills: ["goleiro_1x1"] },
    { shirtNumber: 24, name: "Almunia", position: "GK", overall: 78, age: 29, starterSkills: [] },
    { shirtNumber: 28, name: "Kolo Touré", position: "CB", overall: 86, age: 25, starterSkills: ["marcacao", "reacao", "cobertura"] },
    { shirtNumber: 10, name: "Gallas", position: "CB", overall: 88, age: 29, starterSkills: ["marcacao", "linha_de_impedimento"] },
    { shirtNumber: 27, name: "Eboué", position: "RB", overall: 81, age: 23, starterSkills: ["lado_campo"] },
    { shirtNumber: 19, name: "Gilberto Silva", position: "DMF", overall: 86, age: 29, starterSkills: ["marcacao", "cobertura", "centro"] },
    { shirtNumber: 4, name: "Fàbregas", position: "CMF", overall: 87, age: 19, starterSkills: ["criador_jogadas", "passador", "passe_de_primeira"] },
    { shirtNumber: 7, name: "Rosický", position: "AMF", overall: 87, age: 25, starterSkills: ["drible", "passe_de_primeira", "chute_de_tres_dedos"] },
    { shirtNumber: 13, name: "Hleb", position: "RMF", overall: 84, age: 25, starterSkills: ["drible", "drible_tatico"] },
    { shirtNumber: 11, name: "Van Persie", position: "SS", overall: 87, age: 23, starterSkills: ["chute_media_distancia", "posicionamento"] },
    { shirtNumber: 14, name: "Henry", position: "CF", overall: 97, age: 29, starterSkills: ["artilheiro", "matador_1x1", "drible", "posicionamento_linha"] },
    { shirtNumber: 32, name: "Walcott", position: "RWF", overall: 79, age: 17, starterSkills: ["lado_campo"] },
  ],
  rma: [
    { shirtNumber: 1, name: "Casillas", position: "GK", overall: 92, age: 25, starterSkills: ["goleiro_1x1", "goleiro_pegador_penalti"] },
    { shirtNumber: 3, name: "Roberto Carlos", position: "LB", overall: 90, age: 33, starterSkills: ["chute_media_distancia", "lado_campo", "arremesso_longo"] },
    { shirtNumber: 4, name: "Sergio Ramos", position: "RB", overall: 86, age: 20, starterSkills: ["marcacao", "reacao"] },
    { shirtNumber: 5, name: "Cannavaro", position: "CB", overall: 91, age: 32, starterSkills: ["marcacao", "linha_de_impedimento"] },
    { shirtNumber: 23, name: "Beckham", position: "RMF", overall: 89, age: 31, starterSkills: ["passador", "lado_campo"] },
    { shirtNumber: 14, name: "Guti", position: "CMF", overall: 85, age: 29, starterSkills: ["passador", "passe_de_primeira"] },
    { shirtNumber: 5, name: "Zidane", position: "AMF", overall: 95, age: 34, starterSkills: ["criador_jogadas", "drible_tatico", "passador", "centro"] },
    { shirtNumber: 10, name: "Robinho", position: "LWF", overall: 86, age: 22, starterSkills: ["drible", "drible_tatico"] },
    { shirtNumber: 7, name: "Raúl", position: "SS", overall: 90, age: 29, starterSkills: ["artilheiro", "posicionamento"] },
    { shirtNumber: 9, name: "Ronaldo", position: "CF", overall: 95, age: 30, starterSkills: ["artilheiro", "matador_1x1", "drible"] },
  ],
  bar: [
    { shirtNumber: 1, name: "Valdés", position: "GK", overall: 86, age: 24, starterSkills: ["goleiro_1x1"] },
    { shirtNumber: 5, name: "Puyol", position: "CB", overall: 91, age: 28, starterSkills: ["cobertura", "marcacao", "linha_de_impedimento"] },
    { shirtNumber: 4, name: "Márquez", position: "CB", overall: 87, age: 27, starterSkills: ["passador", "marcacao"] },
    { shirtNumber: 6, name: "Xavi", position: "CMF", overall: 90, age: 26, starterSkills: ["criador_jogadas", "passador", "passe_de_primeira", "centro"] },
    { shirtNumber: 24, name: "Iniesta", position: "CMF", overall: 85, age: 22, starterSkills: ["drible_tatico", "passe_de_primeira"] },
    { shirtNumber: 20, name: "Deco", position: "AMF", overall: 90, age: 29, starterSkills: ["criador_jogadas", "chute_media_distancia"] },
    { shirtNumber: 19, name: "Messi", position: "RWF", overall: 88, age: 19, starterSkills: ["drible", "drible_tatico", "lado_campo"] },
    { shirtNumber: 10, name: "Ronaldinho", position: "SS", overall: 98, age: 26, starterSkills: ["drible", "drible_tatico", "criador_jogadas", "penaltis", "chute_de_tres_dedos"] },
    { shirtNumber: 9, name: "Eto'o", position: "CF", overall: 93, age: 25, starterSkills: ["artilheiro", "matador_1x1", "posicionamento_linha"] },
  ],
  mil: [
    { shirtNumber: 1, name: "Dida", position: "GK", overall: 89, age: 32, starterSkills: ["goleiro_pegador_penalti", "goleiro_1x1"] },
    { shirtNumber: 13, name: "Nesta", position: "CB", overall: 94, age: 30, starterSkills: ["linha_de_impedimento", "marcacao", "carrinho", "cobertura"] },
    { shirtNumber: 3, name: "Maldini", position: "CB", overall: 91, age: 38, starterSkills: ["linha_de_impedimento", "marcacao", "cobertura"] },
    { shirtNumber: 2, name: "Cafu", position: "RB", overall: 87, age: 36, starterSkills: ["lado_campo", "reacao"] },
    { shirtNumber: 21, name: "Pirlo", position: "DMF", overall: 90, age: 27, starterSkills: ["criador_jogadas", "passador", "centro", "penaltis"] },
    { shirtNumber: 8, name: "Gattuso", position: "DMF", overall: 88, age: 28, starterSkills: ["marcacao", "carrinho", "cobertura"] },
    { shirtNumber: 10, name: "Seedorf", position: "CMF", overall: 89, age: 30, starterSkills: ["chute_media_distancia", "passador"] },
    { shirtNumber: 22, name: "Kaká", position: "AMF", overall: 93, age: 24, starterSkills: ["drible", "criador_jogadas", "posicionamento"] },
    { shirtNumber: 7, name: "Shevchenko", position: "CF", overall: 94, age: 29, starterSkills: ["artilheiro", "matador_1x1", "posicionamento_linha"] },
    { shirtNumber: 9, name: "Inzaghi", position: "CF", overall: 87, age: 33, starterSkills: ["artilheiro", "posicionamento", "posicionamento_linha", "reacao"] },
  ],
  int: [
    { shirtNumber: 12, name: "Júlio César", position: "GK", overall: 88, age: 27, starterSkills: ["goleiro_1x1"] },
    { shirtNumber: 4, name: "Zanetti", position: "RB", overall: 90, age: 33, starterSkills: ["drible", "marcacao", "reacao", "lado_campo"] },
    { shirtNumber: 25, name: "Samuel", position: "CB", overall: 89, age: 28, starterSkills: ["marcacao", "cobertura"] },
    { shirtNumber: 2, name: "Córdoba", position: "CB", overall: 87, age: 30, starterSkills: ["reacao", "marcacao"] },
    { shirtNumber: 19, name: "Cambiasso", position: "DMF", overall: 88, age: 26, starterSkills: ["passador", "marcacao", "centro"] },
    { shirtNumber: 14, name: "Vieira", position: "DMF", overall: 90, age: 30, starterSkills: ["marcacao", "centro"] },
    { shirtNumber: 5, name: "Stanković", position: "CMF", overall: 87, age: 28, starterSkills: ["chute_media_distancia", "passador"] },
    { shirtNumber: 7, name: "Figo", position: "RWF", overall: 89, age: 33, starterSkills: ["drible", "passador", "criador_jogadas", "lado_campo"] },
    { shirtNumber: 8, name: "Ibrahimović", position: "CF", overall: 92, age: 25, starterSkills: ["drible", "pivo", "matador_1x1"] },
    { shirtNumber: 10, name: "Adriano", position: "CF", overall: 96, age: 24, starterSkills: ["artilheiro", "chute_media_distancia", "pivo"] },
  ],
  mun: [
    { shirtNumber: 1, name: "Van der Sar", position: "GK", overall: 90, age: 35, starterSkills: ["goleiro_1x1", "goleiro_pegador_penalti"] },
    { shirtNumber: 5, name: "Ferdinand", position: "CB", overall: 89, age: 27, starterSkills: ["linha_de_impedimento", "marcacao", "cobertura"] },
    { shirtNumber: 15, name: "Vidić", position: "CB", overall: 87, age: 24, starterSkills: ["marcacao", "carrinho"] },
    { shirtNumber: 3, name: "Evra", position: "LB", overall: 84, age: 25, starterSkills: ["lado_campo"] },
    { shirtNumber: 18, name: "Scholes", position: "CMF", overall: 89, age: 31, starterSkills: ["passador", "chute_media_distancia", "criador_jogadas", "centro"] },
    { shirtNumber: 16, name: "Carrick", position: "DMF", overall: 84, age: 25, starterSkills: ["passador", "centro"] },
    { shirtNumber: 11, name: "Giggs", position: "LMF", overall: 89, age: 32, starterSkills: ["drible", "lado_campo"] },
    { shirtNumber: 7, name: "Cristiano Ronaldo", position: "RWF", overall: 90, age: 21, starterSkills: ["drible", "drible_tatico", "lado_campo"] },
    { shirtNumber: 9, name: "Saha", position: "CF", overall: 86, age: 28, starterSkills: ["posicionamento_linha"] },
    { shirtNumber: 8, name: "Rooney", position: "CF", overall: 91, age: 20, starterSkills: ["artilheiro", "posicionamento", "chute_media_distancia"] },
  ],
  che: [
    { shirtNumber: 1, name: "Čech", position: "GK", overall: 92, age: 24, starterSkills: ["goleiro_1x1", "goleiro_pegador_penalti"] },
    { shirtNumber: 26, name: "Terry", position: "CB", overall: 92, age: 25, starterSkills: ["linha_de_impedimento", "marcacao", "cobertura"] },
    { shirtNumber: 6, name: "Carvalho", position: "CB", overall: 88, age: 28, starterSkills: ["marcacao", "carrinho"] },
    { shirtNumber: 3, name: "Ashley Cole", position: "LB", overall: 88, age: 25, starterSkills: ["lado_campo", "marcacao"] },
    { shirtNumber: 4, name: "Makélélé", position: "DMF", overall: 88, age: 33, starterSkills: ["marcacao", "cobertura", "carrinho"] },
    { shirtNumber: 5, name: "Essien", position: "CMF", overall: 88, age: 23, starterSkills: ["centro", "chute_media_distancia"] },
    { shirtNumber: 8, name: "Lampard", position: "CMF", overall: 92, age: 28, starterSkills: ["chute_media_distancia", "passador", "penaltis"] },
    { shirtNumber: 10, name: "Joe Cole", position: "AMF", overall: 86, age: 24, starterSkills: ["drible", "drible_tatico"] },
    { shirtNumber: 16, name: "Robben", position: "LWF", overall: 89, age: 22, starterSkills: ["drible", "lado_campo"] },
    { shirtNumber: 11, name: "Drogba", position: "CF", overall: 91, age: 28, starterSkills: ["artilheiro", "pivo", "matador_1x1"] },
  ],
  liv: [
    { shirtNumber: 25, name: "Reina", position: "GK", overall: 86, age: 24, starterSkills: ["goleiro_pegador_penalti"] },
    { shirtNumber: 23, name: "Carragher", position: "CB", overall: 86, age: 28, starterSkills: ["cobertura", "marcacao"] },
    { shirtNumber: 4, name: "Hyypiä", position: "CB", overall: 84, age: 32, starterSkills: ["linha_de_impedimento"] },
    { shirtNumber: 6, name: "Riise", position: "LB", overall: 85, age: 26, starterSkills: ["chute_media_distancia", "arremesso_longo"] },
    { shirtNumber: 14, name: "Xabi Alonso", position: "DMF", overall: 88, age: 24, starterSkills: ["passador", "criador_jogadas", "centro"] },
    { shirtNumber: 8, name: "Gerrard", position: "CMF", overall: 92, age: 26, starterSkills: ["chute_media_distancia", "passador", "penaltis"] },
    { shirtNumber: 10, name: "Luis García", position: "AMF", overall: 85, age: 28, starterSkills: ["drible"] },
    { shirtNumber: 18, name: "Kuyt", position: "SS", overall: 84, age: 26, starterSkills: ["reacao"] },
    { shirtNumber: 15, name: "Crouch", position: "CF", overall: 84, age: 25, starterSkills: ["pivo"] },
  ],
  bay: [
    { shirtNumber: 1, name: "Oliver Kahn", position: "GK", overall: 91, age: 37, starterSkills: ["goleiro_1x1", "goleiro_pegador_penalti"] },
    { shirtNumber: 3, name: "Lúcio", position: "CB", overall: 89, age: 28, starterSkills: ["cobertura", "marcacao"] },
    { shirtNumber: 21, name: "Lahm", position: "LB", overall: 86, age: 22, starterSkills: ["lado_campo", "drible"] },
    { shirtNumber: 17, name: "Van Bommel", position: "DMF", overall: 85, age: 29, starterSkills: ["marcacao", "centro"] },
    { shirtNumber: 31, name: "Schweinsteiger", position: "RMF", overall: 85, age: 22, starterSkills: ["chute_media_distancia", "passador"] },
    { shirtNumber: 13, name: "Ballack", position: "AMF", overall: 90, age: 30, starterSkills: ["chute_media_distancia", "posicionamento", "penaltis"] },
    { shirtNumber: 11, name: "Podolski", position: "SS", overall: 86, age: 21, starterSkills: ["chute_media_distancia", "artilheiro"] },
    { shirtNumber: 10, name: "Makaay", position: "CF", overall: 88, age: 31, starterSkills: ["artilheiro", "matador_1x1"] },
  ],
  pal: [
    { shirtNumber: 12, name: "Marcos", position: "GK", overall: 84, age: 33, starterSkills: ["goleiro_pegador_penalti", "goleiro_1x1"] },
    { shirtNumber: 3, name: "Daniel", position: "CB", overall: 79, age: 25, starterSkills: ["marcacao"] },
    { shirtNumber: 4, name: "Gamarra", position: "CB", overall: 83, age: 35, starterSkills: ["cobertura", "marcacao"] },
    { shirtNumber: 2, name: "Paulo Baier", position: "RB", overall: 80, age: 31, starterSkills: ["penaltis"] },
    { shirtNumber: 5, name: "Marcinho Guerreiro", position: "DMF", overall: 78, age: 26, starterSkills: ["marcacao"] },
    { shirtNumber: 10, name: "Juninho Paulista", position: "AMF", overall: 83, age: 33, starterSkills: ["criador_jogadas", "drible"] },
    { shirtNumber: 7, name: "Edmundo", position: "CF", overall: 85, age: 35, starterSkills: ["artilheiro", "drible"] },
    { shirtNumber: 9, name: "Enílton", position: "CF", overall: 79, age: 28, starterSkills: ["posicionamento_linha"] },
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

function seededOffset(seed: string, min: number, max: number): number {
  if (max <= min) return min;
  return min + (fnv1a32(seed) % (max - min + 1));
}

function clampAttribute(value: number): number {
  return Math.max(PES6_ATTRIBUTE_MIN, Math.min(PES6_ATTRIBUTE_CAP, Math.round(value)));
}

export function isTrainingViewTab(value: string): value is TrainingViewTab {
  return value === "pitch" || value === "board";
}

export function getClubTrainingGroundName(club: OnboardingClub): string {
  return CLUB_TRAINING_GROUNDS[club.id] ?? `CT ${club.name} • Campo Principal`;
}

export function getCycleUnitLabel(
  progressBy: TrainingProgressBy,
  count: number,
): string {
  if (progressBy === "calendar_week") {
    return count === 1 ? "semana" : "semanas";
  }
  return count === 1 ? "rodada" : "rodadas";
}

export function computeEffectiveDrillCycles(params: {
  baseCycles: number;
  multiplier: TrainingDurationMultiplier;
  accelerated?: boolean;
}): number {
  const factor = Number(params.multiplier);
  const scaled = Math.max(1, Math.round(params.baseCycles * (Number.isFinite(factor) ? factor : 1)));
  if (params.accelerated && scaled > 1) {
    return scaled - 1;
  }
  return scaled;
}

export function buildFederationTrainingPolicy(params: {
  federationId: string;
  patchLabel?: string;
  override?: Partial<FederationTrainingPolicy> | null;
}): FederationTrainingPolicy {
  const { federationId, patchLabel = "", override } = params;
  const isVanillaNoStats =
    federationId === "2" ||
    federationId === "8" ||
    patchLabel.toLowerCase().includes("vanilla");

  const basePolicy: FederationTrainingPolicy = isVanillaNoStats
    ? {
        trainingEnabled: false,
        progressBy: "closed_round",
        allowStats: false,
        allowSpecialSkills: false,
        durationMultiplier: "1",
        clubSlotLimit: 4,
        maxAttributeCap: PES6_ATTRIBUTE_CAP,
        disabledReason:
          "Esta federação opera no regulamento PES 6 Vanilla sem alteração de atributos ou estrelas de habilidade durante a temporada.",
      }
    : federationId === "3"
      ? {
          trainingEnabled: true,
          progressBy: "calendar_week",
          allowStats: true,
          allowSpecialSkills: true,
          durationMultiplier: "0.5",
          clubSlotLimit: 4,
          maxAttributeCap: PES6_ATTRIBUTE_CAP,
        }
      : {
          trainingEnabled: true,
          progressBy: "closed_round",
          allowStats: true,
          allowSpecialSkills: true,
          durationMultiplier: "1",
          clubSlotLimit: 5,
          maxAttributeCap: PES6_ATTRIBUTE_CAP,
        };

  if (!override) {
    return basePolicy;
  }

  return {
    ...basePolicy,
    ...override,
    maxAttributeCap: override.maxAttributeCap ?? basePolicy.maxAttributeCap,
  };
}

export function getEffectiveMaxSlots(policy: FederationTrainingPolicy): number {
  if (policy.clubSlotLimit === null) {
    return MAX_PITCH_STATIONS;
  }
  return Math.max(1, Math.min(MAX_PITCH_STATIONS, policy.clubSlotLimit));
}

function buildPes6AttributesForPlayer(params: {
  seedKey: string;
  overall: number;
  category: PositionCategory;
}): Pes6Attributes {
  const { seedKey, overall, category } = params;
  const jitter = (attr: Pes6AttributeKey) =>
    seededOffset(`${seedKey}:${attr}`, -3, 3);

  const isGk = category === "GK";
  const isDef = category === "DEF";
  const isMid = category === "MID";
  const isFwd = category === "FWD";

  return {
    topSpeed: clampAttribute(overall - (isGk ? 24 : isDef ? 4 : isMid ? 2 : -2) + jitter("topSpeed")),
    acceleration: clampAttribute(overall - (isGk ? 23 : isDef ? 5 : isMid ? 1 : -2) + jitter("acceleration")),
    agility: clampAttribute(overall - (isGk ? 8 : isDef ? 6 : 0) + jitter("agility")),
    balance: clampAttribute(overall - (isGk ? 6 : isDef ? -2 : 2) + jitter("balance")),
    jump: clampAttribute(overall - (isGk ? 2 : isDef ? 1 : 6) + jitter("jump")),
    stamina: clampAttribute(overall - (isGk ? 20 : isMid ? -2 : 2) + jitter("stamina")),
    condition: clampAttribute(overall - 3 + jitter("condition")),

    attack: clampAttribute(overall - (isGk ? 42 : isDef ? 18 : isMid ? 5 : -2) + jitter("attack")),
    shotAccuracy: clampAttribute(overall - (isGk ? 44 : isDef ? 20 : isMid ? 6 : -2) + jitter("shotAccuracy")),
    shotPower: clampAttribute(overall - (isGk ? 14 : isDef ? 8 : isMid ? 2 : -1) + jitter("shotPower")),
    shotTechnique: clampAttribute(overall - (isGk ? 42 : isDef ? 19 : isMid ? 4 : -2) + jitter("shotTechnique")),
    header: clampAttribute(overall - (isGk ? 32 : isDef ? 2 : isMid ? 10 : 4) + jitter("header")),
    freeKickAccuracy: clampAttribute(overall - (isGk ? 38 : isDef ? 18 : isMid ? 6 : 7) + jitter("freeKickAccuracy")),
    curling: clampAttribute(overall - (isGk ? 36 : isDef ? 16 : isMid ? 4 : 5) + jitter("curling")),

    shortPassAccuracy: clampAttribute(overall - (isGk ? 22 : isDef ? 9 : isMid ? -2 : 6) + jitter("shortPassAccuracy")),
    shortPassSpeed: clampAttribute(overall - (isGk ? 22 : isDef ? 8 : isMid ? -1 : 7) + jitter("shortPassSpeed")),
    longPassAccuracy: clampAttribute(overall - (isGk ? 14 : isDef ? 8 : isMid ? -1 : 10) + jitter("longPassAccuracy")),
    longPassSpeed: clampAttribute(overall - (isGk ? 12 : isDef ? 7 : isMid ? 0 : 9) + jitter("longPassSpeed")),
    teamwork: clampAttribute(overall - 2 + jitter("teamwork")),

    dribbleAccuracy: clampAttribute(overall - (isGk ? 38 : isDef ? 14 : isMid ? 1 : -1) + jitter("dribbleAccuracy")),
    dribbleSpeed: clampAttribute(overall - (isGk ? 38 : isDef ? 13 : isMid ? 2 : -1) + jitter("dribbleSpeed")),
    technique: clampAttribute(overall - (isGk ? 34 : isDef ? 12 : isMid ? -1 : -1) + jitter("technique")),
    weakFootFrequency: clampAttribute(overall - 12 + jitter("weakFootFrequency")),
    weakFootAccuracy: clampAttribute(overall - 14 + jitter("weakFootAccuracy")),

    defense: clampAttribute(overall - (isGk ? 30 : isDef ? -3 : isMid ? 10 : 32) + jitter("defense")),
    response: clampAttribute(overall - (isGk ? -2 : isDef ? 1 : isMid ? 2 : 1) + jitter("response")),
    aggressiveness: clampAttribute(overall - (isGk ? 16 : isDef ? 2 : isMid ? 4 : 6) + jitter("aggressiveness")),
    mentality: clampAttribute(overall - 2 + jitter("mentality")),

    goalkeepingSkills: clampAttribute(isGk ? overall + 1 + jitter("goalkeepingSkills") : 44 + (isFwd ? 0 : 4)),
  };
}

export function recalculatePlayerOverall(
  player: Pick<TrainingRosterPlayer, "positionCategory" | "attributes" | "specialSkills" | "baseOverall">,
): number {
  const attrs = player.attributes;
  const keyKeysByCategory: Record<PositionCategory, readonly Pes6AttributeKey[]> = {
    GK: ["goalkeepingSkills", "response", "agility", "jump", "mentality", "balance"],
    DEF: ["defense", "response", "balance", "header", "topSpeed", "shortPassAccuracy", "stamina"],
    MID: ["shortPassAccuracy", "longPassAccuracy", "technique", "dribbleAccuracy", "stamina", "teamwork", "response"],
    FWD: ["attack", "shotAccuracy", "shotTechnique", "shotPower", "dribbleAccuracy", "topSpeed", "acceleration"],
  };

  const keys = keyKeysByCategory[player.positionCategory];
  const avg = keys.reduce((sum, key) => sum + attrs[key], 0) / keys.length;
  const skillBonus = Math.min(3, Math.floor(player.specialSkills.length / 2));
  const computed = Math.round(avg + skillBonus * 0.45);
  return Math.max(player.baseOverall, Math.min(PES6_ATTRIBUTE_CAP, computed));
}

export function getPlayerGroupAverage(
  attributes: Pes6Attributes,
  group: Pes6AttributeGroupKey,
): number {
  const items = PES6_ATTRIBUTES_CATALOG.filter((item) => item.group === group);
  if (items.length === 0) return 0;
  const sum = items.reduce((acc, item) => acc + attributes[item.key], 0);
  return Math.round(sum / items.length);
}

export function getPlayerTopAttributes(
  player: TrainingRosterPlayer,
  limit = 2,
): Array<{ key: Pes6AttributeKey; shortLabel: string; label: string; value: number }> {
  const relevant = PES6_ATTRIBUTES_CATALOG.filter((attr) =>
    player.positionCategory === "GK"
      ? attr.group === "goalkeeping" || attr.key === "response" || attr.key === "jump"
      : attr.group !== "goalkeeping",
  );
  return [...relevant]
    .sort((a, b) => player.attributes[b.key] - player.attributes[a.key])
    .slice(0, limit)
    .map((attr) => ({
      key: attr.key,
      shortLabel: attr.shortLabel,
      label: attr.label,
      value: player.attributes[attr.key],
    }));
}

export function isIdealStationForPlayer(
  stationId: TrainingStationId,
  player: Pick<TrainingRosterPlayer, "positionCategory">,
): boolean {
  const station = TRAINING_STATION_MAP[stationId];
  return station.idealCategories.includes(player.positionCategory);
}

export function getDrillsForStation(
  stationId: TrainingStationId,
  policy: FederationTrainingPolicy,
): TrainingDrillDefinition[] {
  return TRAINING_DRILLS_CATALOG.filter((drill) => {
    if (drill.stationId !== stationId) return false;
    if (drill.category === "stats" && !policy.allowStats) return false;
    if (drill.category === "special_skill" && !policy.allowSpecialSkills) {
      return false;
    }
    return true;
  });
}

export function evaluateDrillEligibilityForPlayer(params: {
  player: TrainingRosterPlayer;
  drill: TrainingDrillDefinition;
  policy: FederationTrainingPolicy;
}): {
  eligible: boolean;
  reason: string | null;
  effectiveDeltas: Array<{
    key: Pes6AttributeKey;
    label: string;
    before: number;
    after: number;
    gain: number;
  }>;
  projectedOverall: number;
} {
  const { player, drill, policy } = params;

  if (!policy.trainingEnabled) {
    return {
      eligible: false,
      reason: "Treinos desativados nesta federação.",
      effectiveDeltas: [],
      projectedOverall: player.overall,
    };
  }

  if (drill.category === "stats" && !policy.allowStats) {
    return {
      eligible: false,
      reason: "Evolução de atributos numéricos desabilitada pela federação.",
      effectiveDeltas: [],
      projectedOverall: player.overall,
    };
  }

  if (drill.category === "special_skill" && !policy.allowSpecialSkills) {
    return {
      eligible: false,
      reason: "Desbloqueio de estrelas especiais desabilitado pela federação.",
      effectiveDeltas: [],
      projectedOverall: player.overall,
    };
  }

  if (drill.category === "special_skill" && drill.unlocksSkillId) {
    if (player.specialSkills.includes(drill.unlocksSkillId)) {
      return {
        eligible: false,
        reason: "Atleta já possui esta estrela especial.",
        effectiveDeltas: [],
        projectedOverall: player.overall,
      };
    }

    const projectedOverall = recalculatePlayerOverall({
      positionCategory: player.positionCategory,
      attributes: player.attributes,
      specialSkills: [...player.specialSkills, drill.unlocksSkillId],
      baseOverall: player.baseOverall,
    });

    return {
      eligible: true,
      reason: null,
      effectiveDeltas: [],
      projectedOverall: Math.max(player.overall, projectedOverall),
    };
  }

  const nextAttributes: Pes6Attributes = { ...player.attributes };
  const effectiveDeltas = drill.statDeltas.map((item) => {
    const before = player.attributes[item.key];
    const after = Math.min(policy.maxAttributeCap, before + item.delta);
    nextAttributes[item.key] = after;
    return {
      key: item.key,
      label: PES6_ATTRIBUTE_MAP[item.key].label,
      before,
      after,
      gain: after - before,
    };
  });

  const totalGain = effectiveDeltas.reduce((acc, item) => acc + item.gain, 0);
  if (totalGain <= 0) {
    return {
      eligible: false,
      reason: `Todos os atributos deste treino já atingiram o teto (${policy.maxAttributeCap}).`,
      effectiveDeltas,
      projectedOverall: player.overall,
    };
  }

  const projectedOverall = Math.max(
    player.overall,
    recalculatePlayerOverall({
      positionCategory: player.positionCategory,
      attributes: nextAttributes,
      specialSkills: player.specialSkills,
      baseOverall: player.baseOverall,
    }),
  );

  return {
    eligible: true,
    reason: null,
    effectiveDeltas,
    projectedOverall,
  };
}

export function buildClubTrainingRoster(
  club: OnboardingClub,
  federationId: string,
): TrainingRosterPlayer[] {
  const templates = CLUB_EXTENDED_PES6_ROSTERS[club.id];
  const rawList: SeedPlayerTemplate[] = templates
    ? [...templates]
    : club.highlightPlayers.length > 0
      ? [
          ...club.highlightPlayers.map((player, index) => ({
            shirtNumber: index === 0 ? 10 : index === 1 ? 9 : 4,
            name: player.name,
            position: player.position,
            overall: player.overall,
            age: 24 + (index % 6),
          })),
          { shirtNumber: 1, name: `Goleiro Titular (${club.abbreviation})`, position: "GK", overall: 83, age: 27 },
          { shirtNumber: 5, name: `Zagueiro Central (${club.abbreviation})`, position: "CB", overall: 82, age: 26 },
          { shirtNumber: 8, name: `Volante Motor (${club.abbreviation})`, position: "DMF", overall: 82, age: 25 },
          { shirtNumber: 7, name: `Ponta Direita (${club.abbreviation})`, position: "RWF", overall: 81, age: 22 },
          { shirtNumber: 11, name: `Meia Armador (${club.abbreviation})`, position: "AMF", overall: 83, age: 24 },
        ]
      : [
          { shirtNumber: 1, name: `Goleiro (${club.abbreviation})`, position: "GK", overall: 82, age: 27 },
          { shirtNumber: 4, name: `Zagueiro (${club.abbreviation})`, position: "CB", overall: 83, age: 26 },
          { shirtNumber: 6, name: `Lateral (${club.abbreviation})`, position: "LB", overall: 81, age: 24 },
          { shirtNumber: 8, name: `Armador (${club.abbreviation})`, position: "CMF", overall: 84, age: 25 },
          { shirtNumber: 7, name: `Ponta (${club.abbreviation})`, position: "RWF", overall: 83, age: 22 },
          { shirtNumber: 9, name: `Camisa 9 (${club.abbreviation})`, position: "CF", overall: 85, age: 26 },
        ];

  return rawList.map((template, index) => {
    const id = `${club.id}-tr-p-${index + 1}`;
    const positionCategory = getPositionCategory(template.position);
    const seedKey = `${federationId}:${club.id}:${id}`;
    const attributes = buildPes6AttributesForPlayer({
      seedKey,
      overall: template.overall,
      category: positionCategory,
    });

    const fallbackSkills: Pes6SpecialSkillId[] =
      template.starterSkills !== undefined
        ? [...template.starterSkills]
        : positionCategory === "GK"
          ? ["goleiro_1x1"]
          : positionCategory === "DEF"
            ? ["marcacao"]
            : positionCategory === "MID"
              ? ["passador"]
              : ["artilheiro"];

    return {
      id,
      shirtNumber: template.shirtNumber,
      name: template.name,
      position: template.position,
      positionCategory,
      overall: template.overall,
      baseOverall: template.overall,
      age: template.age,
      staminaLoad: seededOffset(`${seedKey}:load`, 18, 42),
      attributes,
      specialSkills: fallbackSkills,
      completedDrillsCount: 0,
    };
  });
}

export function buildInitialClubTrainingState(params: {
  federationId: string;
  club: OnboardingClub;
  policy: FederationTrainingPolicy;
}): ClubTrainingState {
  const { federationId, club, policy } = params;
  const players = buildClubTrainingRoster(club, federationId);
  const currentCycleNumber = 11;
  const trainingGroundName = getClubTrainingGroundName(club);

  if (!policy.trainingEnabled) {
    return {
      federationId,
      clubId: club.id,
      trainingGroundName,
      currentCycleNumber,
      players,
      sessions: [],
      completedHistory: [],
      auditLog: [
        {
          id: `tr-audit-init-${federationId}-${club.id}`,
          action: "cycle_advanced",
          actorName: "Comissão da Federação",
          summary: "Centro de Treinos em modo consulta: evolução desativada pelo regulamento Vanilla.",
          timestampIso: "2026-12-01T10:00:00.000Z",
        },
      ],
      version: 1,
    };
  }

  const maxSlots = getEffectiveMaxSlots(policy);
  const sessions: TrainingSession[] = [];
  const usedPlayerIds = new Set<string>();

  const pickPlayer = (categories: readonly PositionCategory[]) =>
    players.find(
      (player) =>
        !usedPlayerIds.has(player.id) &&
        categories.includes(player.positionCategory),
    ) ?? players.find((player) => !usedPlayerIds.has(player.id));

  // Sessão 1: Pronta para homologar na Área de Finalização (experiência imediata!)
  const striker = pickPlayer(["FWD", "MID"]);
  const finishingDrill =
    (policy.allowStats ? TRAINING_DRILL_MAP["drill-finishing-clinical"] : null) ??
    (policy.allowSpecialSkills
      ? TRAINING_DRILL_MAP["skill-chute_media_distancia"]
      : null);

  if (striker && finishingDrill && sessions.length < maxSlots) {
    const req = computeEffectiveDrillCycles({
      baseCycles: finishingDrill.baseCycles,
      multiplier: policy.durationMultiplier,
    });
    usedPlayerIds.add(striker.id);
    sessions.push({
      id: `tr-seed-${club.id}-1`,
      federationId,
      clubId: club.id,
      playerId: striker.id,
      playerName: striker.name,
      playerPosition: striker.position,
      stationId: finishingDrill.stationId,
      drillId: finishingDrill.id,
      drillName: finishingDrill.name,
      drillShortLabel: finishingDrill.shortLabel,
      category: finishingDrill.category,
      statDeltas: finishingDrill.statDeltas,
      unlocksSkillId: finishingDrill.unlocksSkillId,
      cyclesRequired: req,
      cyclesCompleted: req,
      status: "ready_to_claim",
      accelerated: false,
      startedAtIso: "2026-11-26T18:00:00.000Z",
      completedAtIso: null,
      startedCycleNumber: Math.max(1, currentCycleNumber - req),
    });
  }

  // Sessão 2: Em andamento no Rondo & Armação (estrela especial se habilitada)
  const playmaker = pickPlayer(["MID"]);
  const playmakerSkillCandidate = policy.allowSpecialSkills
    ? getDrillsForStation("passing_playmaking", policy).find(
        (drill) =>
          drill.category === "special_skill" &&
          playmaker &&
          evaluateDrillEligibilityForPlayer({
            player: playmaker,
            drill,
            policy,
          }).eligible,
      )
    : undefined;
  const playmakerDrill =
    playmakerSkillCandidate ??
    (policy.allowStats ? TRAINING_DRILL_MAP["drill-passing-rondo"] : undefined);

  if (playmaker && playmakerDrill && sessions.length < maxSlots) {
    const req = computeEffectiveDrillCycles({
      baseCycles: playmakerDrill.baseCycles,
      multiplier: policy.durationMultiplier,
    });
    const completed = Math.max(0, Math.min(req - 1, Math.ceil(req * 0.6)));
    usedPlayerIds.add(playmaker.id);
    sessions.push({
      id: `tr-seed-${club.id}-2`,
      federationId,
      clubId: club.id,
      playerId: playmaker.id,
      playerName: playmaker.name,
      playerPosition: playmaker.position,
      stationId: playmakerDrill.stationId,
      drillId: playmakerDrill.id,
      drillName: playmakerDrill.name,
      drillShortLabel: playmakerDrill.shortLabel,
      category: playmakerDrill.category,
      statDeltas: playmakerDrill.statDeltas,
      unlocksSkillId: playmakerDrill.unlocksSkillId,
      cyclesRequired: req,
      cyclesCompleted: completed,
      status: completed >= req ? "ready_to_claim" : "in_progress",
      accelerated: false,
      startedAtIso: "2026-11-29T19:30:00.000Z",
      completedAtIso: null,
      startedCycleNumber: Math.max(1, currentCycleNumber - completed),
    });
  }

  // Sessão 3: Em andamento no Bloco Defensivo ou Drible
  const defender = pickPlayer(["DEF"]);
  const defDrill =
    (policy.allowStats ? TRAINING_DRILL_MAP["drill-defense-marking"] : undefined) ??
    getDrillsForStation("defensive_block", policy).find(
      (drill) =>
        defender &&
        evaluateDrillEligibilityForPlayer({ player: defender, drill, policy })
          .eligible,
    );

  if (defender && defDrill && sessions.length < maxSlots && maxSlots >= 3) {
    const req = computeEffectiveDrillCycles({
      baseCycles: defDrill.baseCycles,
      multiplier: policy.durationMultiplier,
    });
    const completed = req > 1 ? 1 : 0;
    usedPlayerIds.add(defender.id);
    sessions.push({
      id: `tr-seed-${club.id}-3`,
      federationId,
      clubId: club.id,
      playerId: defender.id,
      playerName: defender.name,
      playerPosition: defender.position,
      stationId: defDrill.stationId,
      drillId: defDrill.id,
      drillName: defDrill.name,
      drillShortLabel: defDrill.shortLabel,
      category: defDrill.category,
      statDeltas: defDrill.statDeltas,
      unlocksSkillId: defDrill.unlocksSkillId,
      cyclesRequired: req,
      cyclesCompleted: completed,
      status: completed >= req ? "ready_to_claim" : "in_progress",
      accelerated: false,
      startedAtIso: "2026-12-02T14:20:00.000Z",
      completedAtIso: null,
      startedCycleNumber: Math.max(1, currentCycleNumber - completed),
    });
  }

  // Histórico inicial com 1 evolução concluída na temporada
  const veteran = players[players.length - 1] ?? players[0];
  const completedHistory: TrainingCompletionRecord[] = veteran
    ? [
        {
          id: `tr-hist-${club.id}-seed-1`,
          sessionId: `tr-sess-${club.id}-seed-0`,
          playerId: veteran.id,
          playerName: veteran.name,
          playerPosition: veteran.position,
          stationId: "speed_stamina",
          drillName: "Resistência & Fôlego 90 min",
          category: "stats",
          appliedDeltas: [
            {
              key: "stamina",
              label: PES6_ATTRIBUTE_MAP.stamina.label,
              before: Math.max(PES6_ATTRIBUTE_MIN, veteran.attributes.stamina - 3),
              after: veteran.attributes.stamina,
            },
            {
              key: "condition",
              label: PES6_ATTRIBUTE_MAP.condition.label,
              before: Math.max(PES6_ATTRIBUTE_MIN, veteran.attributes.condition - 2),
              after: veteran.attributes.condition,
            },
          ],
          unlockedSkillId: null,
          unlockedSkillLabel: null,
          overallBefore: veteran.overall,
          overallAfter: veteran.overall,
          completedAtIso: "2026-11-24T21:15:00.000Z",
          cycleNumber: 8,
          accelerated: false,
        },
      ]
    : [];

  const auditLog: TrainingAuditEntry[] = [
    {
      id: `tr-audit-${club.id}-3`,
      action: "cycle_advanced",
      actorName: "Sistema da Federação",
      summary: `${policy.progressBy === "calendar_week" ? "Semana" : "Rodada"} ${currentCycleNumber} contabilizada no ${trainingGroundName}.`,
      timestampIso: "2026-12-03T22:00:00.000Z",
    },
    ...(sessions[0]
      ? [
          {
            id: `tr-audit-${club.id}-2`,
            action: "session_started" as const,
            actorName: "Comissão Técnica",
            summary: `${sessions[0].playerName} completou o ciclo de ${sessions[0].drillName} — pronto para homologação.`,
            timestampIso: "2026-12-03T22:01:00.000Z",
          },
        ]
      : []),
    ...(veteran
      ? [
          {
            id: `tr-audit-${club.id}-1`,
            action: "evolution_applied" as const,
            actorName: "Comissão Técnica",
            summary: `${veteran.name} concluiu Resistência & Fôlego 90 min (+3 Resistência, +2 Estabilidade).`,
            timestampIso: "2026-11-24T21:15:00.000Z",
          },
        ]
      : []),
  ];

  return {
    federationId,
    clubId: club.id,
    trainingGroundName,
    currentCycleNumber,
    players,
    sessions,
    completedHistory,
    auditLog,
    version: 1,
  };
}

export function getActiveSessions(
  state: ClubTrainingState,
): TrainingSession[] {
  return state.sessions.filter(
    (session) =>
      session.status === "in_progress" || session.status === "ready_to_claim",
  );
}

export function getSessionAtStation(
  state: ClubTrainingState,
  stationId: TrainingStationId,
): TrainingSession | null {
  return (
    state.sessions.find(
      (session) =>
        session.stationId === stationId &&
        (session.status === "in_progress" ||
          session.status === "ready_to_claim"),
    ) ?? null
  );
}

export function getPlayerActiveSession(
  state: ClubTrainingState,
  playerId: string,
): TrainingSession | null {
  return (
    state.sessions.find(
      (session) =>
        session.playerId === playerId &&
        (session.status === "in_progress" ||
          session.status === "ready_to_claim"),
    ) ?? null
  );
}

export function computeTrainingKpiSummary(
  state: ClubTrainingState,
  policy: FederationTrainingPolicy,
): TrainingKpiSummary {
  const active = getActiveSessions(state);
  const readyToClaim = active.filter(
    (session) => session.status === "ready_to_claim",
  );
  const maxSlots = getEffectiveMaxSlots(policy);
  const utilizationPercent =
    maxSlots > 0 ? Math.min(100, Math.round((active.length / maxSlots) * 100)) : 0;

  const acceleratedBonus = active.filter((s) => s.accelerated).length * 10;
  const squadIntensityPercent = Math.min(
    100,
    Math.round(28 + (active.length / MAX_PITCH_STATIONS) * 58 + acceleratedBonus),
  );
  const intensityLabel: TrainingKpiSummary["intensityLabel"] =
    squadIntensityPercent >= 82
      ? "Intenso"
      : squadIntensityPercent >= 50
        ? "Ideal"
        : "Leve";

  const unlockedStarsSeasonCount = state.completedHistory.filter(
    (item) => item.unlockedSkillId !== null,
  ).length;
  const totalStatPointsGained = state.completedHistory.reduce(
    (total, item) =>
      total +
      item.appliedDeltas.reduce((sub, delta) => sub + (delta.after - delta.before), 0),
    0,
  );

  const busyIds = new Set(active.map((session) => session.playerId));
  const availablePlayersCount = state.players.filter(
    (player) => !busyIds.has(player.id),
  ).length;

  return {
    activeSessionsCount: active.length,
    readyToClaimCount: readyToClaim.length,
    maxSlots,
    slotLimitIsCustom: policy.clubSlotLimit !== null,
    utilizationPercent,
    squadIntensityPercent,
    intensityLabel,
    completedSeasonCount: state.completedHistory.length,
    unlockedStarsSeasonCount,
    totalStatPointsGained,
    availablePlayersCount,
  };
}

export function startTrainingSession(params: {
  state: ClubTrainingState;
  policy: FederationTrainingPolicy;
  actor: TrainingActor;
  playerId: string;
  stationId: TrainingStationId;
  drillId: string;
  accelerated?: boolean;
  nowIso: string;
}): TrainingActionResult {
  const {
    state,
    policy,
    actor,
    playerId,
    stationId,
    drillId,
    accelerated = false,
    nowIso,
  } = params;

  if (!policy.trainingEnabled) {
    return {
      ok: false,
      code: "TRAINING_DISABLED",
      message: "Treinos estão desabilitados pelo regulamento desta federação.",
    };
  }

  if (actor.clubId !== state.clubId && actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_CLUB",
      message: "Você só pode gerenciar o Centro de Treinos do seu próprio clube.",
    };
  }

  const active = getActiveSessions(state);
  const maxSlots = getEffectiveMaxSlots(policy);
  if (active.length >= maxSlots) {
    return {
      ok: false,
      code: "SLOT_LIMIT_REACHED",
      message: `Limite de ${maxSlots} ${maxSlots === 1 ? "vaga simultânea" : "vagas simultâneas"} do CT atingido.`,
    };
  }

  if (getSessionAtStation(state, stationId)) {
    return {
      ok: false,
      code: "STATION_OCCUPIED",
      message: `A estação ${TRAINING_STATION_MAP[stationId].shortName} já possui um atleta em campo.`,
    };
  }

  const player = state.players.find((item) => item.id === playerId);
  if (!player) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não localizado no elenco ativo do clube.",
    };
  }

  if (getPlayerActiveSession(state, player.id)) {
    return {
      ok: false,
      code: "PLAYER_ALREADY_TRAINING",
      message: `${player.name} já está alocado em uma estação de treino.`,
    };
  }

  const drill = TRAINING_DRILL_MAP[drillId];
  if (!drill || drill.stationId !== stationId) {
    return {
      ok: false,
      code: "DRILL_NOT_FOUND",
      message: "Treino selecionado não pertence a esta estação do campo.",
    };
  }

  const eligibility = evaluateDrillEligibilityForPlayer({
    player,
    drill,
    policy,
  });

  if (!eligibility.eligible) {
    const code: TrainingDomainErrorCode =
      drill.category === "stats" && !policy.allowStats
        ? "CATEGORY_NOT_ALLOWED"
        : drill.category === "special_skill" && !policy.allowSpecialSkills
          ? "CATEGORY_NOT_ALLOWED"
          : drill.category === "special_skill"
            ? "SKILL_ALREADY_UNLOCKED"
            : "STATS_AT_CAP";
    return {
      ok: false,
      code,
      message: eligibility.reason ?? "Atleta inelegível para este treino.",
    };
  }

  const cyclesRequired = computeEffectiveDrillCycles({
    baseCycles: drill.baseCycles,
    multiplier: policy.durationMultiplier,
    accelerated,
  });
  const effectiveAccelerated =
    accelerated &&
    computeEffectiveDrillCycles({
      baseCycles: drill.baseCycles,
      multiplier: policy.durationMultiplier,
      accelerated: false,
    }) > 1;

  const sessionId = `tr-sess-${state.clubId}-v${state.version + 1}`;
  const newSession: TrainingSession = {
    id: sessionId,
    federationId: state.federationId,
    clubId: state.clubId,
    playerId: player.id,
    playerName: player.name,
    playerPosition: player.position,
    stationId,
    drillId: drill.id,
    drillName: drill.name,
    drillShortLabel: drill.shortLabel,
    category: drill.category,
    statDeltas: drill.statDeltas,
    unlocksSkillId: drill.unlocksSkillId,
    cyclesRequired,
    cyclesCompleted: 0,
    status: "in_progress",
    accelerated: effectiveAccelerated,
    startedAtIso: nowIso,
    completedAtIso: null,
    startedCycleNumber: state.currentCycleNumber,
  };

  const unit = getCycleUnitLabel(policy.progressBy, cyclesRequired);
  const auditEntry: TrainingAuditEntry = {
    id: `tr-audit-${state.version + 1}`,
    action: "session_started",
    actorName: actor.displayName,
    summary: `${player.name} entrou na estação ${TRAINING_STATION_MAP[stationId].shortName} (${drill.name} • ${cyclesRequired} ${unit}${effectiveAccelerated ? " • Intensivo" : ""}).`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    highlightedSessionId: sessionId,
    state: {
      ...state,
      sessions: [newSession, ...state.sessions],
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: state.version + 1,
    },
    message: `${player.name} escalado em ${TRAINING_STATION_MAP[stationId].shortName} — ${drill.name} (${cyclesRequired} ${unit}).`,
  };
}

export function accelerateTrainingSession(params: {
  state: ClubTrainingState;
  policy: FederationTrainingPolicy;
  actor: TrainingActor;
  sessionId: string;
  nowIso: string;
}): TrainingActionResult {
  const { state, policy, actor, sessionId, nowIso } = params;

  if (actor.clubId !== state.clubId && actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_CLUB",
      message: "Sem permissão para acelerar treinos deste clube.",
    };
  }

  const target = state.sessions.find((session) => session.id === sessionId);
  if (!target) {
    return {
      ok: false,
      code: "SESSION_NOT_FOUND",
      message: "Sessão de treino não encontrada.",
    };
  }

  if (target.status !== "in_progress") {
    return {
      ok: false,
      code: "INVALID_SESSION_STATUS",
      message: "Somente sessões em andamento podem ser aceleradas.",
    };
  }

  if (target.accelerated) {
    return {
      ok: false,
      code: "CANNOT_ACCELERATE",
      message: "Esta sessão já está em regime intensivo (acelerado).",
    };
  }

  const nextRequired = Math.max(1, target.cyclesRequired - 1);
  const isNowReady = target.cyclesCompleted >= nextRequired;

  const updatedSession: TrainingSession = {
    ...target,
    cyclesRequired: nextRequired,
    accelerated: true,
    status: isNowReady ? "ready_to_claim" : "in_progress",
  };

  const unit = getCycleUnitLabel(policy.progressBy, 1);
  const auditEntry: TrainingAuditEntry = {
    id: `tr-audit-${state.version + 1}`,
    action: "session_accelerated",
    actorName: actor.displayName,
    summary: `Sessão intensiva aplicada para ${target.playerName} em ${target.drillName} (-1 ${unit}).`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    highlightedSessionId: target.id,
    state: {
      ...state,
      sessions: state.sessions.map((item) =>
        item.id === target.id ? updatedSession : item,
      ),
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: state.version + 1,
    },
    message: isNowReady
      ? `${target.playerName} completou o treino após aceleração e está pronto para evoluir!`
      : `Regime intensivo ativado para ${target.playerName} (${updatedSession.cyclesCompleted}/${updatedSession.cyclesRequired}).`,
  };
}

export function cancelTrainingSession(params: {
  state: ClubTrainingState;
  actor: TrainingActor;
  sessionId: string;
  nowIso: string;
}): TrainingActionResult {
  const { state, actor, sessionId, nowIso } = params;

  if (actor.clubId !== state.clubId && actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_CLUB",
      message: "Sem permissão para cancelar treinos deste clube.",
    };
  }

  const target = state.sessions.find((session) => session.id === sessionId);
  if (!target) {
    return {
      ok: false,
      code: "SESSION_NOT_FOUND",
      message: "Sessão de treino não encontrada.",
    };
  }

  if (target.status !== "in_progress" && target.status !== "ready_to_claim") {
    return {
      ok: false,
      code: "INVALID_SESSION_STATUS",
      message: "Esta sessão já foi encerrada.",
    };
  }

  const updatedSession: TrainingSession = {
    ...target,
    status: "cancelled",
    completedAtIso: nowIso,
  };

  const auditEntry: TrainingAuditEntry = {
    id: `tr-audit-${state.version + 1}`,
    action: "session_cancelled",
    actorName: actor.displayName,
    summary: `${target.playerName} retirado da estação ${TRAINING_STATION_MAP[target.stationId].shortName} (${target.drillName} cancelado).`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    state: {
      ...state,
      sessions: state.sessions.map((item) =>
        item.id === target.id ? updatedSession : item,
      ),
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: state.version + 1,
    },
    message: `Treino de ${target.playerName} cancelado. A estação ${TRAINING_STATION_MAP[target.stationId].shortName} foi liberada.`,
  };
}

export function advanceTrainingCycle(params: {
  state: ClubTrainingState;
  policy: FederationTrainingPolicy;
  actor: TrainingActor;
  nowIso: string;
}): TrainingActionResult {
  const { state, policy, actor, nowIso } = params;

  if (!policy.trainingEnabled) {
    return {
      ok: false,
      code: "TRAINING_DISABLED",
      message: "Treinos desabilitados nesta federação.",
    };
  }

  const nextCycle = state.currentCycleNumber + 1;
  let progressedCount = 0;
  let newlyReadyCount = 0;

  const nextSessions = state.sessions.map((session) => {
    if (session.status !== "in_progress") return session;
    progressedCount += 1;
    const nextCompleted = Math.min(
      session.cyclesRequired,
      session.cyclesCompleted + 1,
    );
    const isReady = nextCompleted >= session.cyclesRequired;
    if (isReady) {
      newlyReadyCount += 1;
    }
    return {
      ...session,
      cyclesCompleted: nextCompleted,
      status: isReady ? ("ready_to_claim" as const) : ("in_progress" as const),
    };
  });

  const cycleLabel =
    policy.progressBy === "calendar_week"
      ? `Semana ${nextCycle}`
      : `Rodada ${nextCycle}`;

  const auditEntry: TrainingAuditEntry = {
    id: `tr-audit-${state.version + 1}`,
    action: "cycle_advanced",
    actorName: actor.displayName,
    summary: `${cycleLabel} fechada: ${progressedCount} ${progressedCount === 1 ? "sessão avançou" : "sessões avançaram"}${newlyReadyCount > 0 ? ` (${newlyReadyCount} pronta${newlyReadyCount > 1 ? "s" : ""} p/ homologação)` : ""}.`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    state: {
      ...state,
      currentCycleNumber: nextCycle,
      sessions: nextSessions,
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: state.version + 1,
    },
    message:
      newlyReadyCount > 0
        ? `${cycleLabel} contabilizada! ${newlyReadyCount} ${newlyReadyCount === 1 ? "atleta completou" : "atletas completaram"} o ciclo e já pode evoluir.`
        : `${cycleLabel} contabilizada — ${progressedCount} ${progressedCount === 1 ? "sessão em campo avançou" : "sessões em campo avançaram"}.`,
  };
}

export function completeTrainingSession(params: {
  state: ClubTrainingState;
  policy: FederationTrainingPolicy;
  actor: TrainingActor;
  sessionId: string;
  nowIso: string;
}): TrainingActionResult {
  const { state, policy, actor, sessionId, nowIso } = params;

  if (actor.clubId !== state.clubId && actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_CLUB",
      message: "Sem permissão para homologar evoluções deste clube.",
    };
  }

  const target = state.sessions.find((session) => session.id === sessionId);
  if (!target) {
    return {
      ok: false,
      code: "SESSION_NOT_FOUND",
      message: "Sessão de treino não encontrada.",
    };
  }

  if (target.status !== "ready_to_claim") {
    return {
      ok: false,
      code: "INVALID_SESSION_STATUS",
      message: "A sessão ainda não completou todos os ciclos necessários.",
    };
  }

  const player = state.players.find((item) => item.id === target.playerId);
  if (!player) {
    return {
      ok: false,
      code: "PLAYER_NOT_FOUND",
      message: "Atleta não localizado no elenco.",
    };
  }

  const nextAttributes: Pes6Attributes = { ...player.attributes };
  const appliedDeltas: TrainingCompletionRecord["appliedDeltas"] = [];

  for (const item of target.statDeltas) {
    const before = player.attributes[item.key];
    const after = Math.min(policy.maxAttributeCap, before + item.delta);
    nextAttributes[item.key] = after;
    if (after > before) {
      appliedDeltas.push({
        key: item.key,
        label: PES6_ATTRIBUTE_MAP[item.key].label,
        before,
        after,
      });
    }
  }

  const nextSpecialSkills =
    target.unlocksSkillId && !player.specialSkills.includes(target.unlocksSkillId)
      ? [...player.specialSkills, target.unlocksSkillId]
      : player.specialSkills;

  const overallBefore = player.overall;
  const overallAfter = Math.max(
    overallBefore,
    recalculatePlayerOverall({
      positionCategory: player.positionCategory,
      attributes: nextAttributes,
      specialSkills: nextSpecialSkills,
      baseOverall: player.baseOverall,
    }),
  );

  const updatedPlayer: TrainingRosterPlayer = {
    ...player,
    attributes: nextAttributes,
    specialSkills: nextSpecialSkills,
    overall: overallAfter,
    completedDrillsCount: player.completedDrillsCount + 1,
  };

  const updatedSession: TrainingSession = {
    ...target,
    status: "completed",
    completedAtIso: nowIso,
  };

  const unlockedSkillLabel = target.unlocksSkillId
    ? PES6_SPECIAL_SKILL_MAP[target.unlocksSkillId].label
    : null;

  const completionRecord: TrainingCompletionRecord = {
    id: `tr-comp-${state.version + 1}`,
    sessionId: target.id,
    playerId: player.id,
    playerName: player.name,
    playerPosition: player.position,
    stationId: target.stationId,
    drillName: target.drillName,
    category: target.category,
    appliedDeltas,
    unlockedSkillId: target.unlocksSkillId,
    unlockedSkillLabel,
    overallBefore,
    overallAfter,
    completedAtIso: nowIso,
    cycleNumber: state.currentCycleNumber,
    accelerated: target.accelerated,
  };

  const gainSummary = unlockedSkillLabel
    ? `★ ${unlockedSkillLabel} desbloqueada`
    : appliedDeltas
        .map((delta) => `+${delta.after - delta.before} ${delta.label}`)
        .join(", ");

  const ovrSuffix =
    overallAfter > overallBefore
      ? ` (OVR ${overallBefore} → ${overallAfter})`
      : "";

  const auditEntry: TrainingAuditEntry = {
    id: `tr-audit-${state.version + 1}`,
    action: "evolution_applied",
    actorName: actor.displayName,
    summary: `Evolução homologada para ${player.name}: ${gainSummary}${ovrSuffix}.`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    state: {
      ...state,
      players: state.players.map((item) =>
        item.id === player.id ? updatedPlayer : item,
      ),
      sessions: state.sessions.map((item) =>
        item.id === target.id ? updatedSession : item,
      ),
      completedHistory: [completionRecord, ...state.completedHistory],
      auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
      version: state.version + 1,
    },
    message: `Evolução aplicada em ${player.name}: ${gainSummary}${ovrSuffix}!`,
  };
}

export function autoAssignAssistantDrill(params: {
  state: ClubTrainingState;
  policy: FederationTrainingPolicy;
  actor: TrainingActor;
  nowIso: string;
}): TrainingActionResult {
  const { state, policy, actor, nowIso } = params;

  if (!policy.trainingEnabled) {
    return {
      ok: false,
      code: "TRAINING_DISABLED",
      message: "Treinos desabilitados nesta federação.",
    };
  }

  const active = getActiveSessions(state);
  const maxSlots = getEffectiveMaxSlots(policy);
  if (active.length >= maxSlots) {
    return {
      ok: false,
      code: "SLOT_LIMIT_REACHED",
      message: `Todas as ${maxSlots} vagas do CT já estão ocupadas.`,
    };
  }

  const occupiedStations = new Set(active.map((session) => session.stationId));
  const busyPlayerIds = new Set(active.map((session) => session.playerId));

  const freeStations = TRAINING_STATIONS.filter(
    (station) => !occupiedStations.has(station.id),
  );
  const freePlayers = state.players
    .filter((player) => !busyPlayerIds.has(player.id))
    .sort((a, b) => a.age - b.age || b.overall - a.overall);

  for (const station of freeStations) {
    const stationDrills = getDrillsForStation(station.id, policy);
    if (stationDrills.length === 0) continue;

    // Prioriza atletas cuja posição tem afinidade ideal com a estação
    const sortedPlayers = [...freePlayers].sort((a, b) => {
      const aFit = isIdealStationForPlayer(station.id, a) ? 1 : 0;
      const bFit = isIdealStationForPlayer(station.id, b) ? 1 : 0;
      return bFit - aFit || a.age - b.age || b.overall - a.overall;
    });

    for (const player of sortedPlayers) {
      const bestDrill = stationDrills.find(
        (drill) =>
          evaluateDrillEligibilityForPlayer({ player, drill, policy }).eligible,
      );
      if (!bestDrill) continue;

      const deployed = startTrainingSession({
        state,
        policy,
        actor,
        playerId: player.id,
        stationId: station.id,
        drillId: bestDrill.id,
        accelerated: false,
        nowIso,
      });

      if (deployed.ok) {
        const autoAudit: TrainingAuditEntry = {
          id: `tr-audit-auto-${deployed.state.version}`,
          action: "auto_assigned",
          actorName: "Auxiliar Técnico",
          summary: `Sugestão automática: ${player.name} (${player.position}) alocado em ${station.shortName} — ${bestDrill.name}.`,
          timestampIso: nowIso,
        };
        return {
          ...deployed,
          state: {
            ...deployed.state,
            auditLog: [autoAudit, ...deployed.state.auditLog.slice(1)],
          },
          message: `Auxiliar Técnico alocou ${player.name} em ${station.shortName} (${bestDrill.name}).`,
        };
      }
    }
  }

  return {
    ok: false,
    code: "NO_AUTO_ASSIGN_CANDIDATE",
    message:
      "Não há atletas elegíveis ou estações livres compatíveis no momento.",
  };
}
