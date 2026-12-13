/**
 * Regra: FED-MEM-11 — Fonte única de origens de vínculo entre técnico e clube,
 * compartilhada por `FederationMember`, `ClubManagerTenure`, migrações SQL e frontend.
 */
export const CLUB_BINDING_ORIGINS = [
  'self_pick',
  'admin_assign',
  'club_draw',
  'club_invite',
] as const;

export type ClubBindingOrigin = (typeof CLUB_BINDING_ORIGINS)[number];
