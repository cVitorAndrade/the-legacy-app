import type { FederationFilterState } from "./federation-catalog-utils";

export type FederationBannerAccent =
  | "primary"
  | "secondary"
  | "quaternary"
  | "tertiary";

export type FederationBannerBadgeKind =
  | "live"
  | "event"
  | "highlight"
  | "announcement";

export interface FederationBannerStat {
  label: string;
  value: string;
}

export type FederationBannerAction =
  | {
      type: "federation";
      label: string;
      federationId: string;
    }
  | {
      type: "link";
      label: string;
      href: string;
    }
  | {
      type: "filter";
      label: string;
      filters: Partial<FederationFilterState>;
    };

export interface FederationBanner {
  id: string;
  badgeKind: FederationBannerBadgeKind;
  badgeLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  accent: FederationBannerAccent;
  coverImage?: string;
  stats: FederationBannerStat[];
  primaryAction: FederationBannerAction;
  secondaryAction?: FederationBannerAction;
}

const DEFAULT_BANNER_COVER =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g";

export const FEDERATION_BANNERS_MOCK_DATA: FederationBanner[] = [
  {
    id: "copa-inverno-2026",
    badgeKind: "live",
    badgeLabel: "Evento em Andamento",
    eyebrow: "Inscrições abertas • Temporada Inverno 2026",
    title: "Torneio de Inverno X1 — 64 Clubes na Disputa",
    description:
      "Campeonato semestral de tiro curto com fase de grupos, mata-mata oficial e patch atualizado. Garanta sua vaga antes do sorteio dos potes.",
    accent: "primary",
    coverImage: DEFAULT_BANNER_COVER,
    stats: [
      { label: "Vagas Restantes", value: "24 / 64" },
      { label: "Formato", value: "Copa Semestral" },
      { label: "Base", value: "Bomba Patch" },
    ],
    primaryAction: {
      type: "federation",
      label: "Ver Torneio de Inverno",
      federationId: "18",
    },
    secondaryAction: {
      type: "filter",
      label: "Filtrar Abertas",
      filters: { status: "open" },
    },
  },
  {
    id: "mlb-temporada-14",
    badgeKind: "highlight",
    badgeLabel: "Destaque da Semana",
    eyebrow: "Master Liga Brasil • Temporada 14",
    title: "Últimas 4 vagas na maior Master Liga de PES 6",
    description:
      "Quatro divisões com acesso e descenso, Option File sincronizado e economia completa em ledger com leilões ao vivo.",
    accent: "secondary",
    coverImage: DEFAULT_BANNER_COVER,
    stats: [
      { label: "Participantes", value: "60 / 64" },
      { label: "Economia", value: "Ledger + Leilão" },
      { label: "Patch", value: "MLB Patch" },
    ],
    primaryAction: {
      type: "federation",
      label: "Conhecer a MLB",
      federationId: "1",
    },
    secondaryAction: {
      type: "filter",
      label: "Ver Master Ligas",
      filters: { format: "Master Liga" },
    },
  },
  {
    id: "draft-liga-de-ferro",
    badgeKind: "event",
    badgeLabel: "Leilão de Abertura",
    eyebrow: "Draft Liga de Ferro • Temporada 19",
    title: "De Castolo & Minanda ao topo da Divisão Ouro",
    description:
      "Economia hardcore em 3 divisões com premiação por vitórias, metas defensivas e leilões duas vezes por semana com reserva de saldo.",
    accent: "quaternary",
    coverImage: DEFAULT_BANNER_COVER,
    stats: [
      { label: "Clubes Ativos", value: "120 / 128" },
      { label: "Ritmo", value: "4 jogos / sem" },
      { label: "Base", value: "ML Default" },
    ],
    primaryAction: {
      type: "federation",
      label: "Detalhes da Liga de Ferro",
      federationId: "9",
    },
    secondaryAction: {
      type: "filter",
      label: "Apenas Verificadas",
      filters: { onlyVerified: true },
    },
  },
  {
    id: "crie-sua-federacao",
    badgeKind: "announcement",
    badgeLabel: "Novidade na Plataforma",
    eyebrow: "Assistente Completo • OPT + Draft + Finanças",
    title: "Lance sua própria Federação de PES 6 em minutos",
    description:
      "Importe seu Option File, configure divisões, copas, regras de draft e controle financeiro imutável para toda a sua comunidade.",
    accent: "tertiary",
    coverImage: DEFAULT_BANNER_COVER,
    stats: [
      { label: "Setup", value: "Parser OPT" },
      { label: "Competições", value: "Ligas & Copas" },
      { label: "Economia", value: "Ledger Nativo" },
    ],
    primaryAction: {
      type: "link",
      label: "Criar Nova Federação",
      href: "/app/federations/new",
    },
    secondaryAction: {
      type: "filter",
      label: "Explorar com Vagas",
      filters: { onlyWithSlots: true },
    },
  },
];
