import {
  extractFullMatchPolicy,
  type ContractMatchOutcomeKind,
  type ContractMatchRegistrationMethod,
  type ContractMatchStatus,
  type MatchWalkoverSide,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { MatchConflict } from '../../../domain/entities/match-conflict.entity';
import {
  MatchReport,
  ProposedMatchEventInput,
  ProposedPlayerAppearanceInput,
} from '../../../domain/entities/match-report.entity';
import { MatchRound } from '../../../domain/entities/match-round.entity';
import { Match } from '../../../domain/entities/match.entity';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
} from '../../../domain/repositories/match.repository';
import { compareMatchReportsThreeLayers } from '../../../domain/services/match-comparison.service';
import {
  canActorHomologateDirectlyOnSubmit,
  canActorRequestWalkover,
  canActorSubmitMatchReport,
  isActorParticipantInMatch,
  isMatchAdminRole,
  type MatchPermissionTarget,
} from '../../../domain/services/match-permissions.policy';
import { validateMatchReportSubmission } from '../../../domain/services/match-report-validator.service';
import { isMatchDeadlineExpired } from '../../../domain/services/round-timeline.service';
import {
  MatchActionForbiddenError,
  MatchFederationNotFoundError,
  MatchIdempotencyConflictError,
  MatchNotFoundError,
  MatchReportValidationFailedError,
  MatchSeasonReadOnlyError,
  MatchStatusInvalidError,
  MatchVersionConflictError,
  MatchWalkoverForbiddenError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import {
  buildKnockoutLegContext,
  buildOfficialAppearancesFromProposed,
  buildOfficialEventsFromProposed,
  validatePendingAttachmentsForActor,
} from '../../services/match-context-helper';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

const HOUR_MS = 60 * 60 * 1000;

export interface SubmitMatchReportRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly idempotencyKey: string;
  readonly expectedVersion: number;
  readonly homeScore: number;
  readonly awayScore: number;
  readonly penaltiesHome?: number | null;
  readonly penaltiesAway?: number | null;
  readonly wentToExtraTime?: boolean;
  readonly events?: readonly ProposedMatchEventInput[];
  readonly appearances?: readonly ProposedPlayerAppearanceInput[] | null;
  readonly motmPlayerId?: string | null;
  readonly technicalStats?: JsonObject | null;
  readonly note?: string | null;
  readonly isWalkoverRequest?: boolean;
  readonly walkoverWinnerSide?: MatchWalkoverSide | null;
  readonly method: ContractMatchRegistrationMethod;
  readonly attachmentIds?: readonly string[];
  readonly homologateDirectly?: boolean;
  readonly ipAddress?: string | null;
}

export interface SubmitMatchReportResponse {
  readonly idempotentHit: boolean;
  readonly matchId: string;
  readonly reportId: string;
  readonly status: ContractMatchStatus;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly autoApprovalAt: string | null;
  readonly conflictId: string | null;
  readonly version: number;
  readonly irregularSuspendedPlayerIds: string[];
}

/**
 * Regra: MAT-RPT-01, MAT-EVT-01, MAT-PRZ-01, MAT-WO-01, MAT-AUT-01, T04-06, T04-09
 * Submissão de súmula (primária, paralela com comparação 3 camadas, pedido de W.O. ou homologação admin).
 */
@Injectable()
export class SubmitMatchReportUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: SubmitMatchReportRequest,
  ): Promise<SubmitMatchReportResponse> {
    const idempotencyKey = request.idempotencyKey.trim();
    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    let matchForTimer: Match | null = null;
    let nextRoundToSchedule: MatchRound | null = null;

    const response =
      await this.transactionManager.execute<SubmitMatchReportResponse>(
        async () => {
          // Idempotência escopada por tenant (`@@unique([federationId, idempotencyKey])`)
          const existingReport =
            await this.matchRepository.findReportByIdempotencyKey(
              request.federationId,
              idempotencyKey,
            );
          if (existingReport) {
            // Regra: consistencia-e-concorrencia — valida matchId, autor e payload base no replay de idempotência
            const sameAuthor =
              existingReport.submittedByUserId === request.actorUserId;
            const samePayload =
              existingReport.homeScore === request.homeScore &&
              existingReport.awayScore === request.awayScore &&
              existingReport.penaltiesHome ===
                (request.penaltiesHome ?? null) &&
              existingReport.penaltiesAway ===
                (request.penaltiesAway ?? null) &&
              existingReport.isWalkoverRequest ===
                (request.isWalkoverRequest === true);
            if (
              existingReport.matchId !== request.matchId ||
              !sameAuthor ||
              !samePayload
            ) {
              throw new MatchIdempotencyConflictError(idempotencyKey);
            }
            const currentMatch = await this.matchRepository.findById(
              request.federationId,
              request.matchId,
            );
            if (!currentMatch) {
              throw new MatchNotFoundError(request.matchId);
            }
            const openConflict = await this.conflictRepository.findOpenByMatch(
              request.federationId,
              request.matchId,
            );
            return {
              idempotentHit: true,
              matchId: currentMatch.id,
              reportId: existingReport.id,
              status: currentMatch.status,
              outcomeKind: currentMatch.outcomeKind,
              autoApprovalAt:
                currentMatch.autoApprovalAt?.toISOString() ?? null,
              conflictId: openConflict?.id ?? null,
              version: currentMatch.version,
              irregularSuspendedPlayerIds: [],
            };
          }

          const match = await this.matchRepository.lockMatchForUpdate(
            request.federationId,
            request.matchId,
          );
          if (!match) {
            throw new MatchNotFoundError(request.matchId);
          }
          if (match.version !== request.expectedVersion) {
            throw new MatchVersionConflictError();
          }
          if (
            match.status !== 'scheduled' &&
            match.status !== 'pending_approval'
          ) {
            throw new MatchStatusInvalidError(
              'Esta partida não aceita mais envio de súmula no status atual.',
              { status: match.status },
            );
          }

          const [
            seasons,
            competitions,
            clubs,
            round,
            existingReports,
            roster,
            tiesMap,
            tieMatches,
          ] = await Promise.all([
            this.federationReadPort.listSeasonsByFederation(
              request.federationId,
            ),
            this.federationReadPort.listSeasonCompetitions(
              request.federationId,
              match.seasonId,
            ),
            this.federationReadPort.listSeasonClubs(
              request.federationId,
              match.seasonId,
            ),
            match.competitionRoundId
              ? this.roundRepository.findById(
                  request.federationId,
                  match.competitionRoundId,
                )
              : Promise.resolve(null),
            this.matchRepository.findReportsByMatch(
              request.federationId,
              match.id,
            ),
            this.federationReadPort.listSeasonClubPlayers(
              request.federationId,
              match.seasonId,
              [match.homeClubId, match.awayClubId],
            ),
            this.federationReadPort.listKnockoutTiesBySeason(
              request.federationId,
              match.seasonId,
            ),
            match.knockoutTieId
              ? this.matchRepository.listByKnockoutTie(
                  request.federationId,
                  match.knockoutTieId,
                )
              : Promise.resolve([]),
          ]);

          const season = seasons.find((s) => s.id === match.seasonId);
          if (!season || season.status !== 'active') {
            throw new MatchSeasonReadOnlyError();
          }

          const competition = competitions.find(
            (c) => c.id === match.competitionId,
          );
          if (!competition) {
            throw new MatchNotFoundError(request.matchId);
          }

          const policy = extractFullMatchPolicy(
            season.operationsConfig,
            season.financesConfig,
            { economyModel: fedMeta.economyModel },
          );

          const now = this.clock.now();
          const primaryReport =
            existingReports.find((r) => r.reportRole === 'primary') ?? null;
          const hasSecondaryOrComplement =
            match.complementSubmittedAt !== null ||
            existingReports.some(
              (r) =>
                r.reportRole === 'complement' || r.reportRole === 'counter',
            );
          const deadlineExpired = isMatchDeadlineExpired(round, now);
          const roundIsOpen = round === null || round.isOpenForPlay;

          if (match.status === 'pending_approval' && hasSecondaryOrComplement) {
            throw new MatchStatusInvalidError(
              'Esta partida já possui uma segunda súmula ou complemento pendente de confirmação.',
            );
          }

          const actor = {
            userId: request.actorUserId,
            role: request.actorRole,
            clubId: request.actorClubId,
          };
          const target: MatchPermissionTarget = {
            homeClubId: match.homeClubId,
            awayClubId: match.awayClubId,
            status: match.status,
            isKnockout: match.isKnockout,
            roundIsOpen,
            isDeadlineExpired: deadlineExpired,
            primaryReportSubmittedByClubId:
              primaryReport?.submittedByClubId ?? null,
            primaryReportSubmittedByUserId:
              primaryReport?.submittedByUserId ?? null,
            hasComplementSubmitted: match.complementSubmittedAt !== null,
          };

          const isWoRequest = request.isWalkoverRequest === true;
          if (isWoRequest) {
            if (!canActorRequestWalkover(policy, actor, target)) {
              throw new MatchWalkoverForbiddenError(
                'Você não tem permissão para solicitar W.O. nesta partida no momento.',
              );
            }
          } else if (!canActorSubmitMatchReport(policy, actor, target)) {
            throw new MatchActionForbiddenError(
              'Você não tem permissão para registrar súmula nesta partida.',
            );
          }

          // Validação de homologação direta administrativa (`MAT-AUT-01`, D1b)
          const wantsDirectHomologation =
            request.homologateDirectly === true ||
            policy.registerMode === 'admin';
          if (wantsDirectHomologation) {
            if (isWoRequest) {
              throw new MatchWalkoverForbiddenError(
                'Use a ação administrativa oficial de W.O. para aplicar W.O. direto.',
              );
            }
            if (!canActorHomologateDirectlyOnSubmit(policy, actor, target)) {
              throw new MatchActionForbiddenError(
                'Homologação direta não é permitida neste cenário (no próprio jogo, siga o fluxo de confirmação do adversário).',
              );
            }
          }

          // Validação dos prints pendentes informados em `attachmentIds`
          const pendingAttachments = await validatePendingAttachmentsForActor({
            matchRepository: this.matchRepository,
            federationId: request.federationId,
            matchId: match.id,
            actorUserId: request.actorUserId,
            attachmentIds: request.attachmentIds ?? [],
          });

          const homeRosterIds = new Set(
            roster
              .filter((p) => p.clubId === match.homeClubId)
              .map((p) => p.playerId),
          );
          const awayRosterIds = new Set(
            roster
              .filter((p) => p.clubId === match.awayClubId)
              .map((p) => p.playerId),
          );

          const knockoutContext = buildKnockoutLegContext({
            match,
            tie: match.knockoutTieId
              ? (tiesMap.get(match.knockoutTieId) ?? null)
              : null,
            tieMatches,
          });

          // Regra: MAT-AUT-01 — comissário jogando pelo próprio clube segue exatamente a mesma exigência de print que member
          const requireProofForActor =
            !wantsDirectHomologation &&
            (isActorParticipantInMatch(actor, match) ||
              !isMatchAdminRole(actor.role));

          const validation = validateMatchReportSubmission({
            policy,
            homeClubId: match.homeClubId,
            awayClubId: match.awayClubId,
            homeScore: request.homeScore,
            awayScore: request.awayScore,
            penaltiesHome: request.penaltiesHome ?? null,
            penaltiesAway: request.penaltiesAway ?? null,
            wentToExtraTime: request.wentToExtraTime ?? false,
            isWalkoverRequest: isWoRequest,
            walkoverWinnerSide: request.walkoverWinnerSide ?? null,
            proposedEvents: request.events ?? [],
            proposedAppearances: request.appearances ?? null,
            motmPlayerId: request.motmPlayerId ?? null,
            hasTechnicalStats:
              request.technicalStats !== undefined &&
              request.technicalStats !== null &&
              Object.keys(request.technicalStats).length > 0,
            linkedAttachmentScreenTypes: pendingAttachments.map(
              (a) => a.screenType,
            ),
            requireProofForActor,
            homeRosterPlayerIds: homeRosterIds,
            awayRosterPlayerIds: awayRosterIds,
            knockoutContext,
          });

          if (!validation.valid) {
            throw new MatchReportValidationFailedError(
              validation.issues[0]?.message ??
                'Dados inválidos na súmula enviada.',
              { issues: validation.issues },
            );
          }

          // Regra: MAT-RPT-01 / MAT-AUT-01 — modo `registerMode === 'winner'`: apenas o vencedor (ou qualquer um em empate) envia a súmula inicial
          if (
            policy.registerMode === 'winner' &&
            !isWoRequest &&
            !(match.status === 'pending_approval' && primaryReport !== null) &&
            !wantsDirectHomologation &&
            isActorParticipantInMatch(actor, match)
          ) {
            const pHome = request.penaltiesHome ?? null;
            const pAway = request.penaltiesAway ?? null;
            let winnerClubId: string | null = null;
            if (request.homeScore > request.awayScore) {
              winnerClubId = match.homeClubId;
            } else if (request.awayScore > request.homeScore) {
              winnerClubId = match.awayClubId;
            } else if (pHome !== null && pAway !== null && pHome !== pAway) {
              winnerClubId =
                pHome > pAway ? match.homeClubId : match.awayClubId;
            }
            if (winnerClubId !== null && actor.clubId !== winnerClubId) {
              throw new MatchActionForbiddenError(
                'Nesta federação (modo "Apenas Vencedor"), somente o clube vencedor pode enviar a súmula inicial.',
              );
            }
          }

          const isParallelSubmission =
            match.status === 'pending_approval' && primaryReport !== null;

          // Quando envio paralelo, compara antecipadamente para persistir Layer 2 unilateral como `complement` (sem perda de dados!)
          const draftSecondaryReport = new MatchReport(
            {
              federationId: request.federationId,
              seasonId: season.id,
              matchId: match.id,
              submittedByUserId: request.actorUserId,
              submittedByClubId: isActorParticipantInMatch(actor, match)
                ? actor.clubId
                : null,
              reportRole: isParallelSubmission ? 'counter' : 'primary',
              homeScore: request.homeScore,
              awayScore: request.awayScore,
              penaltiesHome: request.penaltiesHome ?? null,
              penaltiesAway: request.penaltiesAway ?? null,
              proposedEvents: validation.normalizedEvents,
              proposedAppearances: request.appearances ?? null,
              motmPlayerId: isWoRequest ? null : (request.motmPlayerId ?? null),
              technicalStatsJson: isWoRequest
                ? null
                : (request.technicalStats ?? null),
              note: request.note ?? null,
              isWalkoverRequest: isWoRequest,
              walkoverWinnerSide: isWoRequest
                ? (request.walkoverWinnerSide ?? null)
                : null,
              method: request.method ?? 'manual',
              idempotencyKey,
              submittedAt: now,
              createdAt: now,
            },
            this.random.uuid(),
          );

          const preComparison =
            isParallelSubmission && primaryReport
              ? compareMatchReportsThreeLayers({
                  policy,
                  primary: primaryReport,
                  secondary: draftSecondaryReport,
                })
              : null;

          const isOneSidedLayer2Parallel =
            preComparison?.verdict === 'layer2_one_sided_pending';

          const newReport =
            isOneSidedLayer2Parallel && preComparison && primaryReport
              ? new MatchReport(
                  {
                    federationId: request.federationId,
                    seasonId: season.id,
                    matchId: match.id,
                    submittedByUserId: request.actorUserId,
                    submittedByClubId: isActorParticipantInMatch(actor, match)
                      ? actor.clubId
                      : null,
                    reportRole: 'complement',
                    homeScore: primaryReport.homeScore,
                    awayScore: primaryReport.awayScore,
                    penaltiesHome: primaryReport.penaltiesHome,
                    penaltiesAway: primaryReport.penaltiesAway,
                    proposedEvents: preComparison.mergedEvents,
                    proposedAppearances: preComparison.mergedAppearances,
                    motmPlayerId: preComparison.mergedMotmPlayerId,
                    technicalStatsJson: preComparison.mergedTechnicalStats,
                    note: request.note ?? null,
                    isWalkoverRequest: false,
                    walkoverWinnerSide: null,
                    method: request.method ?? 'manual',
                    idempotencyKey,
                    submittedAt: now,
                    createdAt: now,
                  },
                  draftSecondaryReport.id,
                )
              : draftSecondaryReport;

          await this.matchRepository.createReport(newReport);

          if (pendingAttachments.length > 0) {
            await this.matchRepository.linkAttachmentsToReport({
              federationId: request.federationId,
              matchId: match.id,
              reportId: newReport.id,
              attachmentIds: pendingAttachments.map((a) => a.id),
              updatedAt: now,
            });
          }

          const clubsById = new Map(clubs.map((c) => [c.id, c]));

          // Caso 1: Homologação direta administrativa (terceiros / registerMode=admin / expirado)
          if (wantsDirectHomologation && !isParallelSubmission) {
            const confirmed = match.withUpdate({
              homeScore: newReport.homeScore,
              awayScore: newReport.awayScore,
              penaltiesHome: newReport.penaltiesHome,
              penaltiesAway: newReport.penaltiesAway,
              outcomeKind: validation.derivedOutcomeKind,
              status: 'confirmed',
              registrationMethod: newReport.method,
              autoApprovalAt: null,
              confirmedAt: now,
              motmPlayerId: newReport.motmPlayerId,
              technicalStatsJson: newReport.technicalStatsJson,
              updatedAt: now,
            });
            const saved = await this.matchRepository.saveWithOptimisticLock(
              confirmed,
              match.version,
            );
            if (!saved) throw new MatchVersionConflictError();

            const officialEvents = buildOfficialEventsFromProposed({
              federationId: request.federationId,
              seasonId: season.id,
              matchId: match.id,
              proposedEvents: validation.normalizedEvents,
              now,
              generateId: () => this.random.uuid(),
            });
            await this.matchRepository.replaceEventsForMatch(
              request.federationId,
              match.id,
              officialEvents,
            );

            const officialAppearances = buildOfficialAppearancesFromProposed({
              federationId: request.federationId,
              seasonId: season.id,
              matchId: match.id,
              proposedAppearances: newReport.proposedAppearances,
              motmPlayerId: newReport.motmPlayerId,
              now,
              generateId: () => this.random.uuid(),
            });
            await this.matchRepository.replaceAppearancesForMatch(
              request.federationId,
              match.id,
              officialAppearances,
            );

            const effects =
              await this.orchestrator.applyConfirmedMatchEffectsInTx({
                federationId: request.federationId,
                season,
                competition,
                policy,
                match: confirmed,
                events: officialEvents,
                appearances: officialAppearances,
                clubsById,
                settlementRevision: 1,
                actorUserId: request.actorUserId,
                actorRole: request.actorRole,
                ipAddress: request.ipAddress ?? null,
              });
            nextRoundToSchedule = effects.nextRoundOpened;
            matchForTimer = confirmed;

            await this.recordAuditLogUseCase.execute({
              federationId: request.federationId,
              actorUserId: request.actorUserId,
              actorRole: request.actorRole,
              action: 'MATCH_CONFIRMED',
              entityType: 'Match',
              entityId: match.id,
              after: {
                mode: 'admin_direct',
                homeScore: confirmed.homeScore,
                awayScore: confirmed.awayScore,
                outcomeKind: confirmed.outcomeKind,
              },
              ipAddress: request.ipAddress ?? null,
            });

            return {
              idempotentHit: false,
              matchId: confirmed.id,
              reportId: newReport.id,
              status: confirmed.status,
              outcomeKind: confirmed.outcomeKind,
              autoApprovalAt: null,
              conflictId: null,
              version: confirmed.version,
              irregularSuspendedPlayerIds: effects.irregularSuspendedPlayerIds,
            };
          }

          // Caso 2: Envio paralelo pelo adversário → Comparação formal em 3 camadas (`MAT-RPT-01`)
          if (isParallelSubmission) {
            const comparison =
              preComparison ??
              compareMatchReportsThreeLayers({
                policy,
                primary: primaryReport,
                secondary: newReport,
              });

            if (
              comparison.verdict === 'conflict_layer1' ||
              comparison.verdict === 'conflict_layer2'
            ) {
              const homeReportId =
                primaryReport.submittedByClubId === match.homeClubId
                  ? primaryReport.id
                  : newReport.submittedByClubId === match.homeClubId
                    ? newReport.id
                    : null;
              const awayReportId =
                primaryReport.submittedByClubId === match.awayClubId
                  ? primaryReport.id
                  : newReport.submittedByClubId === match.awayClubId
                    ? newReport.id
                    : null;

              const conflict = new MatchConflict(
                {
                  federationId: request.federationId,
                  seasonId: season.id,
                  matchId: match.id,
                  scope: comparison.conflictScope ?? 'layer1',
                  homeReportId,
                  awayReportId,
                  openedByUserId: request.actorUserId,
                  openedByClubId: actor.clubId,
                  reason:
                    request.note?.trim() ||
                    'Divergência detectada entre as súmulas enviadas pelos clubes.',
                  discrepancies: comparison.discrepancies,
                  status: 'open',
                  openedAt: now,
                  createdAt: now,
                  updatedAt: now,
                },
                this.random.uuid(),
              );
              await this.conflictRepository.create(conflict);

              const conflictMatch = match.withUpdate({
                status: 'conflict',
                autoApprovalAt: null,
                updatedAt: now,
              });
              const saved = await this.matchRepository.saveWithOptimisticLock(
                conflictMatch,
                match.version,
              );
              if (!saved) throw new MatchVersionConflictError();
              matchForTimer = conflictMatch;

              return {
                idempotentHit: false,
                matchId: conflictMatch.id,
                reportId: newReport.id,
                status: 'conflict',
                outcomeKind: conflictMatch.outcomeKind,
                autoApprovalAt: null,
                conflictId: conflict.id,
                version: conflictMatch.version,
                irregularSuspendedPlayerIds: [],
              };
            }

            // Concordância exata com `autoConfirmMatchingScore === true` (somente `auto_timed`) → Homologa imediatamente!
            if (
              comparison.verdict === 'exact_match' &&
              policy.approvalMode === 'auto_timed' &&
              policy.autoConfirmMatchingScore
            ) {
              const confirmed = match.withUpdate({
                homeScore: primaryReport.homeScore,
                awayScore: primaryReport.awayScore,
                penaltiesHome: primaryReport.penaltiesHome,
                penaltiesAway: primaryReport.penaltiesAway,
                outcomeKind: validation.derivedOutcomeKind,
                status: 'confirmed',
                registrationMethod: primaryReport.method,
                autoApprovalAt: null,
                confirmedAt: now,
                motmPlayerId: comparison.mergedMotmPlayerId,
                technicalStatsJson: comparison.mergedTechnicalStats,
                updatedAt: now,
              });
              const saved = await this.matchRepository.saveWithOptimisticLock(
                confirmed,
                match.version,
              );
              if (!saved) throw new MatchVersionConflictError();

              const officialEvents = buildOfficialEventsFromProposed({
                federationId: request.federationId,
                seasonId: season.id,
                matchId: match.id,
                proposedEvents: comparison.mergedEvents,
                now,
                generateId: () => this.random.uuid(),
              });
              await this.matchRepository.replaceEventsForMatch(
                request.federationId,
                match.id,
                officialEvents,
              );

              const officialAppearances = buildOfficialAppearancesFromProposed({
                federationId: request.federationId,
                seasonId: season.id,
                matchId: match.id,
                proposedAppearances: comparison.mergedAppearances,
                motmPlayerId: comparison.mergedMotmPlayerId,
                now,
                generateId: () => this.random.uuid(),
              });
              await this.matchRepository.replaceAppearancesForMatch(
                request.federationId,
                match.id,
                officialAppearances,
              );

              const effects =
                await this.orchestrator.applyConfirmedMatchEffectsInTx({
                  federationId: request.federationId,
                  season,
                  competition,
                  policy,
                  match: confirmed,
                  events: officialEvents,
                  appearances: officialAppearances,
                  clubsById,
                  settlementRevision: 1,
                  actorUserId: request.actorUserId,
                  actorRole: request.actorRole,
                  ipAddress: request.ipAddress ?? null,
                });
              nextRoundToSchedule = effects.nextRoundOpened;
              matchForTimer = confirmed;

              return {
                idempotentHit: false,
                matchId: confirmed.id,
                reportId: newReport.id,
                status: 'confirmed',
                outcomeKind: confirmed.outcomeKind,
                autoApprovalAt: null,
                conflictId: null,
                version: confirmed.version,
                irregularSuspendedPlayerIds:
                  effects.irregularSuspendedPlayerIds,
              };
            }

            // Concordância com `approvalMode === 'manual'`, `autoConfirmMatchingScore === false` ou Layer 2 unilateral → mantém `pending_approval` SEM abrir conflito falso (A18-03)!
            const autoApprovalAt =
              policy.approvalMode === 'auto_timed'
                ? new Date(now.getTime() + policy.autoApprovalHours * HOUR_MS)
                : null;
            const pendingMatch = match.withUpdate({
              status: 'pending_approval',
              autoApprovalAt,
              ...(isOneSidedLayer2Parallel
                ? {
                    complementSubmittedAt: now,
                    complementSubmittedByUserId: request.actorUserId,
                  }
                : {}),
              motmPlayerId: comparison.mergedMotmPlayerId,
              technicalStatsJson: comparison.mergedTechnicalStats,
              updatedAt: now,
            });
            const saved = await this.matchRepository.saveWithOptimisticLock(
              pendingMatch,
              match.version,
            );
            if (!saved) throw new MatchVersionConflictError();
            matchForTimer = pendingMatch;

            return {
              idempotentHit: false,
              matchId: pendingMatch.id,
              reportId: newReport.id,
              status: 'pending_approval',
              outcomeKind: pendingMatch.outcomeKind,
              autoApprovalAt: autoApprovalAt?.toISOString() ?? null,
              conflictId: null,
              version: pendingMatch.version,
              irregularSuspendedPlayerIds: [],
            };
          }

          // Caso 3: Submissão primária normal (ou pedido de W.O.) → entra em `pending_approval`
          // Regra: MAT-PRZ-01 — nunca auto-homologa unilateralmente; em `manual`, `autoApprovalAt = null`
          const autoApprovalAt =
            policy.approvalMode === 'auto_timed'
              ? new Date(now.getTime() + policy.autoApprovalHours * HOUR_MS)
              : null;

          const pendingMatch = match.withUpdate({
            homeScore: newReport.homeScore,
            awayScore: newReport.awayScore,
            penaltiesHome: newReport.penaltiesHome,
            penaltiesAway: newReport.penaltiesAway,
            outcomeKind: validation.derivedOutcomeKind,
            status: 'pending_approval',
            registrationMethod: newReport.method,
            autoApprovalAt,
            motmPlayerId: newReport.motmPlayerId,
            technicalStatsJson: newReport.technicalStatsJson,
            updatedAt: now,
          });
          const saved = await this.matchRepository.saveWithOptimisticLock(
            pendingMatch,
            match.version,
          );
          if (!saved) throw new MatchVersionConflictError();
          matchForTimer = pendingMatch;

          return {
            idempotentHit: false,
            matchId: pendingMatch.id,
            reportId: newReport.id,
            status: 'pending_approval',
            outcomeKind: pendingMatch.outcomeKind,
            autoApprovalAt: autoApprovalAt?.toISOString() ?? null,
            conflictId: null,
            version: pendingMatch.version,
            irregularSuspendedPlayerIds: [],
          };
        },
      );

    if (!response.idempotentHit) {
      if (matchForTimer) {
        await this.orchestrator.scheduleMatchAutoApprovalPostCommit(
          matchForTimer,
        );
      }
      if (nextRoundToSchedule) {
        await this.orchestrator.scheduleRoundTimersPostCommit(
          nextRoundToSchedule,
        );
      }
    }

    return response;
  }
}
