import { type FullMatchPolicy } from '@repo/contracts';
import { MatchRound } from '../entities/match-round.entity';
import { Match } from '../entities/match.entity';

const HOUR_MS = 60 * 60 * 1000;

export interface ScheduleWindowValidationResult {
  readonly valid: boolean;
  readonly reason?: string;
}

/**
 * Regra: MAT-RPT-01, MAT-PRZ-01, PLT-TIM-01 (A18-10, D5b)
 * Valida se `scheduledAt` (UTC) cai dentro da janela oficial vigente da rodada:
 * `[opensAt, extendedClosesAt ?? closesAt]`, não estando no passado.
 */
export function validateMatchScheduledAt(params: {
  readonly scheduledAt: Date;
  readonly now: Date;
  readonly round: MatchRound | null;
}): ScheduleWindowValidationResult {
  const { scheduledAt, now, round } = params;
  if (Number.isNaN(scheduledAt.getTime())) {
    return { valid: false, reason: 'Data/hora de agendamento inválida.' };
  }
  if (scheduledAt.getTime() < now.getTime()) {
    return {
      valid: false,
      reason: 'A data de agendamento não pode estar no passado.',
    };
  }

  if (!round) {
    return { valid: true };
  }

  if (round.status === 'pending') {
    return {
      valid: false,
      reason: 'A rodada ainda não foi aberta para agendamento de partidas.',
    };
  }

  if (round.status === 'closed') {
    return {
      valid: false,
      reason: 'Não é possível agendar partidas em uma rodada já encerrada.',
    };
  }

  if (round.opensAt && scheduledAt.getTime() < round.opensAt.getTime()) {
    return {
      valid: false,
      reason:
        'A data de agendamento deve ser igual ou posterior à abertura oficial da rodada.',
    };
  }

  const effectiveClose = round.effectiveClosesAt;
  if (effectiveClose && scheduledAt.getTime() > effectiveClose.getTime()) {
    return {
      valid: false,
      reason:
        'A data de agendamento deve estar dentro do prazo oficial vigente da rodada (respeitando eventual prorrogação).',
    };
  }

  return { valid: true };
}

/**
 * Regra: MAT-PRZ-01 (A07-04, A18-06)
 * Calcula `graceEndsAt` a partir de `closesAt` + `postRoundGraceHours`.
 */
export function computeGraceEndsAt(
  closesAt: Date | null,
  postRoundGraceHours: number,
): Date | null {
  if (!closesAt) return null;
  return new Date(closesAt.getTime() + postRoundGraceHours * HOUR_MS);
}

/**
 * Regra: MAT-PRZ-01 — Prorrogação única (`extend_once`) grava `extendedClosesAt` separado
 * a partir de `(graceEndsAt ?? closesAt) + expireExtendHours`, sem mutar `closesAt` original
 * e sem alterar datas de rodadas futuras.
 */
export function computeExtendedClosesAt(
  round: MatchRound,
  extendHours: number,
): Date | null {
  if (!round.closesAt) return null;
  const base = round.graceEndsAt ?? round.closesAt;
  return new Date(base.getTime() + extendHours * HOUR_MS);
}

export function isMatchDeadlineExpired(
  round: MatchRound | null,
  now: Date,
): boolean {
  if (!round || round.closesAt === null) return false;
  if (round.status === 'closed') return true;
  if (round.extendedClosesAt !== null) {
    return now.getTime() >= round.extendedClosesAt.getTime();
  }
  const deadline = round.graceEndsAt ?? round.closesAt;
  return now.getTime() >= deadline.getTime();
}

export type RoundExpirationMatchDecision =
  | { readonly action: 'protected_in_flight' }
  | { readonly action: 'auto_wo_double' }
  | { readonly action: 'mark_not_played' }
  | { readonly action: 'flag_admin_pending'; readonly reason: string };

/**
 * Regra: MAT-PRZ-01, MAT-WO-01, FED-MEM-07 (Decisões #1 e #2 validadas)
 * Decide o destino de cada partida não confirmada ao vencer `graceEndsAt` (ou `extendedClosesAt`):
 * - `pending_approval` (enviada antes de `graceEndsAt`) ou `conflict` → PROTEGIDA contra `expireAction`;
 * - `scheduled` em `KNOCKOUT` → sempre sinalizada para admin (nunca `wo_double` nem `not_played` automático);
 * - `scheduled` sob `registerMode === 'admin'` → sempre sinalizada para admin;
 * - `scheduled` com um ou ambos clubes congelados (`isEconomyFrozen`) → nunca `wo_double` automático (evita multar clube ativo sem adversário);
 * - `scheduled` sob `expireAction === 'auto_wo'` (fora de KNOCKOUT, fora de admin, ambos clubes ativos) → `auto_wo_double`;
 * - `scheduled` sob `expireAction === 'mark_not_played'` (fora de KNOCKOUT, fora de admin) → `mark_not_played`.
 */
export function evaluateMatchExpirationDecision(params: {
  readonly policy: FullMatchPolicy;
  readonly match: Match;
  readonly homeClubFrozen: boolean;
  readonly awayClubFrozen: boolean;
  readonly isExtendedExpiration: boolean;
}): RoundExpirationMatchDecision {
  const {
    policy,
    match,
    homeClubFrozen,
    awayClubFrozen,
    isExtendedExpiration,
  } = params;

  // Regra: MAT-PRZ-01 — partidas com súmula pendente ou em arbitragem são sempre protegidas
  if (match.status === 'pending_approval' || match.status === 'conflict') {
    return { action: 'protected_in_flight' };
  }

  if (match.status !== 'scheduled') {
    return { action: 'protected_in_flight' };
  }

  // Regra: MAT-WO-01 — KNOCKOUT nunca sofre auto_wo_double nem not_played automático
  if (match.isKnockout) {
    return {
      action: 'flag_admin_pending',
      reason: 'knockout_requires_admin_decision',
    };
  }

  // Regra: MAT-WO-01 — registerMode === 'admin' nunca pune clubes automaticamente
  if (policy.registerMode === 'admin') {
    return {
      action: 'flag_admin_pending',
      reason: 'admin_register_mode',
    };
  }

  // Regra: MAT-PRZ-01 — vencendo a prorrogação única (`extend_once`), cai em `notify_admin`
  if (isExtendedExpiration || policy.expireAction === 'notify_admin') {
    return {
      action: 'flag_admin_pending',
      reason: isExtendedExpiration
        ? 'extended_deadline_expired'
        : 'notify_admin',
    };
  }

  if (policy.expireAction === 'auto_wo') {
    // Regra: Decisão #1 (Guarda de clube congelado) — nunca dispara wo_double se algum clube está congelado/vago
    if (homeClubFrozen || awayClubFrozen) {
      return {
        action: 'flag_admin_pending',
        reason: 'frozen_club_guard',
      };
    }
    return { action: 'auto_wo_double' };
  }

  if (policy.expireAction === 'mark_not_played') {
    return { action: 'mark_not_played' };
  }

  return {
    action: 'flag_admin_pending',
    reason: 'notify_admin',
  };
}
