export const FEDERATION_LAUNCH_MODES = [
  'open_registrations',
  'draft_only',
  'active_season',
] as const;

export type FederationLaunchMode = (typeof FEDERATION_LAUNCH_MODES)[number];
