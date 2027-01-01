import type {
  CupCategory,
  CupFormat,
  KnockoutLegsFormat,
  KnockoutTiebreakMode,
  LeagueFormat,
  LeagueMatchFormat,
  TiebreakerId,
} from "@repo/contracts";
import type { OnboardingDivision } from "../app/app/federations/_shared/club-assignment";
import type { FederationCompetitionPreview } from "./federation-catalog";

export type {
  CupCategory,
  CupFormat,
  FederationCompetitionPreview,
  KnockoutLegsFormat,
  KnockoutTiebreakMode,
  LeagueFormat,
  LeagueMatchFormat,
  TiebreakerId,
};

export type KnockoutLegs = KnockoutLegsFormat;
export type KnockoutTiebreak = KnockoutTiebreakMode;

export interface TiebreakerCriterion {
  id: TiebreakerId;
  title: string;
  description: string;
  enabled: boolean;
}

/**
 * Regra: A17-11 — contrato compartilhado de copa para `/standings`, `/matches` e dashboard,
 * eliminando acoplamento com `onboarding-mock-data.ts` e `new/competitions/_components/types.ts`.
 */
export interface OnboardingCup {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  cupFormat: CupFormat;
  totalSlots: number;
  groupsCount: number;
  advancePerGroup: number;
  knockoutLegs: KnockoutLegs;
  finalLegs: KnockoutLegs;
  knockoutTiebreak: KnockoutTiebreak;
  awayGoalsRule: boolean;
  thirdPlaceMatch: boolean;
  qualificationSummary: string;
}

/**
 * Regra: A17-11 — opção unificada de competição (liga ou copa) compartilhada entre `/standings` e `/matches`.
 */
export type CompetitionOption =
  | {
      kind: "league";
      id: string;
      name: string;
      acronym: string;
      division: OnboardingDivision;
      clubsCount: number;
      hasUserClub: boolean;
      statusLabel: string;
      subtitle: string;
    }
  | {
      kind: "cup";
      id: string;
      name: string;
      acronym: string;
      cup: OnboardingCup;
      clubsCount: number;
      hasUserClub: boolean;
      statusLabel: string;
      subtitle: string;
    };
