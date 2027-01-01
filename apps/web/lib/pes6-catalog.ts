import type {
  Pes6AttributeDescriptor,
  Pes6AttributeGroupKey,
  Pes6AttributeKey,
  Pes6Attributes,
  Pes6SpecialSkillDescriptor,
  Pes6SpecialSkillId,
} from "../types/pes6";

/**
 * Regra: A19-08 / SQD-PLY-01 — catálogo PES 6 compartilhado entre `/training` e `/market`,
 * eliminando imports cruzados `market/_components -> training/_components`.
 */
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
  {
    key: "acceleration",
    label: "Aceleração",
    shortLabel: "ACE",
    group: "pace",
  },
  { key: "agility", label: "Agilidade", shortLabel: "AGI", group: "pace" },
  { key: "balance", label: "Equilíbrio", shortLabel: "EQU", group: "pace" },
  { key: "jump", label: "Salto", shortLabel: "SAL", group: "pace" },
  { key: "stamina", label: "Resistência", shortLabel: "RES", group: "pace" },
  {
    key: "condition",
    label: "Estabilidade",
    shortLabel: "EST",
    group: "pace",
  },

  { key: "attack", label: "Ataque", shortLabel: "ATA", group: "shooting" },
  {
    key: "shotAccuracy",
    label: "Precisão de chute",
    shortLabel: "PCH",
    group: "shooting",
  },
  {
    key: "shotPower",
    label: "Potência de chute",
    shortLabel: "POT",
    group: "shooting",
  },
  {
    key: "shotTechnique",
    label: "Téc. de chute",
    shortLabel: "TCH",
    group: "shooting",
  },
  { key: "header", label: "Cabeçada", shortLabel: "CAB", group: "shooting" },
  {
    key: "freeKickAccuracy",
    label: "Prec. tiro livre",
    shortLabel: "FAL",
    group: "shooting",
  },
  {
    key: "curling",
    label: "Efeito / Curva",
    shortLabel: "CUR",
    group: "shooting",
  },

  {
    key: "shortPassAccuracy",
    label: "Prec. passe curto",
    shortLabel: "PPC",
    group: "passing",
  },
  {
    key: "shortPassSpeed",
    label: "Vel. passe curto",
    shortLabel: "VPC",
    group: "passing",
  },
  {
    key: "longPassAccuracy",
    label: "Prec. passe longo",
    shortLabel: "PPL",
    group: "passing",
  },
  {
    key: "longPassSpeed",
    label: "Vel. passe longo",
    shortLabel: "VPL",
    group: "passing",
  },
  {
    key: "teamwork",
    label: "Trabalho em equipe",
    shortLabel: "EQP",
    group: "passing",
  },

  {
    key: "dribbleAccuracy",
    label: "Prec. drible",
    shortLabel: "PDR",
    group: "technique",
  },
  {
    key: "dribbleSpeed",
    label: "Vel. drible",
    shortLabel: "VDR",
    group: "technique",
  },
  { key: "technique", label: "Técnica", shortLabel: "TEC", group: "technique" },
  {
    key: "weakFootFrequency",
    label: "Freq. pé fraco",
    shortLabel: "FPF",
    group: "technique",
  },
  {
    key: "weakFootAccuracy",
    label: "Prec. pé fraco",
    shortLabel: "PPF",
    group: "technique",
  },

  { key: "defense", label: "Defesa", shortLabel: "DEF", group: "defense" },
  {
    key: "response",
    label: "Resposta / Reflexo",
    shortLabel: "RSP",
    group: "defense",
  },
  {
    key: "aggressiveness",
    label: "Agressividade",
    shortLabel: "AGR",
    group: "defense",
  },
  {
    key: "mentality",
    label: "Mentalidade",
    shortLabel: "MEN",
    group: "defense",
  },

  {
    key: "goalkeepingSkills",
    label: "Qualidades de goleiro",
    shortLabel: "GOL",
    group: "goalkeeping",
  },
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

export function getPlayerGroupAverage(
  attributes: Pes6Attributes,
  group: Pes6AttributeGroupKey,
): number {
  const items = PES6_ATTRIBUTES_CATALOG.filter((item) => item.group === group);
  if (items.length === 0) return 0;
  const sum = items.reduce((acc, item) => acc + attributes[item.key], 0);
  return Math.round(sum / items.length);
}
