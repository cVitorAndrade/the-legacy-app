import type { PositionCategory } from "../../../../../../types/players";
import type { TacticalRoleCode } from "../../../../federations/[federationId]/squad/_components/squad-engine";

export interface PositionVisualTokens {
  category: PositionCategory;
  sectorLabel: string;
  sectorShortLabel: string;
  /** CSS var bruta usada em gradientes radiais/spotlight sem hex solto */
  cssVar: string;
  /** Feixe especular superior na cor única da posição */
  topBeamClass: string;
  /** Borda do card no hover na própria cor da posição (nunca mistura com outra posição) */
  cardHoverBorderClass: string;
  /** Sombra/halo sutil no hover na própria cor da posição */
  cardHoverGlowClass: string;
  /** Pílula de alto contraste (>= 5.75:1 WCAG AA em todos os 4 setores sobre #0d0e12) */
  badgeClass: string;
  /** Ponto indicador compacto para chips de filtro e legendas */
  dotClass: string;
  /** Micro-barra de preenchimento dos 3 atributos-chave do card na cor da posição */
  statBarClass: string;
  /** Estilo ativo do chip de filtro rápido por setor */
  activeChipClass: string;
  /** Classe de cor para traço/detalhe da camisa tática SVG */
  jerseyAccentClass: string;
}

export const POSITION_VISUALS: Readonly<
  Record<PositionCategory, PositionVisualTokens>
> = {
  GK: {
    category: "GK",
    sectorLabel: "Goleiro",
    sectorShortLabel: "GK",
    cssVar: "var(--pos-goalkeeper)",
    topBeamClass:
      "bg-linear-to-r from-transparent via-pos-goalkeeper to-transparent",
    cardHoverBorderClass: "hover:border-pos-goalkeeper/60",
    cardHoverGlowClass:
      "hover:shadow-[0_14px_34px_-12px_color-mix(in_srgb,var(--pos-goalkeeper)_32%,transparent)]",
    badgeClass:
      "border-pos-goalkeeper/65 bg-background/95 text-pos-goalkeeper",
    dotClass: "bg-pos-goalkeeper",
    statBarClass: "bg-pos-goalkeeper",
    activeChipClass:
      "border-pos-goalkeeper/65 bg-background text-pos-goalkeeper",
    jerseyAccentClass: "text-pos-goalkeeper",
  },
  DEF: {
    category: "DEF",
    sectorLabel: "Defesa",
    sectorShortLabel: "DEF",
    cssVar: "var(--pos-defender)",
    topBeamClass:
      "bg-linear-to-r from-transparent via-pos-defender to-transparent",
    cardHoverBorderClass: "hover:border-pos-defender/60",
    cardHoverGlowClass:
      "hover:shadow-[0_14px_34px_-12px_color-mix(in_srgb,var(--pos-defender)_32%,transparent)]",
    badgeClass: "border-pos-defender/65 bg-background/95 text-pos-defender",
    dotClass: "bg-pos-defender",
    statBarClass: "bg-pos-defender",
    activeChipClass: "border-pos-defender/65 bg-background text-pos-defender",
    jerseyAccentClass: "text-pos-defender",
  },
  MID: {
    category: "MID",
    sectorLabel: "Meio-Campo",
    sectorShortLabel: "MID",
    cssVar: "var(--pos-midfielder)",
    topBeamClass:
      "bg-linear-to-r from-transparent via-pos-midfielder to-transparent",
    cardHoverBorderClass: "hover:border-pos-midfielder/60",
    cardHoverGlowClass:
      "hover:shadow-[0_14px_34px_-12px_color-mix(in_srgb,var(--pos-midfielder)_30%,transparent)]",
    badgeClass:
      "border-pos-midfielder/65 bg-background/95 text-pos-midfielder",
    dotClass: "bg-pos-midfielder",
    statBarClass: "bg-pos-midfielder",
    activeChipClass:
      "border-pos-midfielder/65 bg-background text-pos-midfielder",
    jerseyAccentClass: "text-pos-midfielder",
  },
  FWD: {
    category: "FWD",
    sectorLabel: "Ataque",
    sectorShortLabel: "FWD",
    cssVar: "var(--pos-forward)",
    topBeamClass:
      "bg-linear-to-r from-transparent via-pos-forward to-transparent",
    cardHoverBorderClass: "hover:border-pos-forward/60",
    cardHoverGlowClass:
      "hover:shadow-[0_14px_34px_-12px_color-mix(in_srgb,var(--pos-forward)_34%,transparent)]",
    badgeClass: "border-pos-forward/65 bg-background/95 text-pos-forward",
    dotClass: "bg-pos-forward",
    statBarClass: "bg-pos-forward",
    activeChipClass: "border-pos-forward/65 bg-background text-pos-forward",
    jerseyAccentClass: "text-pos-forward",
  },
};

export interface PlayerRarityTier {
  key: "elite" | "crack" | "starter" | "common";
  label: string;
  isFoil: boolean;
}

export function getPlayerRarityTier(overall: number): PlayerRarityTier {
  if (overall >= 90) {
    return { key: "elite", label: "ELITE", isFoil: true };
  }
  if (overall >= 85) {
    return { key: "crack", label: "CRAQUE", isFoil: false };
  }
  if (overall >= 80) {
    return { key: "starter", label: "TITULAR", isFoil: false };
  }
  return { key: "common", label: "ELENCO", isFoil: false };
}

export const TACTICAL_ROLE_LABELS: Readonly<Record<TacticalRoleCode, string>> =
  {
    GK: "Goleiro",
    SW: "Líbero",
    CB: "Zagueiro",
    LB: "Lateral Esq.",
    RB: "Lateral Dir.",
    LWB: "Ala Esq.",
    RWB: "Ala Dir.",
    DMF: "Volante",
    CMF: "Meia Central",
    LMF: "Meia Esq.",
    RMF: "Meia Dir.",
    AMF: "Meia Ofensivo",
    LWF: "Ponta Esq.",
    RWF: "Ponta Dir.",
    SS: "Segundo Atacante",
    CF: "Centroavante",
  };

export const TACTICAL_SECTORS_FOR_FILTER: ReadonlyArray<{
  category: PositionCategory;
  title: string;
  roles: readonly TacticalRoleCode[];
}> = [
  {
    category: "GK",
    title: "Goleiro",
    roles: ["GK"],
  },
  {
    category: "DEF",
    title: "Defesa",
    roles: ["SW", "CB", "LB", "RB", "LWB", "RWB"],
  },
  {
    category: "MID",
    title: "Meio-Campo",
    roles: ["DMF", "CMF", "LMF", "RMF", "AMF"],
  },
  {
    category: "FWD",
    title: "Ataque",
    roles: ["LWF", "RWF", "SS", "CF"],
  },
];

export function getPositionVisuals(
  category: PositionCategory,
): PositionVisualTokens {
  return POSITION_VISUALS[category];
}

export function getTacticalRoleLabel(role: TacticalRoleCode): string {
  return TACTICAL_ROLE_LABELS[role] ?? role;
}
