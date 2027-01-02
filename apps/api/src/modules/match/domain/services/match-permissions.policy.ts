import {
  type FullMatchPolicy,
  type MatchConflictScope,
  type MatchConflictVerdict,
} from '@repo/contracts';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export interface MatchPermissionActor {
  readonly userId: string;
  readonly role: FederationMemberRole;
  readonly clubId: string | null;
}

export interface MatchPermissionTarget {
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly status: 'scheduled' | 'pending_approval' | 'confirmed' | 'conflict';
  readonly isKnockout: boolean;
  readonly roundIsOpen: boolean;
  readonly isDeadlineExpired: boolean;
  readonly primaryReportSubmittedByClubId: string | null;
  readonly primaryReportSubmittedByUserId: string | null;
  readonly hasComplementSubmitted: boolean;
}

export interface ConflictArbitrationEligibility {
  readonly allowed: boolean;
  readonly isSelfArbitration: boolean;
  readonly reasonCode:
    | 'ALLOWED'
    | 'ROLE_FORBIDDEN'
    | 'CONFLICT_OF_INTEREST'
    | 'COMMISSIONER_WO_FORBIDDEN';
  readonly reasonMessage?: string;
}

/**
 * Regra: MAT-AUT-01 (A07, A09, A18-02, Decisões D1 e D2)
 * Matriz canônica de permissões para partidas, súmulas, arbitragem, W.O., retificação e rodadas.
 */
export function isMatchAdminRole(role: FederationMemberRole): boolean {
  return (
    role === FederationMemberRole.OWNER || role === FederationMemberRole.ADMIN
  );
}

export function isActorParticipantInMatch(
  actor: MatchPermissionActor,
  match: Pick<MatchPermissionTarget, 'homeClubId' | 'awayClubId'>,
): boolean {
  return (
    actor.clubId !== null &&
    (actor.clubId === match.homeClubId || actor.clubId === match.awayClubId)
  );
}

/**
 * Regra: MAT-AUT-01 (D1b) — `owner`/`admin` jogando pelo próprio clube seguem o fluxo normal
 * de técnico (sem homologação direta instantânea nem W.O. unilateral instantâneo no próprio jogo,
 * exceto quando `registerMode === 'admin'`). Em jogos de terceiros, apenas `owner`/`admin` têm
 * poder administrativo direto (`commissioner` nunca administra partidas de terceiros).
 */
export function canActorHomologateDirectlyOnSubmit(
  policy: FullMatchPolicy,
  actor: MatchPermissionActor,
  match: Pick<
    MatchPermissionTarget,
    'homeClubId' | 'awayClubId' | 'isDeadlineExpired'
  >,
): boolean {
  if (!isMatchAdminRole(actor.role)) {
    return false;
  }
  if (policy.registerMode === 'admin') {
    return true;
  }
  const playsInMatch = isActorParticipantInMatch(actor, match);
  if (playsInMatch) {
    // D1b: no próprio jogo, intervenção admin direta só após expiração do prazo
    return match.isDeadlineExpired;
  }
  return true;
}

export function canActorSubmitMatchReport(
  policy: FullMatchPolicy,
  actor: MatchPermissionActor,
  match: MatchPermissionTarget,
): boolean {
  if (match.status !== 'scheduled' && match.status !== 'pending_approval') {
    return false;
  }

  if (policy.registerMode === 'admin') {
    return isMatchAdminRole(actor.role);
  }

  const playsInMatch = isActorParticipantInMatch(actor, match);
  const isAdmin = isMatchAdminRole(actor.role);

  if (!playsInMatch) {
    // Apenas owner/admin podem lançar resultado em jogo de terceiros (commissioner bloqueado)
    return isAdmin && match.status === 'scheduled';
  }

  if (match.status === 'scheduled') {
    return match.roundIsOpen;
  }

  // Envio paralelo (2ª súmula pelo adversário): permitido apenas se quem está enviando for o outro clube
  if (match.status === 'pending_approval') {
    return (
      match.primaryReportSubmittedByClubId !== null &&
      actor.clubId !== null &&
      match.primaryReportSubmittedByClubId !== actor.clubId
    );
  }

  return false;
}

/**
 * Regra: MAT-AUT-01, MAT-RPT-01, MAT-PRZ-01
 * Confirmação de súmula pendente (`pending_approval`):
 * - Em `approvalMode === 'manual'`, apenas `owner`/`admin` (em jogo de terceiros, ou no próprio jogo apenas se o adversário tiver enviado a súmula e não houver outro admin? Não: D1b proíbe auto-homologação da própria súmula — quem enviou a súmula nunca pode confirmá-la!).
 * - Em `approvalMode === 'auto_timed'`, o clube adversário confirma; `owner`/`admin` pode homologar jogo de terceiros (nunca auto-homologar súmula que o próprio clube enviou).
 */
export function canActorConfirmPendingReport(
  policy: FullMatchPolicy,
  actor: MatchPermissionActor,
  match: MatchPermissionTarget,
): boolean {
  if (match.status !== 'pending_approval') {
    return false;
  }

  const playsInMatch = isActorParticipantInMatch(actor, match);
  const isOwnSubmittedReport =
    (actor.clubId !== null &&
      match.primaryReportSubmittedByClubId === actor.clubId) ||
    match.primaryReportSubmittedByUserId === actor.userId;

  // Nunca permitir auto-homologação da própria súmula enviada (A18-02)
  if (isOwnSubmittedReport) {
    return false;
  }

  if (policy.approvalMode === 'manual') {
    // Sob modo manual, confirmação final é exclusiva de owner/admin (e adversário pode apenas concordar/complementar na etapa de revisão)
    if (isMatchAdminRole(actor.role)) {
      return !playsInMatch || match.isDeadlineExpired;
    }
    return false;
  }

  if (playsInMatch) {
    return true;
  }

  return isMatchAdminRole(actor.role);
}

/**
 * Regra: MAT-RPT-01 — "Confirmar e complementar" permitido 1x pelo técnico adversário
 * (inclusive sob `approvalMode === 'manual'`, caso em que devolve para aprovação admin).
 */
export function canActorComplementPendingReport(
  actor: MatchPermissionActor,
  match: MatchPermissionTarget,
): boolean {
  if (match.status !== 'pending_approval' || match.hasComplementSubmitted) {
    return false;
  }
  if (!isActorParticipantInMatch(actor, match)) {
    return false;
  }
  return (
    match.primaryReportSubmittedByClubId !== null &&
    actor.clubId !== null &&
    match.primaryReportSubmittedByClubId !== actor.clubId
  );
}

/**
 * Regra: MAT-RPT-01 (A18-03) — Apenas o clube adversário (nunca o autor da primaryReport)
 * pode abrir conflito contestando a súmula pendente.
 */
export function canActorContestPendingReport(
  actor: MatchPermissionActor,
  match: MatchPermissionTarget,
): boolean {
  if (match.status !== 'pending_approval') {
    return false;
  }
  if (!isActorParticipantInMatch(actor, match)) {
    return false;
  }
  return (
    match.primaryReportSubmittedByClubId !== null &&
    actor.clubId !== null &&
    match.primaryReportSubmittedByClubId !== actor.clubId
  );
}

/**
 * Regra: MAT-WO-01 (D3) — Técnico participante pode solicitar W.O. em qualquer partida
 * de rodada já aberta (exceto sob `registerMode: 'admin'`).
 */
export function canActorRequestWalkover(
  policy: FullMatchPolicy,
  actor: MatchPermissionActor,
  match: MatchPermissionTarget,
): boolean {
  if (match.status !== 'scheduled' || !match.roundIsOpen) {
    return false;
  }
  if (policy.registerMode === 'admin') {
    return false;
  }
  return isActorParticipantInMatch(actor, match);
}

/**
 * Regra: MAT-AUT-01, MAT-WO-01 (D1b, D2b) — Aplicação direta de W.O. oficial é exclusiva
 * de `owner`/`admin` (vedada a `commissioner`) e não possui bypass no próprio jogo antes da expiração.
 */
export function canActorApplyDirectWalkover(
  actor: MatchPermissionActor,
  match: Pick<
    MatchPermissionTarget,
    'homeClubId' | 'awayClubId' | 'status' | 'isDeadlineExpired'
  >,
): boolean {
  if (!isMatchAdminRole(actor.role)) {
    return false;
  }
  if (match.status === 'confirmed') {
    return false;
  }
  const playsInMatch = isActorParticipantInMatch(actor, match);
  if (playsInMatch && !match.isDeadlineExpired && match.status !== 'conflict') {
    return false;
  }
  return true;
}

const COMMISSIONER_ALLOWED_VERDICTS: ReadonlySet<MatchConflictVerdict> =
  new Set([
    'accept_home',
    'accept_away',
    'custom_score',
    'homologate_without_complement',
  ]);

/**
 * Regra: MAT-AUT-01 (A18-02, Decisões D1a e D2b)
 * Avalia elegibilidade de arbitragem de conflito com proteção contra conflito de interesse:
 * - `member` nunca arbitra;
 * - `commissioner` só arbitra quando `conflictResolver === 'admin_or_commissioner'` e fica
 *   restrito a vereditos esportivos (vedado de `wo_home`/`wo_away`/`wo_double`);
 * - Se `commissioner` ou `admin` participa do confronto, é bloqueado automaticamente
 *   (`CONFLICT_OF_INTEREST`), escalando para outro staff neutro;
 * - `owner` envolvido no próprio jogo só destrava quando for o ÚNICO staff da federação
 *   (`neutralArbitratorsCount === 0`), gravando `isSelfArbitration: true` em `audit_log`.
 */
export function evaluateConflictArbitrationEligibility(params: {
  readonly policy: FullMatchPolicy;
  readonly actor: MatchPermissionActor;
  readonly match: Pick<MatchPermissionTarget, 'homeClubId' | 'awayClubId'>;
  readonly conflictScope: MatchConflictScope;
  readonly verdict?: MatchConflictVerdict;
  /** Quantidade de outros membros da federação elegíveis a arbitrar esta disputa que não comandam nenhum dos dois clubes. */
  readonly neutralArbitratorsCount: number;
}): ConflictArbitrationEligibility {
  const {
    policy,
    actor,
    match,
    conflictScope,
    verdict,
    neutralArbitratorsCount,
  } = params;

  const isAdmin = isMatchAdminRole(actor.role);
  const isCommissionerAllowed =
    actor.role === FederationMemberRole.COMMISSIONER &&
    policy.conflictResolver === 'admin_or_commissioner';

  if (!isAdmin && !isCommissionerAllowed) {
    return {
      allowed: false,
      isSelfArbitration: false,
      reasonCode: 'ROLE_FORBIDDEN',
      reasonMessage:
        'Apenas a comissão de arbitragem autorizada pode julgar conflitos nesta federação.',
    };
  }

  // Regra: MAT-AUT-01 (D2b) — comissário restrito a vereditos estritamente esportivos (sem W.O.)
  if (
    verdict !== undefined &&
    actor.role === FederationMemberRole.COMMISSIONER &&
    !COMMISSIONER_ALLOWED_VERDICTS.has(verdict)
  ) {
    return {
      allowed: false,
      isSelfArbitration: false,
      reasonCode: 'COMMISSIONER_WO_FORBIDDEN',
      reasonMessage:
        'Comissários podem aplicar apenas vereditos esportivos; decisões de W.O. são exclusivas de Dono e Administradores.',
    };
  }

  if (
    verdict === 'homologate_without_complement' &&
    conflictScope !== 'layer2'
  ) {
    return {
      allowed: false,
      isSelfArbitration: false,
      reasonCode: 'ROLE_FORBIDDEN',
      reasonMessage:
        'Homologar sem o complemento divergente é permitido apenas em conflitos de Layer 2.',
    };
  }

  const playsInMatch = isActorParticipantInMatch(actor, match);
  if (!playsInMatch) {
    return {
      allowed: true,
      isSelfArbitration: false,
      reasonCode: 'ALLOWED',
    };
  }

  // Regra: MAT-AUT-01 (D1a) — conflito de interesse no próprio jogo
  if (actor.role !== FederationMemberRole.OWNER) {
    return {
      allowed: false,
      isSelfArbitration: false,
      reasonCode: 'CONFLICT_OF_INTEREST',
      reasonMessage:
        'Conflito de interesse: você comanda um dos clubes desta partida e não pode arbitrá-la. Escale para outro membro neutro da comissão.',
    };
  }

  if (neutralArbitratorsCount > 0) {
    return {
      allowed: false,
      isSelfArbitration: false,
      reasonCode: 'CONFLICT_OF_INTEREST',
      reasonMessage:
        'Conflito de interesse: existem outros membros neutros na comissão para arbitrar uma partida do seu próprio clube.',
    };
  }

  // Exceção única: owner é o único árbitro elegível da federação → destrava com marcação auditável de auto-arbitragem
  return {
    allowed: true,
    isSelfArbitration: true,
    reasonCode: 'ALLOWED',
  };
}

export function canActorRectifyMatch(
  actor: MatchPermissionActor,
  seasonStatus: 'draft' | 'active' | 'finished',
): boolean {
  return isMatchAdminRole(actor.role) && seasonStatus === 'active';
}

export function canActorManageRounds(actor: MatchPermissionActor): boolean {
  return isMatchAdminRole(actor.role);
}
