/**
 * Regra: FED-MEM-11 — Fonte única de origens de vínculo entre técnico e clube,
 * compartilhada por `FederationMember`, `ClubManagerTenure`, migrações SQL e frontend (ADR 0008).
 */
export { CLUB_BINDING_ORIGINS } from '@repo/contracts';
export type { ClubBindingOrigin } from '@repo/contracts';
