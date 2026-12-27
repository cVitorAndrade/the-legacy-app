import { LAUNCH_MODES, type LaunchMode } from '@repo/contracts';

// Regra: FED-CAD-01 — apenas open_registrations | active_season (sem draft_only)
export const FEDERATION_LAUNCH_MODES = LAUNCH_MODES;
export type FederationLaunchMode = LaunchMode;
