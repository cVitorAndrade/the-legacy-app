export type WizardStep = {
  id: number;
  slug: string;
  href: string;
  label: string;
  implemented: boolean;
};

export const WIZARD_STEPS: readonly WizardStep[] = [
  {
    id: 1,
    slug: "setup",
    href: "/app/federations/new/setup",
    label: "SETUP DE BASE & REGRAS",
    implemented: true,
  },
  {
    id: 2,
    slug: "competitions",
    href: "/app/federations/new/competitions",
    label: "COMPETIÇÕES & FORMATOS",
    implemented: true,
  },
  {
    id: 3,
    slug: "finances",
    href: "/app/federations/new/finances",
    label: "ORÇAMENTO & PREMIAÇÕES",
    implemented: true,
  },
  {
    id: 4,
    slug: "market",
    href: "/app/federations/new/market",
    label: "OPERAÇÃO & MERCADO",
    implemented: true,
  },
  {
    id: 5,
    slug: "draft",
    href: "/app/federations/new/draft",
    label: "SORTEIO DO DRAFT",
    implemented: true,
  },
  {
    id: 6,
    slug: "review",
    href: "/app/federations/new/review",
    label: "REVISÃO & DEPLOY",
    implemented: true,
  },
] as const;

export const WIZARD_ROUTES = {
  root: "/app/federations/new",
  setup: "/app/federations/new/setup",
  competitions: "/app/federations/new/competitions",
  finances: "/app/federations/new/finances",
  market: "/app/federations/new/market",
  draft: "/app/federations/new/draft",
  review: "/app/federations/new/review",
} as const;

export const WIZARD_STORAGE_KEYS = {
  step1Setup: "the-legacy:federation-step1-draft:v1",
  step2Competitions: "the-legacy:federation-wizard:step-2-competitions:v2",
  step3Finances: "the-legacy:federation-wizard:step-3-finances:v1",
  step4Market: "the-legacy:federation-wizard:step-4-market:v1",
  step5Draft: "the-legacy:federation-wizard:step-5-draft:v1",
  step6Review: "the-legacy:federation-wizard:step-6-review:v1",
  stepStatuses: "the-legacy:federation-wizard:step-statuses:v1",
  deployedFederation: "the-legacy:federation-wizard:deployed:v1",
} as const;
