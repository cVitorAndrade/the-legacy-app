import {
  CUP_CATEGORIES,
  QUALIFICATION_ENTRY_STAGES,
  QUALIFICATION_SOURCE_TYPES,
  type CupCategory,
  type QualificationEntryStage,
  type QualificationSourceType,
} from '@repo/contracts';

export const COMPETITION_KINDS = ['league', 'cup'] as const;
export type CompetitionKind = (typeof COMPETITION_KINDS)[number];

export {
  CUP_CATEGORIES,
  QUALIFICATION_ENTRY_STAGES,
  QUALIFICATION_SOURCE_TYPES,
};
export type { CupCategory, QualificationEntryStage, QualificationSourceType };

export const COMPETITION_FORMATS = [
  'points',
  'points_knockout',
  'knockout',
  'groups_knockout',
  'league_knockout',
] as const;
export type CompetitionFormat = (typeof COMPETITION_FORMATS)[number];

export const COMPETITION_STAGE_TYPES = [
  'LEAGUE',
  'GROUP_STAGE',
  'KNOCKOUT',
] as const;
export type CompetitionStageType = (typeof COMPETITION_STAGE_TYPES)[number];

export const COMPETITION_STATUSES = [
  'pending',
  'active',
  'finished',
  'skipped',
] as const;
export type CompetitionStatus = (typeof COMPETITION_STATUSES)[number];
