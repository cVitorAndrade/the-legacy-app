import {
  FEDERATION_LAUNCH_MODES,
  FederationLaunchMode,
} from 'src/shared/domain/enums/federation-launch-mode.enum';

export { FEDERATION_LAUNCH_MODES };
export type { FederationLaunchMode };

export const SEASON_STATUSES = ['draft', 'active', 'finished'] as const;
export type SeasonStatus = (typeof SEASON_STATUSES)[number];

export function deriveSeasonStatusFromLaunchMode(
  launchMode: FederationLaunchMode,
): SeasonStatus {
  if (launchMode === 'active_season') {
    return 'active';
  }
  return 'draft';
}
