export const COMPETITION_KINDS = ['league', 'cup'] as const;
export type CompetitionKind = (typeof COMPETITION_KINDS)[number];

export const CUP_CATEGORIES = [
  'main',
  'secondary',
  'supercup',
  'special',
] as const;
export type CupCategory = (typeof CUP_CATEGORIES)[number];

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

export const COMPETITION_STATUSES = ['pending', 'active', 'finished'] as const;
export type CompetitionStatus = (typeof COMPETITION_STATUSES)[number];

export const QUALIFICATION_SOURCE_TYPES = [
  'league_positions',
  'league_all',
  'cup_champion',
  'all_federation',
  'manual_invite',
] as const;
export type QualificationSourceType =
  (typeof QUALIFICATION_SOURCE_TYPES)[number];

export const QUALIFICATION_ENTRY_STAGES = ['initial', 'knockout_bye'] as const;
export type QualificationEntryStage =
  (typeof QUALIFICATION_ENTRY_STAGES)[number];
