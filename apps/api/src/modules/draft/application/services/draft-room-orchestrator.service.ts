import { createHash } from 'crypto';
import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  CONTRACT_OPENING_BID_MODES,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MAX_OVR,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OVR,
  type ContractOpeningBidMode,
  type OvrReferenceValueTier,
} from '@repo/contracts';
import {
  MAX_DRAFT_SEED_LENGTH,
  MAX_OPENING_BID_OVR_PERCENT,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_SQUAD_PLAYERS,
  advanceOpeningAuctionSchedule as advanceOpeningAuctionScheduleCore,
  checkInitialDraftSetupFeasibility,
  computeDraftSnapshotFingerprint,
  getTotalTargetPlayers,
  resolveDraftPositionCategory,
  selectAutoPickCandidate,
  simulateBalancedDraft,
  validateAuctionNomination,
  validateDraftPick,
  validateOpeningAuctionBid,
  type DraftOpeningAuctionLot,
  type DraftPickRecord,
  type DraftRoomAuditAction,
  type DraftRoomState,
  type DraftSimulationResult,
  type DraftTurnSlot,
  type PositionCategory,
} from '@repo/draft-core';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { PostLedgerEntriesUseCase } from 'src/modules/finance/application/use-cases/post-ledger-entries/post-ledger-entries.use-case';
import { OutboxRelayService } from 'src/modules/outbox/application/services/outbox-relay.service';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import {
  InitializeClubSquadGamePlanItem,
  InitializeClubSquadGamePlansUseCase,
} from 'src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ApplicationError } from 'src/shared/domain/errors/application.error';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  parseSharedOvrSalaryTiers,
  resolveSharedSalaryPerRoundByOverall,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/pes6/pes6-squad.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { DraftSession } from '../../domain/entities/draft-session.entity';
import {
  DRAFT_DEFAULT_EVENTS_LIMIT,
  DRAFT_MAX_EVENTS_LIMIT,
  DRAFT_MAX_SHORTLIST_LENGTH,
  DRAFT_REALTIME_NAMESPACE,
  DraftPickOrigin,
  DraftSessionMode,
  buildDraftRealtimeRoomKey,
  canUserActForDraftClub,
  canUserControlDraftRoom,
} from '../../domain/enums/draft.enum';
import {
  DraftAuctionBidPersistedRecord,
  DraftAuctionLotPersistedRecord,
  DraftPickPersistedRecord,
  DraftRoomRepository,
} from '../../domain/repositories/draft-room.repository';
import {
  DraftClubBudgetDeltaWireDto,
  DraftDryRunResponseDto,
  DraftRoomEventsResponseDto,
  DraftRoomRealtimeDeltaWireDto,
  DraftRoomResponseDto,
} from '../dtos/draft-wire.dto';
import {
  DraftAuctionBudgetInfeasibleError,
  DraftAuctionLotNotFoundError,
  DraftClubActionForbiddenError,
  DraftClubDrawPendingError,
  DraftConflictError,
  DraftFederationNotFoundError,
  DraftIdempotencyConflictError,
  DraftInvalidStateError,
  DraftRoomControlForbiddenError,
  DraftRuleValidationError,
  DraftSeasonNotFoundError,
  DraftVacantClubBidForbiddenError,
  DraftVacantClubsNotAllowedError,
} from '../errors/draft.errors';
import {
  AssignDraftedClubPlayerInput,
  DraftFederationContext,
  DraftFederationContextPort,
} from '../ports/draft-federation-context.port';
import { DraftTimerScheduler } from '../ports/draft-timer-scheduler.port';
import { DraftStateAssemblerService } from './draft-state-assembler.service';

export interface DraftActorContext {
  federationId: string;
  seasonId?: string;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
}

export interface UpdateLobbyAuctionConfigInput extends DraftActorContext {
  openingBidMode?: ContractOpeningBidMode;
  fixedOpeningBid?: number;
  openingBidOvrPercent?: number;
  minBidIncrement?: number;
  auctionLotTimerSeconds?: number;
  auctionAntiSnipingWindowSec?: number;
  auctionAntiSnipingExtensionSec?: number;
  ovrReferenceValueEnabled?: boolean;
  ovrReferenceValueTiers?: Array<{
    id?: string;
    minOverall: number;
    maxOverall: number;
    referenceValue: number;
  }>;
  clubBudgetAdjustments?: Array<{
    clubId: string;
    targetBudget: number;
  }>;
}

const HEX_ALPHABET = '0123456789abcdef';
const DRAFT_SERVER_NONCE_HEX_LENGTH = 32;
const DRAFT_TIMER_SWEEP_INTERVAL_MS = 10_000;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\x00-\x1f\x7f]/;

// Regra: DRF-CFG-01 (A14-05, Invariante #7) — entropia 128-bit injetada via Random (determinística em testes)
function generateDraftServerNonce(random: Random): string {
  let nonce = '';
  for (let i = 0; i < DRAFT_SERVER_NONCE_HEX_LENGTH; i += 1) {
    nonce += HEX_ALPHABET[random.nextInt(0, 15)];
  }
  return nonce;
}

function normalizeOptionalSeedTag(rawTag?: string | null): string | null {
  if (rawTag === undefined || rawTag === null) return null;
  const trimmed = rawTag.trim();
  if (trimmed.length === 0) return null;
  if (
    trimmed.length > MAX_DRAFT_SEED_LENGTH ||
    CONTROL_CHAR_PATTERN.test(trimmed)
  ) {
    throw new DraftInvalidStateError(
      'INVALID_DRAFT_SEED_TAG',
      `A tag opcional do sorteio deve ter no máximo ${MAX_DRAFT_SEED_LENGTH} caracteres válidos.`,
      'BAD_INPUT',
    );
  }
  return trimmed;
}

// Regra: DRF-CFG-01 (A14-05) — combina tag opcional + serverNonce CSPRNG via SHA-256
// impedindo pré-simulação maliciosa (seed cherry-picking) no balanced_auto pós-deploy
function deriveAuditableBalancedSeed(
  tagOrBase: string,
  serverNonce: string,
): string {
  const digest = createHash('sha256')
    .update(`${tagOrBase}:${serverNonce}`)
    .digest('hex')
    .slice(0, 32)
    .toUpperCase();
  return `BAL-${digest}`;
}

type PostCommitTimerEffect =
  | { kind: 'none' }
  | { kind: 'cancel'; sessionId: string }
  | {
      kind: 'turn_timeout';
      federationId: string;
      seasonId: string;
      sessionId: string;
      slotIndex: number;
      runAt: Date;
      correlationId?: string;
    }
  | {
      kind: 'auction_lot_close';
      federationId: string;
      seasonId: string;
      sessionId: string;
      lotId: string;
      lotVersion: number;
      runAt: Date;
      correlationId?: string;
    };

/**
 * Gera chave idempotente compacta (<= 58 chars) para o ledger financeiro (`FIN-LED-04`),
 * garantindo compatibilidade com o teto de 160 caracteres mesmo quando o cliente envia
 * uma `idempotencyKey` no limite máximo de 160 caracteres.
 */
function buildCompactLedgerIdempotencyKey(
  prefix: 'draft:eh' | 'draft:er' | 'draft:la',
  sessionId: string,
  callerKey: string,
): string {
  const digest = createHash('sha256')
    .update(`${sessionId}:${callerKey}`)
    .digest('hex')
    .slice(0, 48);
  return `${prefix}:${digest}`;
}

function mapActorRoleToLedgerRole(
  role: FederationMemberRole | 'system',
): 'owner' | 'admin' | 'commissioner' | 'member' | 'system' {
  if (role === 'system') return 'system';
  return role;
}

function advanceTurnSchedule(params: {
  schedule: readonly DraftTurnSlot[];
  completedSlotIndex: number;
  slotStatus: 'picked' | 'skipped';
  pickId: string | null;
  pickTimerSeconds: number;
  now: Date;
}): {
  nextSchedule: DraftTurnSlot[];
  nextSlotIndex: number;
  isCompleted: boolean;
  turnStartedAt: Date | null;
  turnEndsAt: Date | null;
} {
  const nextSchedule = params.schedule.map((slot) => ({ ...slot }));
  if (nextSchedule[params.completedSlotIndex]) {
    nextSchedule[params.completedSlotIndex] = {
      ...nextSchedule[params.completedSlotIndex],
      status: params.slotStatus,
      pickId: params.pickId,
    };
  }

  let nextIdx = -1;
  for (let i = params.completedSlotIndex + 1; i < nextSchedule.length; i += 1) {
    if (nextSchedule[i].status === 'pending') {
      nextIdx = i;
      break;
    }
  }

  if (nextIdx === -1) {
    return {
      nextSchedule,
      nextSlotIndex: nextSchedule.length,
      isCompleted: true,
      turnStartedAt: null,
      turnEndsAt: null,
    };
  }

  nextSchedule[nextIdx] = {
    ...nextSchedule[nextIdx],
    status: 'active',
  };

  return {
    nextSchedule,
    nextSlotIndex: nextIdx,
    isCompleted: false,
    turnStartedAt: params.now,
    turnEndsAt: new Date(params.now.getTime() + params.pickTimerSeconds * 1000),
  };
}

/**
 * Regra: DRF-QUO-01, DRF-VIA-01, AUC-LIQ-02 — avanço canônico do cronograma de nomeações
 * no modo `opening_auction` (espelhando 1:1 `settleOpeningAuctionLot` do `@repo/draft-core`).
 * Como qualquer clube pode arrematar atletas nomeados por terceiros, clubes que atingem a cota
 * total têm seus slots futuros pulados e clubes ainda incompletos recebem rodadas extras de
 * nomeação até que todos fechem o elenco (ou a pool acabe).
 */
function advanceOpeningAuctionSchedule(params: {
  schedule: readonly DraftTurnSlot[];
  completedSlotIndex: number;
  pickId: string | null;
  slotStatus?: 'picked' | 'skipped';
  clubOrder: readonly string[];
  targetSquadSize: number;
  picksCountByClub: ReadonlyMap<string, number>;
  remainingPoolCount: number;
  pickTimerSeconds: number;
  now: Date;
}): {
  nextSchedule: DraftTurnSlot[];
  nextSlotIndex: number;
  isCompleted: boolean;
  turnStartedAt: Date | null;
  turnEndsAt: Date | null;
} {
  // Regra: A14-16 — delega à função pura única em @repo/draft-core
  const core = advanceOpeningAuctionScheduleCore({
    schedule: params.schedule,
    completedSlotIndex: params.completedSlotIndex,
    pickId: params.pickId,
    slotStatus: params.slotStatus,
    clubOrder: params.clubOrder,
    targetSquadSize: params.targetSquadSize,
    picksCountByClub: params.picksCountByClub,
    remainingPoolCount: params.remainingPoolCount,
  });

  if (core.isCompleted) {
    return {
      ...core,
      turnStartedAt: null,
      turnEndsAt: null,
    };
  }

  return {
    ...core,
    turnStartedAt: params.now,
    turnEndsAt: new Date(params.now.getTime() + params.pickTimerSeconds * 1000),
  };
}

/**
 * Orquestrador transacional autoritativo da Sala de Draft.
 * Regras: DRF-CFG-01, DRF-VAL-01..02, DRF-QUO-01, DRF-OVR-01, DRF-VIA-01..02,
 * DRF-FIN-01, DRF-TMO-01, DRF-AUD-01, DRF-AUT-01, FED-MEM-08,
 * AUC-AUT-01, AUC-BID-01..05, AUC-CON-01, AUC-SNP-01, AUC-LIQ-01..02, AUC-RT-01,
 * FIN-ESC-01, FIN-SAL-01, SQD-TAC-01.
 */
@Injectable()
export class DraftRoomOrchestratorService
  implements OnModuleInit, BeforeApplicationShutdown, OnModuleDestroy
{
  private readonly logger = new Logger(DraftRoomOrchestratorService.name);
  private sweepTimer: ReturnType<typeof setInterval> | null = null;
  private isSweeping = false;
  private shuttingDown = false;

  constructor(
    private readonly contextPort: DraftFederationContextPort,
    private readonly draftRepo: DraftRoomRepository,
    private readonly assembler: DraftStateAssemblerService,
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
    private readonly initSquadGamePlansUseCase: InitializeClubSquadGamePlansUseCase,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly outboxRelayService: OutboxRelayService,
    private readonly realtimePublisher: RealtimePublisher,
    private readonly draftTimerScheduler: DraftTimerScheduler,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
    @Optional()
    private readonly envConfig?: EnvConfig,
  ) {}

  onModuleInit(): void {
    // Regra: AUC-RT-01 — broadcast Socket.IO disparado exclusivamente pós-commit via OutboxRelayService
    this.outboxRelayService.registerHandler('DraftRoomUpdated', (event) => {
      const payload = event.payload;
      const federationId =
        typeof payload['federationId'] === 'string'
          ? payload['federationId']
          : event.federationId;
      const seasonId =
        typeof payload['seasonId'] === 'string' ? payload['seasonId'] : null;
      if (!federationId || !seasonId) return;

      this.realtimePublisher.publish({
        namespace: DRAFT_REALTIME_NAMESPACE,
        room: buildDraftRealtimeRoomKey(federationId, seasonId),
        event: 'draft:state_changed',
        payload: {
          ...payload,
          serverNowMs: this.clock.nowMs(),
        },
      });
    });

    // Regra: DRF-TMO-01 / AUC-LIQ-01 — worker BullMQ dispara timeout/liquidação idempotente.
    // Ignora apenas erros esperados de domínio/estado (job residual já superado); relança falhas
    // transitórias de banco/rede para que os 3 retries com backoff exponencial do BullMQ funcionem.
    this.draftTimerScheduler.registerHandler(async (job) => {
      try {
        if (job.kind === 'auction_lot_close') {
          await this.settleAuctionLot({
            federationId: job.federationId,
            seasonId: job.seasonId,
            actorUserId: 'system',
            actorName: 'Relógio Oficial',
            actorRole: FederationMemberRole.OWNER,
            actorClubId: null,
            isSystemTimer: true,
            expectedLotId: job.lotId,
          });
        } else {
          await this.resolveTurnTimeout({
            federationId: job.federationId,
            seasonId: job.seasonId,
            actorUserId: 'system',
            actorName: 'Relógio Oficial',
            actorRole: FederationMemberRole.OWNER,
            actorClubId: null,
            isSystemTimer: true,
            expectedSlotIndex: job.slotIndex,
          });
        }
      } catch (error) {
        if (error instanceof ApplicationError || error instanceof DomainError) {
          this.logger.warn(
            `Job de timer do draft (${job.kind}) encerrado por estado esperado (${error.code}): ${error.message}`,
          );
          return;
        }
        this.logger.error(
          `Erro transitório ao processar job de timer do draft (${job.kind}) — re-enfileirando via BullMQ: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        throw error;
      }
    });

    // Regra: DRF-TMO-01 / AUC-LIQ-01 (A14-10) + core-invariants #4 — sweeper periódico de
    // recuperação para turnos/lotes expirados caso o Redis reinicie ou falhe no agendamento BullMQ.
    // Nunca lê process.env diretamente: fallback seguro 'test' quando EnvConfig é omitido em testes unitários.
    const nodeEnv = this.envConfig?.getNodeEnv() ?? 'test';
    if (nodeEnv !== 'test') {
      this.startTimerSweeper();
    }
  }

  private startTimerSweeper(intervalMs = DRAFT_TIMER_SWEEP_INTERVAL_MS): void {
    if (this.sweepTimer !== null) return;
    this.sweepTimer = setInterval(() => {
      void this.sweepExpiredTimers().catch((error) => {
        this.logger.warn(
          `Erro no ciclo periódico do sweeper de timers do Draft: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
    }, intervalMs);
    this.sweepTimer.unref();
  }

  private stopTimerSweeper(): void {
    if (this.sweepTimer !== null) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  beforeApplicationShutdown(): void {
    this.shuttingDown = true;
    this.stopTimerSweeper();
  }

  onModuleDestroy(): void {
    this.shuttingDown = true;
    this.stopTimerSweeper();
  }

  /**
   * Regra: DRF-TMO-01 / AUC-LIQ-01 (A14-10) — recupera turnos vencidos (`turnEndsAt <= now`)
   * e lotes expirados (`endsAt <= now`) chamando os mesmos handlers idempotentes do BullMQ.
   */
  async sweepExpiredTimers(limit = 50): Promise<number> {
    if (this.shuttingDown || this.isSweeping) {
      return 0;
    }
    this.isSweeping = true;
    let processed = 0;

    try {
      const candidates = await this.draftRepo.findExpiredLiveSessionsAndLots({
        now: this.clock.now(),
        limit,
      });

      for (const candidate of candidates) {
        if (this.shuttingDown) break;
        try {
          if (candidate.kind === 'auction_lot_close') {
            await this.settleAuctionLot({
              federationId: candidate.federationId,
              seasonId: candidate.seasonId,
              actorUserId: 'system',
              actorName: 'Relógio Oficial',
              actorRole: FederationMemberRole.OWNER,
              actorClubId: null,
              isSystemTimer: true,
              expectedLotId: candidate.lotId,
            });
          } else {
            await this.resolveTurnTimeout({
              federationId: candidate.federationId,
              seasonId: candidate.seasonId,
              actorUserId: 'system',
              actorName: 'Relógio Oficial',
              actorRole: FederationMemberRole.OWNER,
              actorClubId: null,
              isSystemTimer: true,
              expectedSlotIndex: candidate.slotIndex,
            });
          }
          processed += 1;
        } catch (error) {
          if (
            error instanceof ApplicationError ||
            error instanceof DomainError
          ) {
            this.logger.warn(
              `Sweeper de timer do draft (${candidate.kind}, session=${candidate.sessionId}) ignorou estado esperado (${error.code}): ${error.message}`,
            );
          } else {
            this.logger.error(
              `Erro no sweeper de timer do draft (${candidate.kind}, session=${candidate.sessionId}): ${
                error instanceof Error ? error.message : String(error)
              }`,
            );
          }
        }
      }
      return processed;
    } finally {
      this.isSweeping = false;
    }
  }

  /**
   * Consulta estritamente somente leitura (`GET /federations/:federationId/draft`).
   */
  async getDraftRoom(input: DraftActorContext): Promise<DraftRoomResponseDto> {
    const context = await this.requireContext(
      input.federationId,
      input.seasonId,
    );
    const session = await this.draftRepo.findSessionBySeasonAndKind({
      federationId: context.federation.id,
      seasonId: context.season.id,
      kind: 'initial',
    });

    const loaded = await this.loadSessionChildren(
      context.federation.id,
      session,
    );
    const roomState = this.assembler.assembleCoreState({
      context,
      session,
      ...loaded,
      viewerClubId: input.actorClubId,
      includeAllShortlists: false,
    });

    return this.assembler.buildWireResponse({
      context,
      session,
      roomState,
      viewerUserId: input.actorUserId,
      viewerRole: input.actorRole,
      viewerClubId: input.actorClubId,
      serverNowMs: this.clock.nowMs(),
    });
  }

  /**
   * Cursor mínimo da sala para handshake Socket.IO (`AUC-RT-01`) sem carregar o snapshot completo.
   */
  async getDraftRealtimeCursor(params: {
    federationId: string;
    seasonId: string;
  }): Promise<{
    sessionId: string | null;
    currentSequence: number;
    serverNowMs: number;
  }> {
    const session = await this.draftRepo.findSessionBySeasonAndKind({
      federationId: params.federationId,
      seasonId: params.seasonId,
      kind: 'initial',
    });

    return {
      sessionId: session?.id ?? null,
      currentSequence: session?.sequence ?? 1,
      serverNowMs: this.clock.nowMs(),
    };
  }

  /**
   * Catch-up incremental para reconexão Socket.IO (`AUC-RT-01`).
   * Usa consulta leve de temporada em vez de carregar o catálogo inteiro de jogadores.
   */
  async listDraftEvents(
    input: DraftActorContext & { afterSequence?: number; limit?: number },
  ): Promise<DraftRoomEventsResponseDto> {
    // Regra: PLT-TEN-02 / AUC-RT-01 — temporada deve pertencer à federação autenticada
    const resolvedSeasonId = await this.contextPort.resolveActiveSeasonId({
      federationId: input.federationId,
      seasonId: input.seasonId,
    });
    if (!resolvedSeasonId) {
      throw new DraftSeasonNotFoundError();
    }

    const session = await this.draftRepo.findSessionBySeasonAndKind({
      federationId: input.federationId,
      seasonId: resolvedSeasonId,
      kind: 'initial',
    });

    if (!session) {
      return {
        sessionId: null,
        currentSequence: 1,
        serverNowMs: this.clock.nowMs(),
        events: [],
      };
    }

    const clampedLimit = Math.max(
      1,
      Math.min(
        input.limit ?? DRAFT_DEFAULT_EVENTS_LIMIT,
        DRAFT_MAX_EVENTS_LIMIT,
      ),
    );
    const rows = await this.draftRepo.listRoomEvents({
      federationId: input.federationId,
      sessionId: session.id,
      afterSequence: input.afterSequence,
      limit: clampedLimit,
    });

    return {
      sessionId: session.id,
      currentSequence: session.sequence,
      serverNowMs: this.clock.nowMs(),
      events: rows.map((ev) => {
        const rawDelta = ev.payload['delta'];
        const delta =
          rawDelta && typeof rawDelta === 'object' && !Array.isArray(rawDelta)
            ? (rawDelta as unknown as DraftRoomRealtimeDeltaWireDto)
            : undefined;
        return {
          id: ev.id,
          sequence: ev.sequence,
          action:
            ev.action as DraftRoomEventsResponseDto['events'][number]['action'],
          actorName: ev.actorName,
          actorRole: ev.actorRole,
          summary: ev.summary,
          configVersion: ev.configVersion,
          timestampMs: ev.createdAt.getTime(),
          ruleWarningsCount: ev.ruleWarningsCount,
          ...(delta ? { delta } : {}),
        };
      }),
    };
  }

  /**
   * Simulação pura (`dryRun`) de pick ou lance sem persistir estado (`DRF-VAL-01`, `DRF-VAL-02`).
   */
  async dryRunAction(
    input: DraftActorContext & {
      kind: 'pick' | 'bid';
      clubId?: string;
      playerId?: string;
      amount?: number;
    },
  ): Promise<DraftDryRunResponseDto> {
    const context = await this.requireContext(
      input.federationId,
      input.seasonId,
    );
    const session = await this.draftRepo.findSessionBySeasonAndKind({
      federationId: context.federation.id,
      seasonId: context.season.id,
      kind: 'initial',
    });
    const loaded = await this.loadSessionChildren(
      context.federation.id,
      session,
    );
    const rawRoomState = this.assembler.assembleCoreState({
      context,
      session,
      ...loaded,
      viewerClubId: input.actorClubId,
      includeAllShortlists: false,
    });
    // Regra: FED-MEM-02 / FIN-AUT-01 (T05-02) — aplica mascaramento server-side antes de simular
    // para impedir oráculo via `DRAFT_PLAYER_ALREADY_DRAFTED` sobre clubes vagos mascarados.
    const roomState = this.assembler.maskRoomStateForViewer({
      context,
      roomState: rawRoomState,
      viewerRole: input.actorRole,
      viewerClubId: input.actorClubId,
    });

    const targetClubId = input.clubId ?? input.actorClubId ?? '';
    if (
      input.clubId &&
      input.clubId !== input.actorClubId &&
      !canUserControlDraftRoom(input.actorRole)
    ) {
      throw new DraftClubActionForbiddenError();
    }
    // Regra: FED-MEM-08 (A14-06) — veda lances competitivos manuais de clubes vagos também no dry-run
    if (input.kind === 'bid' && targetClubId) {
      const targetClub = context.clubs.find((c) => c.clubId === targetClubId);
      if (targetClub && targetClub.managerUserId === null) {
        throw new DraftVacantClubBidForbiddenError(targetClubId);
      }
    }
    const nowMs = this.clock.nowMs();

    const validation =
      input.kind === 'bid'
        ? validateOpeningAuctionBid(roomState, {
            clubId: targetClubId,
            amount: input.amount ?? 0,
            nowMs,
          })
        : validateDraftPick(roomState, {
            clubId: targetClubId,
            playerId: input.playerId ?? '',
            nowMs,
          });

    return {
      serverNowMs: nowMs,
      validation,
    };
  }

  /**
   * Altera o modo da sala enquanto ainda está em Lobby (`DRF-CFG-01`, `DRF-AUT-01`).
   */
  async changeLobbyMode(
    input: DraftActorContext & { mode: DraftSessionMode },
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();

    const { response } = await this.transactionManagerService.execute(
      async () => {
        const { session, context } =
          await this.ensureLockedSessionAndContextInTx({
            federationId: input.federationId,
            seasonId: input.seasonId,
            now,
            actorName: input.actorName,
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
          });

        if (session.status !== 'lobby') {
          throw new DraftInvalidStateError(
            'DRAFT_CONFIG_IMMUTABLE',
            'O formato da sala só pode ser alterado antes do início do draft.',
          );
        }

        const previousMode = session.mode;
        const previousConfigVersion = session.configVersion;

        const blueprint = this.assembler.buildInitialBlueprint({
          context,
          modeOverride: input.mode,
          configVersion: session.configVersion + 1,
        });

        const seq = session.changeLobbyMode({
          mode: input.mode,
          configSnapshot: blueprint.configSnapshot,
          snapshotFingerprint: blueprint.snapshotFingerprint,
          schedule: blueprint.schedule,
          updatedAt: now,
        });

        await this.draftRepo.saveSession(session);

        await this.recordRoomEventAndOutbox({
          session,
          sequence: seq,
          action: 'mode_changed',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: `Formato da sala alterado para ${input.mode} (snapshot v${session.configVersion}).`,
          payload: { mode: input.mode, configVersion: session.configVersion },
          now,
        });

        await this.recordAuditLogUseCase.execute({
          federationId: context.federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'DRAFT_LOBBY_MODE_CHANGED',
          entityType: 'DraftSession',
          entityId: session.id,
          before: {
            mode: previousMode,
            configVersion: previousConfigVersion,
          },
          after: { mode: input.mode, configVersion: session.configVersion },
          ipAddress: input.ipAddress ?? null,
        });

        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
        };
      },
    );

    await this.flushOutboxSafely();
    return response;
  }

  /**
   * Regra: DRF-FIN-01 / FIN-VAL-01 / FIN-LED-01 / PLT-AUD-01 (A14-02) — permite ao organizador
   * (`owner`/`admin`) ajustar parâmetros do Leilão de Abertura (piso fixo >= 1, fator % OVR,
   * tabela de referência OVR, timers/incremento e aportes de orçamento via ledger append-only)
   * exclusivamente enquanto a sala estiver em `status === 'lobby'`.
   */
  async updateLobbyAuctionConfig(
    input: UpdateLobbyAuctionConfigInput,
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();

    const { response } = await this.transactionManagerService.execute(
      async () => {
        const { session, context } =
          await this.ensureLockedSessionAndContextInTx({
            federationId: input.federationId,
            seasonId: input.seasonId,
            now,
            actorName: input.actorName,
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
          });

        if (session.status !== 'lobby') {
          throw new DraftInvalidStateError(
            'DRAFT_CONFIG_IMMUTABLE',
            'Os parâmetros do leilão e aportes do Lobby só podem ser alterados antes do início do draft.',
          );
        }

        const currentParsed = this.assembler.parseSeasonDraftSetup(context);
        const beforeSnapshot: JsonObject = {
          openingBidMode: currentParsed.openingBidMode,
          fixedOpeningBid: currentParsed.fixedOpeningBid,
          openingBidOvrPercent: currentParsed.openingBidOvrPercent,
          minBidIncrement: currentParsed.minBidIncrement,
          auctionLotTimerSeconds: currentParsed.auctionLotTimerSeconds,
          auctionAntiSnipingWindowSec:
            currentParsed.auctionAntiSnipingWindowSec,
          auctionAntiSnipingExtensionSec:
            currentParsed.auctionAntiSnipingExtensionSec,
          ovrReferenceValueEnabled: currentParsed.ovrReferenceValueEnabled,
          ovrReferenceValueTiersCount:
            currentParsed.ovrReferenceValueTiers.length,
        };

        // 1. Valida escalares e eventual nova tabela de valor de referência por OVR no domínio
        // Regra: fonte-unica-de-regras, FIN-VAL-01, FIN-LED-03, DRF-FIN-01 (A14-02)
        if (
          input.openingBidMode !== undefined &&
          !(CONTRACT_OPENING_BID_MODES as readonly string[]).includes(
            input.openingBidMode,
          )
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            'Modo de lance inicial inválido para o Leilão de Abertura.',
            'BAD_INPUT',
          );
        }
        if (
          input.fixedOpeningBid !== undefined &&
          (!Number.isSafeInteger(input.fixedOpeningBid) ||
            input.fixedOpeningBid < 1 ||
            input.fixedOpeningBid > MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            'O piso fixo do Leilão de Abertura deve ser um inteiro positivo dentro do teto monetário permitido.',
            'BAD_INPUT',
          );
        }
        if (
          input.openingBidOvrPercent !== undefined &&
          (!Number.isInteger(input.openingBidOvrPercent) ||
            input.openingBidOvrPercent < MIN_OPENING_BID_OVR_PERCENT ||
            input.openingBidOvrPercent > MAX_OPENING_BID_OVR_PERCENT)
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            `O fator percentual da Tabela OVR deve estar entre ${MIN_OPENING_BID_OVR_PERCENT}% e ${MAX_OPENING_BID_OVR_PERCENT}%.`,
            'BAD_INPUT',
          );
        }
        if (
          input.minBidIncrement !== undefined &&
          (!Number.isSafeInteger(input.minBidIncrement) ||
            input.minBidIncrement < 1 ||
            input.minBidIncrement > MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            'O incremento mínimo de lance deve ser um inteiro positivo dentro do teto monetário permitido.',
            'BAD_INPUT',
          );
        }
        if (
          input.auctionLotTimerSeconds !== undefined &&
          (!Number.isInteger(input.auctionLotTimerSeconds) ||
            input.auctionLotTimerSeconds <
              MIN_OPENING_AUCTION_LOT_TIMER_SECONDS ||
            input.auctionLotTimerSeconds >
              MAX_OPENING_AUCTION_LOT_TIMER_SECONDS)
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            `O tempo base por lote deve estar entre ${MIN_OPENING_AUCTION_LOT_TIMER_SECONDS}s e ${MAX_OPENING_AUCTION_LOT_TIMER_SECONDS}s.`,
            'BAD_INPUT',
          );
        }
        if (
          input.auctionAntiSnipingWindowSec !== undefined &&
          (!Number.isInteger(input.auctionAntiSnipingWindowSec) ||
            input.auctionAntiSnipingWindowSec < 0 ||
            input.auctionAntiSnipingWindowSec >
              MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            `A janela de anti-sniping deve estar entre 0s e ${MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s.`,
            'BAD_INPUT',
          );
        }
        if (
          input.auctionAntiSnipingExtensionSec !== undefined &&
          (!Number.isInteger(input.auctionAntiSnipingExtensionSec) ||
            input.auctionAntiSnipingExtensionSec < 0 ||
            input.auctionAntiSnipingExtensionSec >
              MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
        ) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            `A extensão de anti-sniping deve estar entre 0s e ${MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s.`,
            'BAD_INPUT',
          );
        }

        let nextOvrRefTiers: OvrReferenceValueTier[] =
          currentParsed.ovrReferenceValueTiers;
        if (input.ovrReferenceValueTiers !== undefined) {
          if (input.ovrReferenceValueTiers.length > MAX_OVR) {
            throw new DraftInvalidStateError(
              'INVALID_OVR_REFERENCE_TIERS',
              `A tabela de valor de referência por OVR aceita no máximo ${MAX_OVR} faixas.`,
              'BAD_INPUT',
            );
          }
          const normalizedTiers: OvrReferenceValueTier[] =
            input.ovrReferenceValueTiers.map((tier, idx) => ({
              id: tier.id?.trim() || `ovr-ref-tier-${idx + 1}`,
              minOverall: tier.minOverall,
              maxOverall: tier.maxOverall,
              referenceValue: tier.referenceValue,
            }));
          const sortedTiers = [...normalizedTiers].sort((a, b) =>
            a.minOverall !== b.minOverall
              ? a.minOverall - b.minOverall
              : a.maxOverall - b.maxOverall,
          );
          for (let i = 0; i < sortedTiers.length; i += 1) {
            const tier = sortedTiers[i];
            const invalidBounds =
              !Number.isInteger(tier.minOverall) ||
              !Number.isInteger(tier.maxOverall) ||
              tier.minOverall < MIN_OVR ||
              tier.maxOverall > MAX_OVR ||
              tier.minOverall > tier.maxOverall ||
              !Number.isSafeInteger(tier.referenceValue) ||
              tier.referenceValue < 1 ||
              tier.referenceValue > MAX_MONETARY_ENTRY_AMOUNT_NUMBER;
            const overlapsNext =
              i + 1 < sortedTiers.length &&
              tier.maxOverall >= sortedTiers[i + 1].minOverall;
            if (invalidBounds || overlapsNext) {
              throw new DraftInvalidStateError(
                'INVALID_OVR_REFERENCE_TIERS',
                'A tabela de valor de referência por OVR deve possuir faixas disjuntas em 1..99 com valores inteiros positivos.',
                'BAD_INPUT',
              );
            }
          }
          nextOvrRefTiers = sortedTiers;
        }

        const nextOvrRefEnabled =
          input.ovrReferenceValueEnabled ??
          currentParsed.ovrReferenceValueEnabled;
        const nextOpeningBidMode: ContractOpeningBidMode =
          input.openingBidMode ??
          (nextOvrRefEnabled ? currentParsed.openingBidMode : 'fixed');

        // Regra: FIN-VAL-01 — sempre que a Tabela OVR estiver ativa (independentemente de openingBidMode),
        // exige cobertura contínua e disjunta de MIN_OVR (1) até MAX_OVR (99) sem lacunas.
        if (nextOvrRefEnabled) {
          const sortedForContinuity = [...nextOvrRefTiers].sort((a, b) =>
            a.minOverall !== b.minOverall
              ? a.minOverall - b.minOverall
              : a.maxOverall - b.maxOverall,
          );
          let isContinuousFullScale =
            sortedForContinuity.length > 0 &&
            sortedForContinuity[0].minOverall === MIN_OVR &&
            sortedForContinuity[sortedForContinuity.length - 1].maxOverall ===
              MAX_OVR;
          for (
            let i = 1;
            isContinuousFullScale && i < sortedForContinuity.length;
            i += 1
          ) {
            if (
              sortedForContinuity[i].minOverall !==
              sortedForContinuity[i - 1].maxOverall + 1
            ) {
              isContinuousFullScale = false;
            }
          }
          if (!isContinuousFullScale) {
            throw new DraftInvalidStateError(
              'INVALID_OVR_REFERENCE_TIERS',
              `Quando a tabela de valor de referência por OVR estiver ativa, as faixas devem cobrir continuamente de ${MIN_OVR} a ${MAX_OVR} sem sobreposição nem lacunas.`,
              'BAD_INPUT',
            );
          }
        }

        if (nextOpeningBidMode === 'ovr_reference_pct' && !nextOvrRefEnabled) {
          throw new DraftInvalidStateError(
            'INVALID_OPENING_BID_CONFIG',
            'O modo de lance inicial por % da Tabela OVR exige que a tabela de valor de referência esteja ativa e preenchida.',
            'DOMAIN_RULE',
          );
        }

        const nextFixedOpeningBid =
          input.fixedOpeningBid ?? currentParsed.fixedOpeningBid;
        const nextOpeningBidOvrPercent =
          input.openingBidOvrPercent ?? currentParsed.openingBidOvrPercent;
        const nextMinBidIncrement =
          input.minBidIncrement ?? currentParsed.minBidIncrement;
        const nextLotTimerSec =
          input.auctionLotTimerSeconds ?? currentParsed.auctionLotTimerSeconds;
        const nextAntiWindowSec =
          input.auctionAntiSnipingWindowSec ??
          currentParsed.auctionAntiSnipingWindowSec;
        const nextAntiExtSec =
          input.auctionAntiSnipingExtensionSec ??
          currentParsed.auctionAntiSnipingExtensionSec;

        // 2. Aplica eventuais ajustes de orçamento dos clubes sob lock pessimista FOR UPDATE + ledger append-only
        // Regra: consistencia-e-concorrencia / FIN-LED-01 / FIN-LED-03 / FIN-LED-05 (A14-02)
        const nextVersion = session.configVersion + 1;
        const clubInitialBudgetsToUpdate: Array<{
          clubId: string;
          initialBudget: bigint;
        }> = [];
        const budgetAdjustmentsAudit: JsonObject[] = [];

        if (
          input.clubBudgetAdjustments &&
          input.clubBudgetAdjustments.length > 0
        ) {
          const seenClubIds = new Set<string>();
          const clubById = new Map(context.clubs.map((c) => [c.clubId, c]));
          const validatedAdjustments: Array<{
            clubId: string;
            clubName: string;
            currentInitialBudget: bigint;
            targetBigInt: bigint;
          }> = [];

          for (const adj of input.clubBudgetAdjustments) {
            if (seenClubIds.has(adj.clubId)) {
              throw new DraftInvalidStateError(
                'DUPLICATE_CLUB_BUDGET_ADJUSTMENT',
                'Não informe ajustes de orçamento duplicados para o mesmo clube.',
                'BAD_INPUT',
              );
            }
            seenClubIds.add(adj.clubId);

            const club = clubById.get(adj.clubId);
            if (!club) {
              throw new DraftInvalidStateError(
                'DRAFT_CLUB_NOT_IN_ROOM',
                `Clube "${adj.clubId}" não pertence a esta temporada.`,
                'BAD_INPUT',
              );
            }
            if (
              typeof adj.targetBudget !== 'number' ||
              !Number.isSafeInteger(adj.targetBudget) ||
              adj.targetBudget < 0 ||
              adj.targetBudget > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
            ) {
              throw new DraftInvalidStateError(
                'INVALID_CLUB_BUDGET_TARGET',
                `O orçamento-alvo de ${club.name} deve ser um inteiro não negativo dentro do teto monetário permitido.`,
                'BAD_INPUT',
              );
            }
            validatedAdjustments.push({
              clubId: club.clubId,
              clubName: club.name,
              currentInitialBudget: club.initialBudget,
              targetBigInt: BigInt(adj.targetBudget),
            });
          }

          // Lock pessimista ordenado em `club_financial_accounts` ANTES de ler saldo/escrow e calcular diffs (anti-TOCTOU)
          const lockedBalances =
            await this.contextPort.lockClubFinancialBalancesForUpdate({
              federationId: context.federation.id,
              clubIds: validatedAdjustments.map((item) => item.clubId),
            });

          const ledgerLines: Parameters<
            PostLedgerEntriesUseCase['execute']
          >[0]['lines'] = [];
          const pendingLockedBeforeByClubId = new Map<string, bigint>();

          for (const item of validatedAdjustments) {
            const locked = lockedBalances.get(item.clubId);
            if (!locked) {
              throw new DraftInvalidStateError(
                'FINANCE_ACCOUNT_NOT_FOUND',
                `Conta financeira de ${item.clubName} não encontrada nesta federação.`,
                'NOT_FOUND',
              );
            }
            if (locked.escrowReserved > 0n) {
              throw new DraftInvalidStateError(
                'DRAFT_CLUB_HAS_ESCROW',
                `Não é possível ajustar o orçamento inicial de ${item.clubName} enquanto houver valor retido em escrow.`,
                'CONFLICT',
              );
            }
            const diff = item.targetBigInt - locked.availableBalance;
            if (diff !== 0n) {
              pendingLockedBeforeByClubId.set(
                item.clubId,
                locked.availableBalance,
              );
              ledgerLines.push({
                clubId: item.clubId,
                seasonId: context.season.id,
                direction: diff > 0n ? 'credit' : 'debit',
                amount: diff > 0n ? diff : -diff,
                escrowDelta: 0n,
                category: 'admin_adjustment',
                description:
                  'Ajuste administrativo de orçamento no Lobby do Leilão de Abertura',
                causeRef: `draft-lobby-config:${session.id}:v${nextVersion}`,
                counterpartyLabel: 'Tesouraria · Lobby do Draft',
                actorUserId: input.actorUserId,
                actorRole: mapActorRoleToLedgerRole(input.actorRole),
                idempotencyKey: buildCompactLedgerIdempotencyKey(
                  'draft:la',
                  session.id,
                  `v${nextVersion}:${item.clubId}:${item.targetBigInt.toString()}`,
                ),
                minimumAvailableBalanceAfter: 0n,
                useInsufficientBalanceError: true,
                metadata: {
                  sessionId: session.id,
                  configVersion: nextVersion,
                  previousBudget: locked.availableBalance.toString(),
                  targetBudget: item.targetBigInt.toString(),
                },
              });
            } else {
              // Mesmo sem delta no ledger, sincroniza initialBudget e memória se divergente da conta travada
              const club = clubById.get(item.clubId);
              if (club) {
                club.availableBalance = locked.availableBalance;
                club.escrowReserved = locked.escrowReserved;
                club.initialBudget = locked.availableBalance;
              }
              if (item.currentInitialBudget !== locked.availableBalance) {
                clubInitialBudgetsToUpdate.push({
                  clubId: item.clubId,
                  initialBudget: locked.availableBalance,
                });
              }
            }
          }

          if (ledgerLines.length > 0) {
            const ledgerRes = await this.postLedgerEntriesUseCase.execute({
              federationId: context.federation.id,
              lines: ledgerLines,
            });
            for (const [clubId, lockedBefore] of pendingLockedBeforeByClubId) {
              const updatedAcc = ledgerRes.accountsByClubId.get(clubId);
              if (!updatedAcc) continue;
              const club = clubById.get(clubId);
              if (club) {
                club.availableBalance = updatedAcc.availableBalance;
                club.escrowReserved = updatedAcc.escrowReserved;
                club.initialBudget = updatedAcc.availableBalance;
              }
              clubInitialBudgetsToUpdate.push({
                clubId,
                initialBudget: updatedAcc.availableBalance,
              });
              budgetAdjustmentsAudit.push({
                clubId,
                before: lockedBefore.toString(),
                after: updatedAcc.availableBalance.toString(),
              });
            }
          }
        }

        // 3. Atualiza configurações da Season + snapshot do Lobby na mesma transação ACID
        const nextDraftConfig: JsonObject = {
          ...context.season.draftConfig,
          openingBidMode: nextOpeningBidMode,
          openingBidByOvrReference: nextOpeningBidMode === 'ovr_reference_pct',
          fixedOpeningBid: nextFixedOpeningBid,
          minReservePerRemainingSlot: nextFixedOpeningBid,
          openingBidOvrPercent: nextOpeningBidOvrPercent,
          minBidIncrement: nextMinBidIncrement,
          auctionLotTimerSeconds: nextLotTimerSec,
          auctionAntiSnipingWindowSec: nextAntiWindowSec,
          auctionAntiSnipingExtensionSec: nextAntiExtSec,
        };
        const nextFinancesConfig: JsonObject = {
          ...context.season.financesConfig,
          ovrReferenceValueEnabled: nextOvrRefEnabled,
          ovrReferenceValueTiers: nextOvrRefTiers.map((tier) => ({
            id: tier.id,
            minOverall: tier.minOverall,
            maxOverall: tier.maxOverall,
            referenceValue: tier.referenceValue,
          })),
        };

        await this.contextPort.updateLobbyAuctionSettings({
          federationId: context.federation.id,
          seasonId: context.season.id,
          nextDraftConfig,
          nextFinancesConfig,
          clubInitialBudgets: clubInitialBudgetsToUpdate,
          updatedAt: now,
        });

        context.season.draftConfig = nextDraftConfig;
        context.season.financesConfig = nextFinancesConfig;

        const blueprint = this.assembler.buildInitialBlueprint({
          context,
          modeOverride: session.mode,
          configVersion: nextVersion,
        });

        const seq = session.updateLobbyConfig({
          configSnapshot: blueprint.configSnapshot,
          snapshotFingerprint: blueprint.snapshotFingerprint,
          clubOrder: blueprint.clubOrder,
          schedule: blueprint.schedule,
          updatedAt: now,
        });
        await this.draftRepo.saveSession(session);

        await this.recordRoomEventAndOutbox({
          session,
          sequence: seq,
          action: 'lobby_config_updated',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: `Configurações do Leilão de Abertura atualizadas no Lobby (snapshot v${session.configVersion}).`,
          payload: {
            configVersion: session.configVersion,
            openingBidMode: nextOpeningBidMode,
            fixedOpeningBid: nextFixedOpeningBid,
            openingBidOvrPercent: nextOpeningBidOvrPercent,
            adjustedClubsCount: clubInitialBudgetsToUpdate.length,
          },
          now,
        });

        await this.recordAuditLogUseCase.execute({
          federationId: context.federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'DRAFT_LOBBY_AUCTION_CONFIG_UPDATED',
          entityType: 'DraftSession',
          entityId: session.id,
          before: beforeSnapshot,
          after: {
            configVersion: session.configVersion,
            openingBidMode: nextOpeningBidMode,
            fixedOpeningBid: nextFixedOpeningBid,
            openingBidOvrPercent: nextOpeningBidOvrPercent,
            minBidIncrement: nextMinBidIncrement,
            auctionLotTimerSeconds: nextLotTimerSec,
            auctionAntiSnipingWindowSec: nextAntiWindowSec,
            auctionAntiSnipingExtensionSec: nextAntiExtSec,
            ovrReferenceValueEnabled: nextOvrRefEnabled,
            ovrReferenceValueTiersCount: nextOvrRefTiers.length,
            budgetAdjustments: budgetAdjustmentsAudit,
          },
          ipAddress: input.ipAddress ?? null,
        });

        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
        };
      },
    );

    await this.flushOutboxSafely();
    return response;
  }

  /**
   * Abre a sala de draft, valida trava cruzada `club_draw` (`A13-12`/`A14-11`), clubes vagos
   * (`FED-MEM-08`), viabilidade 2D (`DRF-VIA-02`) e viabilidade financeira (`DRF-FIN-01`),
   * trava o snapshot imutável (`DRF-CFG-01`) e agenda o 1º timer no BullMQ.
   */
  async startDraftRoom(
    input: DraftActorContext & { allowVacantClubs: boolean },
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.ensureLockedSessionAndContextInTx({
            federationId: input.federationId,
            seasonId: input.seasonId,
            now,
            actorName: input.actorName,
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
          });

        if (session.status !== 'lobby') {
          throw new DraftInvalidStateError(
            'DRAFT_ALREADY_STARTED',
            'A Sala de Draft já foi iniciada.',
          );
        }

        // Regra: FED-MEM-05 / FED-MEM-08 (A13-12, A14-11) — exige ao menos 1 rodada de club_draw
        // travada quando a federação usa sorteio de clubes, salvo confirmação explícita `allowVacantClubs`
        if (
          context.federation.clubAssignmentMode === 'club_draw' &&
          context.hasLockedClubDrawSession === false &&
          !input.allowVacantClubs
        ) {
          throw new DraftClubDrawPendingError();
        }

        // Regra: FED-MEM-08 — escolha explícita do organizador sobre clubes sem técnico
        const vacantClubs = context.clubs
          .filter((c) => c.managerUserId === null)
          .map((c) => ({ id: c.clubId, name: c.name }));
        if (!input.allowVacantClubs && vacantClubs.length > 0) {
          throw new DraftVacantClubsNotAllowedError(vacantClubs);
        }

        const blueprint = this.assembler.buildInitialBlueprint({
          context,
          modeOverride: session.mode,
          configVersion: session.configVersion,
        });

        // Regra: DRF-VIA-02 — valida viabilidade conjunta inicial antes de abrir a sala
        const picksExisting = await this.draftRepo.listPicksBySession({
          federationId: context.federation.id,
          sessionId: session.id,
        });
        const preAllocatedIds = new Set(
          picksExisting
            .map((p) => p.playerId)
            .filter((id): id is string => Boolean(id)),
        );
        const availablePool = context.players
          .filter((p) => !preAllocatedIds.has(p.id))
          .map((p) => {
            const cat = resolveDraftPositionCategory(p.registeredPosition);
            return cat ? { id: p.id, category: cat, overall: p.overall } : null;
          })
          .filter(
            (
              item,
            ): item is {
              id: string;
              category: PositionCategory;
              overall: number;
            } => item !== null,
          );

        const posCounts = blueprint.configSnapshot.positionCounts;
        const targetPerClub = getTotalTargetPlayers(posCounts);
        const clubDemands = blueprint.orderedRoomClubs.map((club) => {
          const clubPre = picksExisting.filter(
            (p) => p.clubId === club.id && p.playerId !== null,
          );
          const remPos: Record<PositionCategory, number> = {
            GK: posCounts.goalkeepers,
            DEF: posCounts.defenders,
            MID: posCounts.midfielders,
            FWD: posCounts.forwards,
          };
          const remRules: Record<string, number> = {};
          for (const rule of blueprint.configSnapshot.overallRules) {
            remRules[rule.id] = rule.quantity;
          }
          const playerById = new Map(context.players.map((p) => [p.id, p]));
          for (const pre of clubPre) {
            const pl = pre.playerId ? playerById.get(pre.playerId) : undefined;
            if (!pl) continue;
            const cat = resolveDraftPositionCategory(pl.registeredPosition);
            if (cat) remPos[cat] = Math.max(0, remPos[cat] - 1);
            for (const rule of blueprint.configSnapshot.overallRules) {
              if (
                pl.overall >= rule.range.min &&
                pl.overall <= rule.range.max
              ) {
                remRules[rule.id] = Math.max(0, (remRules[rule.id] ?? 0) - 1);
              }
            }
          }
          return {
            clubId: club.id,
            remainingPositions: remPos,
            remainingOverallRules: remRules,
            remainingSlots: Math.max(0, targetPerClub - clubPre.length),
          };
        });

        const feasibility = checkInitialDraftSetupFeasibility({
          availablePool,
          clubs: clubDemands,
          overallRules: blueprint.configSnapshot.overallRules,
        });
        if (!feasibility.feasible) {
          throw new DraftRuleValidationError(
            'A pool de jogadores atual não permite fechar todas as cotas de posição e faixas de OVR configuradas.',
            [
              {
                code: 'DRAFT_ROOM_GLOBAL_FEASIBILITY',
                severity: 'error',
                messageKey: 'draft.room.global_feasibility',
                params: {
                  ...(feasibility.blockingCategory
                    ? { blockingCategory: feasibility.blockingCategory }
                    : {}),
                  ...(feasibility.blockingRule
                    ? {
                        blockingRuleMin: feasibility.blockingRule.range.min,
                        blockingRuleMax: feasibility.blockingRule.range.max,
                      }
                    : {}),
                },
              },
            ],
          );
        }

        // Regra: DRF-FIN-01 / FIN-VAL-01 (A14-02) — bloqueia abertura do opening_auction quando
        // o orçamento real de algum clube não cobre as cotas mínimas + faixas de OVR
        if (session.mode === 'opening_auction') {
          const financialFeasibility =
            this.assembler.evaluateOpeningAuctionFeasibility({
              context,
              configSnapshot: blueprint.configSnapshot,
              picks: picksExisting,
            });
          if (!financialFeasibility.feasible) {
            throw new DraftAuctionBudgetInfeasibleError(financialFeasibility);
          }
        }

        let timerEffect: PostCommitTimerEffect = { kind: 'none' };
        let schedule = blueprint.schedule.map((slot) => ({ ...slot }));
        let currentSlotIndex = 0;
        let turnStartedAt: Date | null = null;
        let turnEndsAt: Date | null = null;
        let balancedPreview: DraftSimulationResult | null = null;
        let autoCompleteImmediately = false;
        let effectiveConfigSnapshot = blueprint.configSnapshot;
        let effectiveFingerprint = blueprint.snapshotFingerprint;
        let effectiveClubOrder = blueprint.clubOrder;
        let effectiveServerNonce: string | null = null;

        if (session.mode === 'balanced_auto') {
          // Regra: DRF-CFG-01 (A14-05) — entropia CSPRNG no servidor impede cherry-picking da seed inicial
          effectiveServerNonce = generateDraftServerNonce(this.random);
          const effectiveSeed = deriveAuditableBalancedSeed(
            blueprint.configSnapshot.seed,
            effectiveServerNonce,
          );
          const parsed = this.assembler.parseSeasonDraftSetup(context);
          const { setup, draftConfig } =
            this.assembler.buildSetupContextForCore({
              context,
              parsed: { ...parsed, mode: 'balanced_auto', seed: effectiveSeed },
            });
          balancedPreview = simulateBalancedDraft(setup, {
            ...draftConfig,
            configVersion: session.configVersion,
            seed: effectiveSeed,
          });
          effectiveClubOrder = [...balancedPreview.orderedClubIds];
          effectiveFingerprint = balancedPreview.snapshotFingerprint;
          effectiveConfigSnapshot = {
            ...blueprint.configSnapshot,
            seed: effectiveSeed,
            snapshotFingerprint: effectiveFingerprint,
          };
        } else {
          const firstPendingIdx = schedule.findIndex(
            (slot) => slot.status === 'pending',
          );
          if (firstPendingIdx >= 0) {
            schedule[firstPendingIdx] = {
              ...schedule[firstPendingIdx],
              status: 'active',
            };
            currentSlotIndex = firstPendingIdx;
            turnStartedAt = now;
            turnEndsAt = new Date(
              now.getTime() + blueprint.configSnapshot.pickTimerSeconds * 1000,
            );
            timerEffect = {
              kind: 'turn_timeout',
              federationId: context.federation.id,
              seasonId: context.season.id,
              sessionId: session.id,
              slotIndex: firstPendingIdx,
              runAt: turnEndsAt,
              correlationId: this.random.uuid(),
            };
          } else {
            // Todos os slots já cobertos por pré-alocações -> inicia e encerra imediatamente
            schedule = [];
            autoCompleteImmediately = true;
          }
        }

        const seq = session.start({
          allowVacantClubs: input.allowVacantClubs,
          configSnapshot: effectiveConfigSnapshot,
          snapshotFingerprint: effectiveFingerprint,
          serverNonce: effectiveServerNonce,
          clubOrder: effectiveClubOrder,
          schedule,
          currentSlotIndex,
          turnStartedAt,
          turnEndsAt,
          balancedPreview,
          startedAt: now,
        });

        await this.draftRepo.saveSession(session);

        const vacantSuffix =
          vacantClubs.length > 0
            ? ` (${vacantClubs.length} clube(s) vago(s) incluído(s) por escolha do organizador).`
            : '.';
        await this.recordRoomEventAndOutbox({
          session,
          sequence: seq,
          action: 'room_started',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: `Sala de Draft aberta no modo ${session.mode} (snapshot v${session.configVersion} travado)${vacantSuffix}`,
          payload: {
            mode: session.mode,
            allowVacantClubs: input.allowVacantClubs,
            vacantClubsCount: vacantClubs.length,
            ...(effectiveServerNonce
              ? {
                  seedBase: blueprint.configSnapshot.seed,
                  seed: effectiveConfigSnapshot.seed,
                  serverNonce: effectiveServerNonce,
                }
              : {}),
          },
          now,
        });

        await this.recordAuditLogUseCase.execute({
          federationId: context.federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'DRAFT_ROOM_STARTED',
          entityType: 'DraftSession',
          entityId: session.id,
          after: {
            mode: session.mode,
            configVersion: session.configVersion,
            snapshotFingerprint: session.snapshotFingerprint,
            ...(effectiveServerNonce
              ? {
                  seedBase: blueprint.configSnapshot.seed,
                  seed: effectiveConfigSnapshot.seed,
                }
              : {}),
            serverNonce: effectiveServerNonce,
            allowVacantClubs: input.allowVacantClubs,
            vacantClubsCount: vacantClubs.length,
          },
          ipAddress: input.ipAddress ?? null,
        });

        if (autoCompleteImmediately) {
          await this.completeDraftAndActivateSeasonInTx({
            context,
            session,
            actorUserId: input.actorUserId,
            actorName: input.actorName,
            actorRole: input.actorRole,
            ipAddress: input.ipAddress ?? null,
            now,
          });
          context.season.status = 'active';
          timerEffect = { kind: 'cancel', sessionId: session.id };
        }

        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect,
        };
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  /**
   * Pausa o relógio oficial do draft preservando o tempo restante e cancelando timers BullMQ.
   */
  async pauseDraftRoom(
    input: DraftActorContext,
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();

    const { response, sessionId } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        // Regra: DRF-CFG-01 (A14-14) — proibir pausa em balanced_auto (não possui relógio)
        if (session.mode === 'balanced_auto') {
          throw new DraftInvalidStateError(
            'DRAFT_PAUSE_UNSUPPORTED_MODE',
            'O modo Sorteio Balanceado não possui relógio e não pode ser pausado.',
          );
        }
        if (session.status !== 'live') {
          throw new DraftInvalidStateError(
            'DRAFT_NOT_LIVE',
            'Somente uma sala ao vivo pode ser pausada.',
          );
        }

        const openLot = await this.draftRepo.findOpenAuctionLot({
          federationId: context.federation.id,
          sessionId: session.id,
        });
        const activeDeadline = openLot ? openLot.endsAt : session.turnEndsAt;
        const remainingMs = activeDeadline
          ? Math.max(1_000, activeDeadline.getTime() - now.getTime())
          : session.configSnapshot.pickTimerSeconds * 1000;

        const seq = session.pause({ remainingMs, pausedAt: now });
        await this.draftRepo.saveSession(session);

        await this.recordRoomEventAndOutbox({
          session,
          sequence: seq,
          action: 'room_paused',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: 'Relógio oficial da Sala de Draft pausado pelo organizador.',
          payload: { pausedRemainingMs: remainingMs },
          now,
        });

        // Regra: PLT-AUD-01 (A14-14) — intervenção administrativa manual registrada em audit_logs
        await this.recordAuditLogUseCase.execute({
          federationId: context.federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'DRAFT_ROOM_PAUSED',
          entityType: 'DraftSession',
          entityId: session.id,
          before: { status: 'live' },
          after: {
            status: 'paused',
            pausedRemainingMs: remainingMs,
            openLotId: openLot?.id ?? null,
          },
          ipAddress: input.ipAddress ?? null,
        });

        return {
          sessionId: session.id,
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
        };
      });

    await this.applyPostCommitEffects({ kind: 'cancel', sessionId });
    return response;
  }

  /**
   * Retoma o relógio oficial do draft reagendando o job BullMQ com o tempo restante preservado.
   */
  async resumeDraftRoom(
    input: DraftActorContext,
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        if (session.status !== 'paused') {
          throw new DraftInvalidStateError(
            'DRAFT_NOT_PAUSED',
            'Somente uma sala pausada pode ser retomada.',
          );
        }

        const remainingMs =
          session.pausedRemainingMs ??
          session.configSnapshot.pickTimerSeconds * 1000;
        const nextDeadline = new Date(now.getTime() + remainingMs);

        const openLot = await this.draftRepo.findOpenAuctionLot({
          federationId: context.federation.id,
          sessionId: session.id,
        });

        let timerEffect: PostCommitTimerEffect = { kind: 'none' };
        let resumedActiveAuctionDelta: DraftOpeningAuctionLot | undefined;
        if (openLot) {
          const lockedLot = await this.draftRepo.lockAuctionLotForUpdate({
            federationId: context.federation.id,
            lotId: openLot.id,
          });
          if (lockedLot && lockedLot.status === 'open') {
            lockedLot.endsAt = nextDeadline;
            lockedLot.version += 1;
            lockedLot.updatedAt = now;
            await this.draftRepo.saveAuctionLot(lockedLot);
            const lotBids = await this.draftRepo.listBidsByLot({
              federationId: context.federation.id,
              lotId: lockedLot.id,
            });
            resumedActiveAuctionDelta = this.buildAuctionLotWireFromPersisted(
              context,
              lockedLot,
              lotBids,
            );
            timerEffect = {
              kind: 'auction_lot_close',
              federationId: context.federation.id,
              seasonId: context.season.id,
              sessionId: session.id,
              lotId: lockedLot.id,
              lotVersion: lockedLot.version,
              runAt: nextDeadline,
              correlationId: this.random.uuid(),
            };
          }
          session.resume({
            turnStartedAt: session.turnStartedAt,
            turnEndsAt: null,
            resumedAt: now,
          });
        } else {
          session.resume({
            turnStartedAt: now,
            turnEndsAt: nextDeadline,
            resumedAt: now,
          });
          if (session.mode !== 'balanced_auto') {
            timerEffect = {
              kind: 'turn_timeout',
              federationId: context.federation.id,
              seasonId: context.season.id,
              sessionId: session.id,
              slotIndex: session.currentSlotIndex,
              runAt: nextDeadline,
              // Regra: observabilidade-e-erros (A14-14) — propaga correlationId no agendamento BullMQ
              correlationId: this.random.uuid(),
            };
          }
        }

        await this.draftRepo.saveSession(session);

        await this.recordRoomEventAndOutbox({
          session,
          sequence: session.sequence,
          action: 'room_resumed',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: 'Relógio oficial retomado pelo organizador.',
          payload: { resumedEndsAt: nextDeadline.toISOString() },
          deltaPatch:
            resumedActiveAuctionDelta !== undefined
              ? { activeAuction: resumedActiveAuctionDelta }
              : undefined,
          now,
        });

        // Regra: PLT-AUD-01 (A14-14) — intervenção administrativa manual registrada em audit_logs
        await this.recordAuditLogUseCase.execute({
          federationId: context.federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'DRAFT_ROOM_RESUMED',
          entityType: 'DraftSession',
          entityId: session.id,
          before: { status: 'paused', pausedRemainingMs: remainingMs },
          after: {
            status: 'live',
            resumedEndsAt: nextDeadline.toISOString(),
            openLotId: openLot?.id ?? null,
          },
          ipAddress: input.ipAddress ?? null,
        });

        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect,
        };
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  /**
   * Confirma escolha de jogador nos modos `snake` ou `position_snake`.
   * Regras: DRF-VAL-01, DRF-VAL-02, DRF-QUO-01, DRF-OVR-01, DRF-VIA-01, DRF-AUT-01, FIN-SAL-01.
   */
  async submitDraftPick(
    input: DraftActorContext & {
      clubId?: string;
      playerId: string;
      idempotencyKey: string;
      source?: DraftPickOrigin;
      isSystemAutoPick?: boolean;
    },
  ): Promise<DraftRoomResponseDto> {
    const now = this.clock.now();
    const idempotencyKey = input.idempotencyKey.trim();

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        return this.executeDraftPickInLockedTx({
          context,
          session,
          input,
          idempotencyKey,
          now,
        });
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  private async executeDraftPickInLockedTx(params: {
    context: DraftFederationContext;
    session: DraftSession;
    input: DraftActorContext & {
      clubId?: string;
      playerId: string;
      source?: DraftPickOrigin;
      isSystemAutoPick?: boolean;
    };
    idempotencyKey: string;
    now: Date;
  }): Promise<{
    response: DraftRoomResponseDto;
    timerEffect: PostCommitTimerEffect;
  }> {
    const { context, session, input, idempotencyKey, now } = params;

    if (
      session.mode === 'opening_auction' ||
      session.mode === 'balanced_auto'
    ) {
      throw new DraftInvalidStateError(
        'DRAFT_PICK_UNSUPPORTED_MODE',
        'Escolha direta por turno não é permitida neste modo de draft.',
      );
    }

    const activeSlot = session.schedule[session.currentSlotIndex];
    const targetClubId =
      input.clubId ?? activeSlot?.clubId ?? input.actorClubId ?? '';

    if (!input.isSystemAutoPick) {
      this.assertCanActForTargetClub({
        context,
        session,
        input,
        targetClubId,
      });
    }

    // Idempotência persistida no PostgreSQL dentro da seção crítica (escopada por tenant — AUC-BID-05, T05-01)
    const existingPick = await this.draftRepo.findPickByIdempotencyKey({
      federationId: context.federation.id,
      idempotencyKey,
    });
    if (existingPick) {
      if (
        existingPick.sessionId !== session.id ||
        existingPick.clubId !== targetClubId ||
        existingPick.playerId !== input.playerId
      ) {
        throw new DraftIdempotencyConflictError(idempotencyKey);
      }
      return {
        response: await this.buildCurrentWireResponseInTx(
          context,
          session,
          input,
        ),
        timerEffect: { kind: 'none' },
      };
    }

    const loaded = await this.loadSessionChildren(
      context.federation.id,
      session,
    );
    const coreState = this.assembler.assembleCoreState({
      context,
      session,
      ...loaded,
      viewerClubId: input.actorClubId,
      includeAllShortlists: true,
    });

    // Regra: DRF-VAL-02 — backend sempre revalida TODAS as regras via @repo/draft-core
    const validation = validateDraftPick(coreState, {
      clubId: targetClubId,
      playerId: input.playerId,
      nowMs: now.getTime(),
    });
    if (!validation.valid) {
      throw new DraftRuleValidationError(
        'Escolha bloqueada pelas regras oficiais da Sala de Draft.',
        validation.violations,
      );
    }

    if (!activeSlot || activeSlot.status !== 'active') {
      throw new DraftInvalidStateError(
        'DRAFT_NO_ACTIVE_SLOT',
        'Não há turno ativo para registrar escolha.',
      );
    }

    const player = context.players.find((p) => p.id === input.playerId)!;
    const club = context.clubs.find((c) => c.clubId === targetClubId)!;
    const pickId = this.random.uuid();
    const origin: DraftPickOrigin = input.source ?? 'manual_pick';

    const pickRecord: DraftPickPersistedRecord = {
      id: pickId,
      federationId: context.federation.id,
      sessionId: session.id,
      seasonId: context.season.id,
      slotIndex: activeSlot.slotIndex,
      overallPickNumber: activeSlot.overallPickNumber,
      roundNumber: activeSlot.roundNumber,
      clubId: club.clubId,
      playerId: player.id,
      origin,
      winningBid: null,
      ruleVersion: session.configVersion,
      validationSummary: {
        warningsCount: validation.warnings.length,
        warningCodes: validation.warnings.map((w) => w.code),
      },
      idempotencyKey,
      actorUserId: input.isSystemAutoPick ? null : input.actorUserId,
      actorName: input.actorName,
      createdAt: now,
    };

    await this.draftRepo.createPicks([pickRecord]);

    // Regra: FIN-SAL-01 — salário do atleta calculado pela tabela OvrSalaryTier
    const salary = this.resolvePlayerSalaryForSeason(context, player.overall);
    const assignedClubPlayerId = this.random.uuid();
    const assignedSlot = await this.contextPort.assignDraftedPlayerToClub({
      id: assignedClubPlayerId,
      federationId: context.federation.id,
      seasonId: context.season.id,
      clubId: club.clubId,
      playerId: player.id,
      acquiredPrice: 0n,
      salary,
      isPreAllocated: false,
      createdAt: now,
    });
    // Regra: A14-13 — atualiza contexto em memória evitando recarregar 5k atletas do PostgreSQL
    context.existingClubPlayers.push({
      id: assignedClubPlayerId,
      clubId: club.clubId,
      playerId: player.id,
      optSlotIndex: assignedSlot.optSlotIndex,
      shirtNumber: assignedSlot.shirtNumber,
      acquiredPrice: 0n,
      salary,
      isPreAllocated: false,
      createdAt: now,
    });

    await this.draftRepo.removePlayerFromSessionShortlists({
      federationId: context.federation.id,
      sessionId: session.id,
      playerId: player.id,
      updatedAt: now,
    });

    const advanced = advanceTurnSchedule({
      schedule: session.schedule,
      completedSlotIndex: session.currentSlotIndex,
      slotStatus: 'picked',
      pickId,
      pickTimerSeconds: session.configSnapshot.pickTimerSeconds,
      now,
    });

    const eventAction =
      origin === 'manual_pick' ? 'pick_confirmed' : 'auto_pick_executed';
    const playerCategory =
      resolveDraftPositionCategory(player.registeredPosition) ?? 'FWD';
    const pickWireDelta: DraftPickRecord = {
      id: pickId,
      federationId: context.federation.id,
      sequence: loaded.picks.length + 1,
      overallPickNumber: activeSlot.overallPickNumber,
      roundNumber: activeSlot.roundNumber,
      clubId: club.clubId,
      playerId: player.id,
      playerName: player.name,
      playerPosition: player.registeredPosition,
      category: playerCategory,
      overall: player.overall,
      nationality: player.nationality,
      originalClub: player.originalClubName ?? 'Sem Clube',
      source: origin as DraftPickRecord['source'],
      pricePaid: null,
      pickedByName: input.actorName,
      pickedAtMs: now.getTime(),
      configVersion: session.configVersion,
    };
    const nextActiveSlotDelta = advanced.isCompleted
      ? null
      : (advanced.nextSchedule[advanced.nextSlotIndex] ?? null);
    let timerEffect: PostCommitTimerEffect = { kind: 'none' };

    if (advanced.isCompleted) {
      session.advanceSchedule({
        schedule: advanced.nextSchedule,
        currentSlotIndex: advanced.nextSlotIndex,
        turnStartedAt: null,
        turnEndsAt: null,
        updatedAt: now,
      });
      await this.draftRepo.saveSession(session);

      await this.recordRoomEventAndOutbox({
        session,
        sequence: session.sequence,
        action: eventAction,
        actorUserId: input.isSystemAutoPick ? null : input.actorUserId,
        actorName: input.actorName,
        actorRole: input.isSystemAutoPick ? 'system' : input.actorRole,
        summary: `Pick #${activeSlot.overallPickNumber}: ${player.name} (${player.registeredPosition} · ${player.overall}) escolhido por ${club.name}.`,
        ruleWarningsCount: validation.warnings.length,
        payload: {
          pickId,
          clubId: club.clubId,
          playerId: player.id,
          origin,
        },
        deltaPatch: {
          pick: pickWireDelta,
          slotUpdate: {
            slotIndex: activeSlot.slotIndex,
            status: 'picked',
            pickId,
          },
          nextActiveSlot: null,
        },
        now,
      });

      await this.completeDraftAndActivateSeasonInTx({
        context,
        session,
        actorUserId: input.isSystemAutoPick ? null : input.actorUserId,
        actorName: input.actorName,
        actorRole: input.isSystemAutoPick ? 'system' : input.actorRole,
        ipAddress: input.ipAddress ?? null,
        now,
      });
      context.season.status = 'active';
      timerEffect = { kind: 'cancel', sessionId: session.id };
    } else {
      session.advanceSchedule({
        schedule: advanced.nextSchedule,
        currentSlotIndex: advanced.nextSlotIndex,
        turnStartedAt: advanced.turnStartedAt,
        turnEndsAt: advanced.turnEndsAt,
        updatedAt: now,
      });
      await this.draftRepo.saveSession(session);

      await this.recordRoomEventAndOutbox({
        session,
        sequence: session.sequence,
        action: eventAction,
        actorUserId: input.isSystemAutoPick ? null : input.actorUserId,
        actorName: input.actorName,
        actorRole: input.isSystemAutoPick ? 'system' : input.actorRole,
        summary: `Pick #${activeSlot.overallPickNumber}: ${player.name} (${player.registeredPosition} · ${player.overall}) escolhido por ${club.name}.`,
        ruleWarningsCount: validation.warnings.length,
        payload: {
          pickId,
          clubId: club.clubId,
          playerId: player.id,
          origin,
        },
        deltaPatch: {
          pick: pickWireDelta,
          slotUpdate: {
            slotIndex: activeSlot.slotIndex,
            status: 'picked',
            pickId,
          },
          nextActiveSlot: nextActiveSlotDelta,
        },
        now,
      });

      if (advanced.turnEndsAt) {
        timerEffect = {
          kind: 'turn_timeout',
          federationId: context.federation.id,
          seasonId: context.season.id,
          sessionId: session.id,
          slotIndex: advanced.nextSlotIndex,
          runAt: advanced.turnEndsAt,
          correlationId: this.random.uuid(),
        };
      }
    }

    return {
      response: await this.buildCurrentWireResponseInTx(
        context,
        session,
        input,
      ),
      timerEffect,
    };
  }

  /**
   * Nomeia atleta no Leilão de Abertura, retendo `openingBid` em escrow no ledger (`FIN-ESC-01`, `DRF-FIN-01`).
   */
  async nominateAuctionPlayer(
    input: DraftActorContext & {
      clubId?: string;
      playerId: string;
      openingBidOverride?: number;
      idempotencyKey: string;
      isSystemAutoNomination?: boolean;
    },
  ): Promise<DraftRoomResponseDto> {
    const now = this.clock.now();
    const idempotencyKey = input.idempotencyKey.trim();

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        return this.executeAuctionNominationInLockedTx({
          context,
          session,
          input,
          idempotencyKey,
          now,
        });
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  private async executeAuctionNominationInLockedTx(params: {
    context: DraftFederationContext;
    session: DraftSession;
    input: DraftActorContext & {
      clubId?: string;
      playerId: string;
      openingBidOverride?: number;
      isSystemAutoNomination?: boolean;
    };
    idempotencyKey: string;
    now: Date;
  }): Promise<{
    response: DraftRoomResponseDto;
    timerEffect: PostCommitTimerEffect;
  }> {
    const { context, session, input, idempotencyKey, now } = params;

    if (session.mode !== 'opening_auction') {
      throw new DraftInvalidStateError(
        'DRAFT_AUCTION_UNSUPPORTED_MODE',
        'Nomeações de leilão só são permitidas no modo Leilão de Abertura.',
      );
    }

    const activeSlot = session.schedule[session.currentSlotIndex];
    const targetClubId =
      input.clubId ?? activeSlot?.clubId ?? input.actorClubId ?? '';

    if (!input.isSystemAutoNomination) {
      this.assertCanActForTargetClub({
        context,
        session,
        input,
        targetClubId,
      });
    }

    if (
      input.openingBidOverride !== undefined &&
      (!Number.isSafeInteger(input.openingBidOverride) ||
        input.openingBidOverride <= 0)
    ) {
      throw new DraftInvalidStateError(
        'DRAFT_VALIDATION_FAILED',
        'O lance inicial informado deve ser um número inteiro positivo.',
        'BAD_INPUT',
      );
    }

    // Idempotência da nomeação via draft_auction_bids.idempotencyKey escopada por tenant (AUC-BID-05, T05-01)
    const existingBid = await this.draftRepo.findBidByIdempotencyKey({
      federationId: context.federation.id,
      idempotencyKey,
    });
    if (existingBid) {
      const existingLot = await this.draftRepo.findAuctionLotById({
        federationId: context.federation.id,
        lotId: existingBid.lotId,
      });
      if (
        !existingBid.isInitialNomination ||
        existingBid.sessionId !== session.id ||
        existingBid.clubId !== targetClubId ||
        existingLot?.playerId !== input.playerId ||
        (input.openingBidOverride !== undefined &&
          existingBid.amount !== BigInt(input.openingBidOverride))
      ) {
        throw new DraftIdempotencyConflictError(idempotencyKey);
      }
      return {
        response: await this.buildCurrentWireResponseInTx(
          context,
          session,
          input,
        ),
        timerEffect: { kind: 'none' },
      };
    }

    const loaded = await this.loadSessionChildren(
      context.federation.id,
      session,
    );
    const coreState = this.assembler.assembleCoreState({
      context,
      session,
      ...loaded,
      viewerClubId: input.actorClubId,
      includeAllShortlists: true,
    });

    // Regra: A14-16, FIN-VAL-01, DRF-FIN-01 — função pura única do @repo/draft-core com cache WeakMap
    const nominationCheck = validateAuctionNomination(coreState, {
      clubId: targetClubId,
      playerId: input.playerId,
      openingBidOverride: input.openingBidOverride,
      nowMs: now.getTime(),
    });
    if (!nominationCheck.valid) {
      throw new DraftRuleValidationError(
        'Nomeação bloqueada pelas regras oficiais do Leilão de Abertura.',
        nominationCheck.validation.violations,
      );
    }

    if (!activeSlot || activeSlot.status !== 'active') {
      throw new DraftInvalidStateError(
        'DRAFT_NO_ACTIVE_SLOT',
        'Não há turno ativo para nomeação.',
      );
    }

    const player = context.players.find((p) => p.id === input.playerId)!;
    const club = context.clubs.find((c) => c.clubId === targetClubId)!;
    const openingBidNumber = nominationCheck.openingBid;

    const openingBidBigInt = BigInt(openingBidNumber);
    const lotId = this.random.uuid();
    const endsAt = new Date(
      now.getTime() + session.configSnapshot.auctionLotTimerSeconds * 1000,
    );

    // Regra: FIN-ESC-01 — reserva escrow do lance inicial na mesma transação ACID
    const holdLedgerRes = await this.postLedgerEntriesUseCase.execute({
      federationId: context.federation.id,
      lines: [
        {
          clubId: club.clubId,
          seasonId: context.season.id,
          direction: 'debit',
          amount: openingBidBigInt,
          escrowDelta: openingBidBigInt,
          category: 'escrow_hold',
          description: `Reserva de escrow na nomeação de ${player.name} (Draft Pick #${activeSlot.overallPickNumber})`,
          causeRef: `draft-lot:${lotId}`,
          counterpartyLabel: `Draft · ${player.name}`,
          actorUserId: input.isSystemAutoNomination ? null : input.actorUserId,
          actorRole: mapActorRoleToLedgerRole(
            input.isSystemAutoNomination ? 'system' : input.actorRole,
          ),
          idempotencyKey: buildCompactLedgerIdempotencyKey(
            'draft:eh',
            session.id,
            idempotencyKey,
          ),
          minimumAvailableBalanceAfter: 0n,
          useInsufficientBalanceError: true,
          metadata: {
            sessionId: session.id,
            lotId,
            playerId: player.id,
          },
        },
      ],
    });
    // Regra: A14-13 — atualiza saldos em memória com o retorno do ledger (sem recarregar 5k atletas)
    this.applyLedgerBalancesToContext(context, holdLedgerRes?.accountsByClubId);
    if (!holdLedgerRes?.accountsByClubId?.has(club.clubId)) {
      club.availableBalance -= openingBidBigInt;
      club.escrowReserved += openingBidBigInt;
    }

    const lot: DraftAuctionLotPersistedRecord = {
      id: lotId,
      federationId: context.federation.id,
      sessionId: session.id,
      slotIndex: activeSlot.slotIndex,
      overallPickNumber: activeSlot.overallPickNumber,
      roundNumber: activeSlot.roundNumber,
      nominatedByClubId: club.clubId,
      playerId: player.id,
      status: 'open',
      openingBid: openingBidBigInt,
      currentBid: openingBidBigInt,
      minIncrement: BigInt(session.configSnapshot.minBidIncrement),
      leaderClubId: club.clubId,
      endsAt,
      antiSnipingCount: 0,
      version: 1,
      settledAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await this.draftRepo.createAuctionLot(lot);

    const initialBid: DraftAuctionBidPersistedRecord = {
      id: this.random.uuid(),
      federationId: context.federation.id,
      sessionId: session.id,
      lotId,
      clubId: club.clubId,
      actorUserId: input.isSystemAutoNomination ? null : input.actorUserId,
      bidderName: input.actorName,
      amount: openingBidBigInt,
      isInitialNomination: true,
      idempotencyKey,
      createdAt: now,
    };
    await this.draftRepo.createAuctionBid(initialBid);

    const seq = session.recordEventMutation(now);
    await this.draftRepo.saveSession(session);

    const activeAuctionDelta = this.buildAuctionLotWireFromPersisted(
      context,
      lot,
      [initialBid],
    );
    const budgetDeltas = this.buildClubBudgetDeltasForBroadcast(
      context,
      session,
      [club.clubId],
      lot,
    );

    await this.recordRoomEventAndOutbox({
      session,
      sequence: seq,
      action: 'auction_nominated',
      actorUserId: input.isSystemAutoNomination ? null : input.actorUserId,
      actorName: input.actorName,
      actorRole: input.isSystemAutoNomination ? 'system' : input.actorRole,
      summary: `${club.name} nomeou ${player.name} (${player.registeredPosition} · ${player.overall}) por ${session.configSnapshot.currencySymbol} ${openingBidNumber}.`,
      ruleWarningsCount: nominationCheck.validation.warnings.length,
      payload: {
        lotId,
        playerId: player.id,
        nominatedByClubId: club.clubId,
        openingBid: openingBidNumber,
        endsAtMs: endsAt.getTime(),
      },
      deltaPatch: {
        ...(activeAuctionDelta ? { activeAuction: activeAuctionDelta } : {}),
        ...(budgetDeltas ? { clubBudgetUpdates: budgetDeltas } : {}),
      },
      now,
    });

    return {
      response: await this.buildCurrentWireResponseInTx(
        context,
        session,
        input,
      ),
      timerEffect: {
        kind: 'auction_lot_close',
        federationId: context.federation.id,
        seasonId: context.season.id,
        sessionId: session.id,
        lotId,
        lotVersion: lot.version,
        runAt: endsAt,
        correlationId: this.random.uuid(),
      },
    };
  }

  /**
   * Registra lance concorrente no lote aberto do Leilão de Abertura com lock pessimista,
   * troca atômica de escrow no ledger (libera líder anterior + retém novo líder) e anti-sniping.
   * Regras: AUC-AUT-01, AUC-BID-01..05, AUC-CON-01, AUC-SNP-01, DRF-FIN-01, FIN-ESC-01.
   */
  async placeAuctionBid(
    input: DraftActorContext & {
      clubId?: string;
      amount: number;
      idempotencyKey: string;
    },
  ): Promise<DraftRoomResponseDto> {
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new DraftInvalidStateError(
        'DRAFT_VALIDATION_FAILED',
        'O valor do lance deve ser um número inteiro positivo.',
        'BAD_INPUT',
      );
    }

    const now = this.clock.now();
    const idempotencyKey = input.idempotencyKey.trim();
    const bidAmountBigInt = BigInt(input.amount);

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        const targetClubId = input.clubId ?? input.actorClubId ?? '';

        this.assertCanActForTargetClub({
          context,
          session,
          input,
          targetClubId,
        });

        // Regra: FED-MEM-08 (A14-06, Decisão #4b) — veda lances competitivos manuais de clubes vagos
        const targetClubCheck = context.clubs.find(
          (c) => c.clubId === targetClubId,
        );
        if (targetClubCheck && targetClubCheck.managerUserId === null) {
          throw new DraftVacantClubBidForbiddenError(targetClubId);
        }

        const openLotRef = await this.draftRepo.findOpenAuctionLot({
          federationId: context.federation.id,
          sessionId: session.id,
        });

        // Idempotência do lance escopada por tenant (AUC-BID-05, T05-01)
        const existingBid = await this.draftRepo.findBidByIdempotencyKey({
          federationId: context.federation.id,
          idempotencyKey,
        });
        if (existingBid) {
          if (
            existingBid.isInitialNomination ||
            existingBid.sessionId !== session.id ||
            existingBid.clubId !== targetClubId ||
            existingBid.amount !== bidAmountBigInt ||
            (openLotRef && existingBid.lotId !== openLotRef.id)
          ) {
            throw new DraftIdempotencyConflictError(idempotencyKey);
          }
          return {
            response: await this.buildCurrentWireResponseInTx(
              context,
              session,
              input,
            ),
            timerEffect: { kind: 'none' } as PostCommitTimerEffect,
          };
        }

        if (!openLotRef) {
          throw new DraftAuctionLotNotFoundError();
        }

        // Regra: AUC-CON-01 — lock pessimista na linha do lote
        const lockedLot = await this.draftRepo.lockAuctionLotForUpdate({
          federationId: context.federation.id,
          lotId: openLotRef.id,
        });
        if (!lockedLot || lockedLot.status !== 'open') {
          throw new DraftAuctionLotNotFoundError();
        }

        const loaded = await this.loadSessionChildren(
          context.federation.id,
          session,
        );
        const coreState = this.assembler.assembleCoreState({
          context,
          session,
          ...loaded,
          openLot: lockedLot,
          viewerClubId: input.actorClubId,
          includeAllShortlists: true,
        });

        // Revalidação completa no backend (AUC-BID-01..04 + DRF-FIN-01)
        const validation = validateOpeningAuctionBid(coreState, {
          clubId: targetClubId,
          amount: input.amount,
          nowMs: now.getTime(),
        });
        if (!validation.valid) {
          throw new DraftRuleValidationError(
            'Lance rejeitado pelas regras oficiais do Leilão de Abertura.',
            validation.violations,
          );
        }

        const previousLeaderId = lockedLot.leaderClubId;
        const previousBidBigInt = lockedLot.currentBid;
        const player = context.players.find(
          (p) => p.id === lockedLot.playerId,
        )!;
        const bidderClub = context.clubs.find(
          (c) => c.clubId === targetClubId,
        )!;

        // Regra: FIN-ESC-01 / FIN-LED-06 — libera escrow do líder anterior e retém do novo líder em 1 transação ACID
        const bidLedgerRes = await this.postLedgerEntriesUseCase.execute({
          federationId: context.federation.id,
          lines: [
            {
              clubId: previousLeaderId,
              seasonId: context.season.id,
              direction: 'credit',
              amount: previousBidBigInt,
              escrowDelta: -previousBidBigInt,
              category: 'escrow_release',
              description: `Liberação de escrow superado no lote de ${player.name}`,
              causeRef: `draft-lot:${lockedLot.id}`,
              counterpartyLabel: `Draft · ${player.name}`,
              actorUserId: input.actorUserId,
              actorRole: mapActorRoleToLedgerRole(input.actorRole),
              idempotencyKey: buildCompactLedgerIdempotencyKey(
                'draft:er',
                session.id,
                idempotencyKey,
              ),
              metadata: { sessionId: session.id, lotId: lockedLot.id },
            },
            {
              clubId: bidderClub.clubId,
              seasonId: context.season.id,
              direction: 'debit',
              amount: bidAmountBigInt,
              escrowDelta: bidAmountBigInt,
              category: 'escrow_hold',
              description: `Reserva de escrow por lance em ${player.name}`,
              causeRef: `draft-lot:${lockedLot.id}`,
              counterpartyLabel: `Draft · ${player.name}`,
              actorUserId: input.actorUserId,
              actorRole: mapActorRoleToLedgerRole(input.actorRole),
              idempotencyKey: buildCompactLedgerIdempotencyKey(
                'draft:eh',
                session.id,
                idempotencyKey,
              ),
              minimumAvailableBalanceAfter: 0n,
              useInsufficientBalanceError: true,
              metadata: { sessionId: session.id, lotId: lockedLot.id },
            },
          ],
        });
        // Regra: A14-13 — atualiza saldos em memória sem recarregar 5k atletas do PostgreSQL
        this.applyLedgerBalancesToContext(
          context,
          bidLedgerRes?.accountsByClubId,
        );
        if (!bidLedgerRes?.accountsByClubId?.has(previousLeaderId)) {
          const prevClub = context.clubs.find(
            (c) => c.clubId === previousLeaderId,
          );
          if (prevClub) {
            prevClub.availableBalance += previousBidBigInt;
            prevClub.escrowReserved =
              prevClub.escrowReserved >= previousBidBigInt
                ? prevClub.escrowReserved - previousBidBigInt
                : 0n;
          }
        }
        if (!bidLedgerRes?.accountsByClubId?.has(bidderClub.clubId)) {
          bidderClub.availableBalance -= bidAmountBigInt;
          bidderClub.escrowReserved += bidAmountBigInt;
        }

        // Regra: AUC-SNP-01 — anti-sniping configurável por federação (nunca encurta o prazo restante)
        const antiWindowMs =
          session.configSnapshot.auctionAntiSnipingWindowSec * 1000;
        const antiExtMs =
          session.configSnapshot.auctionAntiSnipingExtensionSec * 1000;
        let timerEffect: PostCommitTimerEffect = { kind: 'none' };

        lockedLot.currentBid = bidAmountBigInt;
        lockedLot.leaderClubId = bidderClub.clubId;
        lockedLot.version += 1;
        lockedLot.updatedAt = now;

        const remainingMs = lockedLot.endsAt.getTime() - now.getTime();
        if (
          antiWindowMs > 0 &&
          antiExtMs > 0 &&
          remainingMs > 0 &&
          remainingMs <= antiWindowMs
        ) {
          const extendedEndsAt = new Date(
            Math.max(lockedLot.endsAt.getTime(), now.getTime() + antiExtMs),
          );
          if (extendedEndsAt.getTime() > lockedLot.endsAt.getTime()) {
            lockedLot.endsAt = extendedEndsAt;
            lockedLot.antiSnipingCount += 1;
            timerEffect = {
              kind: 'auction_lot_close',
              federationId: context.federation.id,
              seasonId: context.season.id,
              sessionId: session.id,
              lotId: lockedLot.id,
              lotVersion: lockedLot.version,
              runAt: lockedLot.endsAt,
              correlationId: this.random.uuid(),
            };
          }
        }

        await this.draftRepo.saveAuctionLot(lockedLot);

        const newBidRecord: DraftAuctionBidPersistedRecord = {
          id: this.random.uuid(),
          federationId: context.federation.id,
          sessionId: session.id,
          lotId: lockedLot.id,
          clubId: bidderClub.clubId,
          actorUserId: input.actorUserId,
          bidderName: input.actorName,
          amount: bidAmountBigInt,
          isInitialNomination: false,
          idempotencyKey,
          createdAt: now,
        };
        await this.draftRepo.createAuctionBid(newBidRecord);

        const seq = session.recordEventMutation(now);
        await this.draftRepo.saveSession(session);

        const activeAuctionDelta = this.buildAuctionLotWireFromPersisted(
          context,
          lockedLot,
          [newBidRecord, ...loaded.openLotBids],
        );
        const budgetDeltas = this.buildClubBudgetDeltasForBroadcast(
          context,
          session,
          [previousLeaderId, bidderClub.clubId],
          lockedLot,
        );

        await this.recordRoomEventAndOutbox({
          session,
          sequence: seq,
          action: 'auction_bid_placed',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: `${bidderClub.name} assumiu a liderança por ${player.name} com ${session.configSnapshot.currencySymbol} ${input.amount}.`,
          // Regra: T01-10 — propaga warnings consultivos (ex.: DRAFT_OVR_BALANCE_ADVISORY) também nos lances
          ruleWarningsCount: validation.warnings.length,
          payload: {
            lotId: lockedLot.id,
            clubId: bidderClub.clubId,
            amount: input.amount,
            endsAtMs: lockedLot.endsAt.getTime(),
            antiSnipingCount: lockedLot.antiSnipingCount,
          },
          deltaPatch: {
            ...(activeAuctionDelta
              ? { activeAuction: activeAuctionDelta }
              : {}),
            ...(budgetDeltas ? { clubBudgetUpdates: budgetDeltas } : {}),
          },
          now,
        });

        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect,
        };
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  /**
   * Liquida atomicamente o lote aberto do Leilão de Abertura (`AUC-LIQ-01`, `AUC-LIQ-02`).
   */
  async settleAuctionLot(
    input: DraftActorContext & {
      isSystemTimer?: boolean;
      expectedLotId?: string;
    },
  ): Promise<DraftRoomResponseDto> {
    if (!input.isSystemTimer) {
      this.assertCanControlRoom(input.actorRole);
    }
    const now = this.clock.now();

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        return this.settleAuctionLotInLockedTx({
          context,
          session,
          input,
          now,
        });
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  private async settleAuctionLotInLockedTx(params: {
    context: DraftFederationContext;
    session: DraftSession;
    input: DraftActorContext & {
      isSystemTimer?: boolean;
      expectedLotId?: string;
    };
    now: Date;
  }): Promise<{
    response: DraftRoomResponseDto;
    timerEffect: PostCommitTimerEffect;
  }> {
    const { context, session, input, now } = params;

    if (session.status !== 'live') {
      if (input.isSystemTimer) {
        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect: { kind: 'none' },
        };
      }
      throw new DraftInvalidStateError(
        'DRAFT_NOT_LIVE',
        'Somente é possível liquidar lotes com a Sala de Draft ao vivo.',
      );
    }

    const openLotRef = await this.draftRepo.findOpenAuctionLot({
      federationId: context.federation.id,
      sessionId: session.id,
    });
    if (!openLotRef) {
      if (input.isSystemTimer) {
        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect: { kind: 'none' },
        };
      }
      throw new DraftAuctionLotNotFoundError();
    }

    const lockedLot = await this.draftRepo.lockAuctionLotForUpdate({
      federationId: context.federation.id,
      lotId: openLotRef.id,
    });
    if (!lockedLot || lockedLot.status !== 'open') {
      if (input.isSystemTimer) {
        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect: { kind: 'none' },
        };
      }
      throw new DraftAuctionLotNotFoundError();
    }

    if (input.expectedLotId && lockedLot.id !== input.expectedLotId) {
      if (input.isSystemTimer) {
        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
          timerEffect: { kind: 'none' },
        };
      }
      throw new DraftConflictError(
        'O lote ativo mudou antes da confirmação de liquidação. Atualize a sala.',
        'DRAFT_AUCTION_LOT_CONFLICT',
      );
    }

    // Se disparo automático chegou antes do novo endsAt pós anti-sniping, ignora (job mais novo cuidará)
    if (input.isSystemTimer && now.getTime() < lockedLot.endsAt.getTime()) {
      return {
        response: await this.buildCurrentWireResponseInTx(
          context,
          session,
          input,
        ),
        timerEffect: { kind: 'none' },
      };
    }

    const winnerClub = context.clubs.find(
      (c) => c.clubId === lockedLot.leaderClubId,
    )!;
    const player = context.players.find((p) => p.id === lockedLot.playerId)!;
    const winningBid = lockedLot.currentBid;

    // Regra: AUC-LIQ-02 / FIN-ESC-01 — libera escrow + debita auction_win atomicamente
    const settleLedgerRes = await this.postLedgerEntriesUseCase.execute({
      federationId: context.federation.id,
      lines: [
        {
          clubId: winnerClub.clubId,
          seasonId: context.season.id,
          direction: 'credit',
          amount: winningBid,
          escrowDelta: -winningBid,
          category: 'escrow_release',
          description: `Conversão de escrow em arremate de ${player.name}`,
          causeRef: `draft-lot:${lockedLot.id}`,
          counterpartyLabel: `Draft · ${player.name}`,
          actorUserId: input.isSystemTimer ? null : input.actorUserId,
          actorRole: mapActorRoleToLedgerRole(
            input.isSystemTimer ? 'system' : input.actorRole,
          ),
          idempotencyKey: `draft-settle-release:${lockedLot.id}`,
          metadata: { sessionId: session.id, lotId: lockedLot.id },
        },
        {
          clubId: winnerClub.clubId,
          seasonId: context.season.id,
          direction: 'debit',
          amount: winningBid,
          escrowDelta: 0n,
          category: 'auction_win',
          description: `Arremate de ${player.name} no Leilão de Abertura (Pick #${lockedLot.overallPickNumber})`,
          causeRef: `draft-lot:${lockedLot.id}`,
          counterpartyLabel: `Draft · ${player.name}`,
          actorUserId: input.isSystemTimer ? null : input.actorUserId,
          actorRole: mapActorRoleToLedgerRole(
            input.isSystemTimer ? 'system' : input.actorRole,
          ),
          idempotencyKey: `draft-settle-win:${lockedLot.id}`,
          minimumAvailableBalanceAfter: 0n,
          useInsufficientBalanceError: true,
          metadata: {
            sessionId: session.id,
            lotId: lockedLot.id,
            playerId: player.id,
          },
        },
      ],
    });
    this.applyLedgerBalancesToContext(
      context,
      settleLedgerRes?.accountsByClubId,
    );
    if (!settleLedgerRes?.accountsByClubId?.has(winnerClub.clubId)) {
      winnerClub.escrowReserved =
        winnerClub.escrowReserved >= winningBid
          ? winnerClub.escrowReserved - winningBid
          : 0n;
    }

    lockedLot.status = 'settled';
    lockedLot.settledAt = now;
    lockedLot.version += 1;
    lockedLot.updatedAt = now;
    await this.draftRepo.saveAuctionLot(lockedLot);

    const pickId = this.random.uuid();
    await this.draftRepo.createPicks([
      {
        id: pickId,
        federationId: context.federation.id,
        sessionId: session.id,
        seasonId: context.season.id,
        slotIndex: lockedLot.slotIndex,
        overallPickNumber: lockedLot.overallPickNumber,
        roundNumber: lockedLot.roundNumber,
        clubId: winnerClub.clubId,
        playerId: player.id,
        origin: 'auction_win',
        winningBid,
        ruleVersion: session.configVersion,
        validationSummary: { lotId: lockedLot.id },
        idempotencyKey: `draft-lot-pick:${lockedLot.id}`,
        actorUserId: input.isSystemTimer ? null : input.actorUserId,
        actorName: input.actorName,
        createdAt: now,
      },
    ]);

    const salary = this.resolvePlayerSalaryForSeason(context, player.overall);
    const assignedClubPlayerId = this.random.uuid();
    const assignedSlot = await this.contextPort.assignDraftedPlayerToClub({
      id: assignedClubPlayerId,
      federationId: context.federation.id,
      seasonId: context.season.id,
      clubId: winnerClub.clubId,
      playerId: player.id,
      acquiredPrice: winningBid,
      salary,
      isPreAllocated: false,
      createdAt: now,
    });
    context.existingClubPlayers.push({
      id: assignedClubPlayerId,
      clubId: winnerClub.clubId,
      playerId: player.id,
      optSlotIndex: assignedSlot.optSlotIndex,
      shirtNumber: assignedSlot.shirtNumber,
      acquiredPrice: winningBid,
      salary,
      isPreAllocated: false,
      createdAt: now,
    });

    await this.draftRepo.removePlayerFromSessionShortlists({
      federationId: context.federation.id,
      sessionId: session.id,
      playerId: player.id,
      updatedAt: now,
    });

    // Regra: DRF-QUO-01 / DRF-VIA-01 / AUC-LIQ-02 — calcula contagem real pós-arremate e avança
    // o cronograma de nomeações (pulando clubes cheios e criando turnos extras para incompletos).
    const allPicksAfter = await this.draftRepo.listPicksBySession({
      federationId: context.federation.id,
      sessionId: session.id,
    });
    const picksCountByClub = new Map<string, number>();
    const draftedPlayerIds = new Set<string>();
    for (const p of allPicksAfter) {
      if (!p.playerId || p.origin === 'skipped') continue;
      draftedPlayerIds.add(p.playerId);
      picksCountByClub.set(p.clubId, (picksCountByClub.get(p.clubId) ?? 0) + 1);
    }
    const remainingPoolCount = context.players.filter(
      (pl) => !draftedPlayerIds.has(pl.id),
    ).length;
    const targetSquadSize = getTotalTargetPlayers(
      session.configSnapshot.positionCounts,
    );

    const prevScheduleLength = session.schedule.length;
    const advanced = advanceOpeningAuctionSchedule({
      schedule: session.schedule,
      completedSlotIndex: lockedLot.slotIndex,
      pickId,
      clubOrder: session.clubOrder,
      targetSquadSize,
      picksCountByClub,
      remainingPoolCount,
      pickTimerSeconds: session.configSnapshot.pickTimerSeconds,
      now,
    });
    const appendedSlots =
      advanced.nextSchedule.length > prevScheduleLength
        ? advanced.nextSchedule.slice(prevScheduleLength)
        : undefined;

    session.advanceSchedule({
      schedule: advanced.nextSchedule,
      currentSlotIndex: advanced.nextSlotIndex,
      turnStartedAt: advanced.turnStartedAt,
      turnEndsAt: advanced.turnEndsAt,
      updatedAt: now,
    });
    await this.draftRepo.saveSession(session);

    const playerCategory =
      resolveDraftPositionCategory(player.registeredPosition) ?? 'FWD';
    const settledPickDelta: DraftPickRecord = {
      id: pickId,
      federationId: context.federation.id,
      sequence: allPicksAfter.length,
      overallPickNumber: lockedLot.overallPickNumber,
      roundNumber: lockedLot.roundNumber,
      clubId: winnerClub.clubId,
      playerId: player.id,
      playerName: player.name,
      playerPosition: player.registeredPosition,
      category: playerCategory,
      overall: player.overall,
      nationality: player.nationality,
      originalClub: player.originalClubName ?? 'Sem Clube',
      source: 'auction_win',
      pricePaid: bigIntToSafeMonetaryNumber(winningBid),
      pickedByName: input.actorName,
      pickedAtMs: now.getTime(),
      configVersion: session.configVersion,
    };
    const budgetDeltas = this.buildClubBudgetDeltasForBroadcast(
      context,
      session,
      [winnerClub.clubId],
      null,
    );

    await this.recordRoomEventAndOutbox({
      session,
      sequence: session.sequence,
      action: 'auction_settled',
      actorUserId: input.isSystemTimer ? null : input.actorUserId,
      actorName: input.actorName,
      actorRole: input.isSystemTimer ? 'system' : input.actorRole,
      summary: `${winnerClub.name} arrematou ${player.name} por ${session.configSnapshot.currencySymbol} ${winningBid.toString()}.`,
      payload: {
        lotId: lockedLot.id,
        winnerClubId: winnerClub.clubId,
        playerId: player.id,
        winningBid: winningBid.toString(),
      },
      deltaPatch: {
        activeAuction: null,
        pick: settledPickDelta,
        slotUpdate: {
          slotIndex: lockedLot.slotIndex,
          status: 'picked',
          pickId,
        },
        nextActiveSlot: advanced.isCompleted
          ? null
          : (advanced.nextSchedule[advanced.nextSlotIndex] ?? null),
        ...(appendedSlots ? { appendedSlots } : {}),
        ...(budgetDeltas ? { clubBudgetUpdates: budgetDeltas } : {}),
      },
      now,
    });

    // Regra: PLT-AUD-01 (A14-14) — registra intervenção administrativa manual ao liquidar lote
    if (!input.isSystemTimer) {
      await this.recordAuditLogUseCase.execute({
        federationId: context.federation.id,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action: 'DRAFT_AUCTION_SETTLED_MANUALLY',
        entityType: 'DraftAuctionLot',
        entityId: lockedLot.id,
        after: {
          sessionId: session.id,
          winnerClubId: winnerClub.clubId,
          playerId: player.id,
          winningBid: winningBid.toString(),
        },
        ipAddress: input.ipAddress ?? null,
      });
    }

    let timerEffect: PostCommitTimerEffect = { kind: 'none' };
    if (advanced.isCompleted) {
      await this.completeDraftAndActivateSeasonInTx({
        context,
        session,
        actorUserId: input.isSystemTimer ? null : input.actorUserId,
        actorName: input.actorName,
        actorRole: input.isSystemTimer ? 'system' : input.actorRole,
        ipAddress: input.ipAddress ?? null,
        now,
      });
      context.season.status = 'active';
      timerEffect = { kind: 'cancel', sessionId: session.id };
    } else if (advanced.turnEndsAt) {
      timerEffect = {
        kind: 'turn_timeout',
        federationId: context.federation.id,
        seasonId: context.season.id,
        sessionId: session.id,
        slotIndex: advanced.nextSlotIndex,
        runAt: advanced.turnEndsAt,
        correlationId: this.random.uuid(),
      };
    }

    return {
      response: await this.buildCurrentWireResponseInTx(
        context,
        session,
        input,
      ),
      timerEffect,
    };
  }

  /**
   * Processa timeout oficial do turno (BullMQ worker ou acionado por admin) sob lock único `FOR UPDATE`.
   * Regras: DRF-TMO-01, AUC-AUT-01, AUC-CON-01 — zero TOCTOU entre leitura, escolha e escrita.
   */
  async resolveTurnTimeout(
    input: DraftActorContext & {
      isSystemTimer?: boolean;
      expectedSlotIndex?: number;
      expectedLotId?: string;
      forceAutoPick?: boolean;
    },
  ): Promise<DraftRoomResponseDto> {
    if (!input.isSystemTimer) {
      this.assertCanControlRoom(input.actorRole);
    }
    const now = this.clock.now();

    const { response, timerEffect } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );

        if (session.status !== 'live') {
          if (input.isSystemTimer) {
            return {
              response: await this.buildCurrentWireResponseInTx(
                context,
                session,
                input,
              ),
              timerEffect: { kind: 'none' } as PostCommitTimerEffect,
            };
          }
          throw new DraftInvalidStateError(
            'DRAFT_NOT_LIVE',
            'Somente é possível resolver timeout com a Sala de Draft ao vivo.',
          );
        }

        // Se há lote aberto no Leilão de Abertura, liquida atomicamente sob o mesmo lock
        const openLot = await this.draftRepo.findOpenAuctionLot({
          federationId: context.federation.id,
          sessionId: session.id,
        });
        if (session.mode === 'opening_auction' && openLot) {
          return this.settleAuctionLotInLockedTx({
            context,
            session,
            input: {
              ...input,
              expectedLotId: input.expectedLotId ?? openLot.id,
            },
            now,
          });
        }

        // Proteção contra corrida de turno (ex.: Snake com turnos consecutivos do mesmo clube)
        if (
          input.expectedSlotIndex !== undefined &&
          session.currentSlotIndex !== input.expectedSlotIndex
        ) {
          if (input.isSystemTimer) {
            return {
              response: await this.buildCurrentWireResponseInTx(
                context,
                session,
                input,
              ),
              timerEffect: { kind: 'none' } as PostCommitTimerEffect,
            };
          }
          throw new DraftConflictError(
            'O turno ativo já avançou antes da confirmação do timeout. Atualize a sala.',
            'DRAFT_PICK_CONFLICT',
          );
        }

        // Job automático antigo (ex.: após pause/resume) nunca dispara antes do prazo oficial do servidor
        if (
          input.isSystemTimer &&
          session.turnEndsAt &&
          now.getTime() < session.turnEndsAt.getTime()
        ) {
          return {
            response: await this.buildCurrentWireResponseInTx(
              context,
              session,
              input,
            ),
            timerEffect: { kind: 'none' } as PostCommitTimerEffect,
          };
        }

        const activeSlot = session.schedule[session.currentSlotIndex];
        if (!activeSlot || activeSlot.status !== 'active') {
          if (input.isSystemTimer) {
            return {
              response: await this.buildCurrentWireResponseInTx(
                context,
                session,
                input,
              ),
              timerEffect: { kind: 'none' } as PostCommitTimerEffect,
            };
          }
          throw new DraftInvalidStateError(
            'DRAFT_NO_ACTIVE_SLOT',
            'Não há turno ativo para executar auto-pick.',
          );
        }

        const loaded = await this.loadSessionChildren(
          context.federation.id,
          session,
        );
        const coreState = this.assembler.assembleCoreState({
          context,
          session,
          ...loaded,
          viewerClubId: null,
          includeAllShortlists: true,
        });

        const candidate = selectAutoPickCandidate(
          coreState,
          activeSlot.clubId,
          !input.forceAutoPick &&
            session.configSnapshot.timeoutPolicy === 'auto_pick_random_fit'
            ? 'random_fit'
            : 'best_fit',
          now.getTime(),
        );

        const deterministicKey = `draft-timeout:${session.id}:slot-${activeSlot.slotIndex}`;

        if (!candidate) {
          const picksCountByClub = new Map<string, number>();
          const draftedPlayerIds = new Set<string>();
          for (const p of loaded.picks) {
            if (!p.playerId || p.origin === 'skipped') continue;
            draftedPlayerIds.add(p.playerId);
            picksCountByClub.set(
              p.clubId,
              (picksCountByClub.get(p.clubId) ?? 0) + 1,
            );
          }
          const remainingPoolCount = context.players.filter(
            (pl) => !draftedPlayerIds.has(pl.id),
          ).length;
          const targetSquadSize = getTotalTargetPlayers(
            session.configSnapshot.positionCounts,
          );

          // Regra: DRF-TMO-01 / DRF-QUO-01 / SQD-TAC-01 (A14-06) — avalia avanço e deadlock
          // EM MEMÓRIA ANTES de gravar DraftPick(origin='skipped') ou mutar schedule[activeSlot],
          // preservando o slot 'active' para retomada limpa via POST /draft/resume após intervenção.
          const prevScheduleLength = session.schedule.length;
          const advanced =
            session.mode === 'opening_auction'
              ? advanceOpeningAuctionSchedule({
                  schedule: session.schedule,
                  completedSlotIndex: activeSlot.slotIndex,
                  pickId: null,
                  slotStatus: 'skipped',
                  clubOrder: session.clubOrder,
                  targetSquadSize,
                  picksCountByClub,
                  remainingPoolCount,
                  pickTimerSeconds: session.configSnapshot.pickTimerSeconds,
                  now,
                })
              : advanceTurnSchedule({
                  schedule: session.schedule,
                  completedSlotIndex: activeSlot.slotIndex,
                  slotStatus: 'skipped',
                  pickId: null,
                  pickTimerSeconds: session.configSnapshot.pickTimerSeconds,
                  now,
                });
          const appendedSlots =
            advanced.nextSchedule.length > prevScheduleLength
              ? advanced.nextSchedule.slice(prevScheduleLength)
              : undefined;

          const incompleteClubs = context.clubs
            .map((club) => ({
              clubId: club.clubId,
              name: club.name,
              count: picksCountByClub.get(club.clubId) ?? 0,
            }))
            .filter((item) => item.count < targetSquadSize);

          const incompleteUnderMinimum = incompleteClubs.filter(
            (item) => item.count < MIN_SQUAD_PLAYERS,
          );

          const otherIncompleteClubIds = session.clubOrder.filter(
            (cid) =>
              cid !== activeSlot.clubId &&
              (picksCountByClub.get(cid) ?? 0) < targetSquadSize,
          );
          const anyOtherIncompleteClubEligible = otherIncompleteClubIds.some(
            (cid) =>
              selectAutoPickCandidate(
                coreState,
                cid,
                'best_fit',
                now.getTime(),
              ) !== null,
          );

          // Deadlock real em dois cenários:
          // (1) Qualquer clube com < MIN_SQUAD_PLAYERS (11) quando avançar encerraria ou nenhum outro clube incompleto é elegível;
          // (2) Em opening_auction, qualquer clube incompleto (< targetSquadSize) quando nenhum outro clube incompleto é elegível
          //     (evita loop infinito de rodadas extras geradas por advanceOpeningAuctionSchedule quando todos estão bloqueados).
          const isUnderMinimumDeadlock =
            incompleteUnderMinimum.length > 0 &&
            (advanced.isCompleted || !anyOtherIncompleteClubEligible);
          const isOpeningAuctionStallDeadlock =
            session.mode === 'opening_auction' &&
            incompleteClubs.length > 0 &&
            !anyOtherIncompleteClubEligible;
          const isRoomDeadlocked =
            isUnderMinimumDeadlock || isOpeningAuctionStallDeadlock;

          if (isRoomDeadlocked) {
            const pauseSeq = session.pause({
              remainingMs: session.configSnapshot.pickTimerSeconds * 1000,
              pausedAt: now,
            });
            await this.draftRepo.saveSession(session);

            const affectedClubs =
              incompleteUnderMinimum.length > 0
                ? incompleteUnderMinimum
                : incompleteClubs;
            const summary = isUnderMinimumDeadlock
              ? `Deadlock detectado: ${incompleteUnderMinimum.length} clube(s) abaixo do mínimo de ${MIN_SQUAD_PLAYERS} atletas sem opções elegíveis. Sala pausada para intervenção administrativa.`
              : `Deadlock detectado no Leilão de Abertura: ${incompleteClubs.length} clube(s) incompleto(s) sem atletas elegíveis. Sala pausada para intervenção administrativa.`;

            await this.recordRoomEventAndOutbox({
              session,
              sequence: pauseSeq,
              action: 'room_paused',
              actorUserId: input.isSystemTimer ? null : input.actorUserId,
              actorName: input.actorName,
              actorRole: input.isSystemTimer ? 'system' : input.actorRole,
              summary,
              ruleWarningsCount: affectedClubs.length,
              payload: {
                deadlockDetected: true,
                slotIndex: activeSlot.slotIndex,
                incompleteClubs: affectedClubs,
              },
              now,
            });

            await this.recordAuditLogUseCase.execute({
              federationId: context.federation.id,
              actorUserId: input.isSystemTimer ? null : input.actorUserId,
              actorRole: input.isSystemTimer ? 'system' : input.actorRole,
              action: 'DRAFT_DEADLOCK_DETECTED',
              entityType: 'DraftSession',
              entityId: session.id,
              after: {
                slotIndex: activeSlot.slotIndex,
                incompleteUnderMinimum,
                incompleteClubs,
              },
              ipAddress: input.ipAddress ?? null,
            });

            return {
              response: await this.buildCurrentWireResponseInTx(
                context,
                session,
                input,
              ),
              timerEffect: {
                kind: 'cancel',
                sessionId: session.id,
              } as PostCommitTimerEffect,
            };
          }

          await this.draftRepo.createPicks([
            {
              id: this.random.uuid(),
              federationId: context.federation.id,
              sessionId: session.id,
              seasonId: context.season.id,
              slotIndex: activeSlot.slotIndex,
              overallPickNumber: activeSlot.overallPickNumber,
              roundNumber: activeSlot.roundNumber,
              clubId: activeSlot.clubId,
              playerId: null,
              origin: 'skipped',
              winningBid: null,
              ruleVersion: session.configVersion,
              validationSummary: { reason: 'no_eligible_candidate' },
              idempotencyKey: deterministicKey,
              actorUserId: input.isSystemTimer ? null : input.actorUserId,
              actorName: input.actorName,
              createdAt: now,
            },
          ]);

          session.advanceSchedule({
            schedule: advanced.nextSchedule,
            currentSlotIndex: advanced.nextSlotIndex,
            turnStartedAt: advanced.turnStartedAt,
            turnEndsAt: advanced.turnEndsAt,
            updatedAt: now,
          });
          await this.draftRepo.saveSession(session);

          await this.recordRoomEventAndOutbox({
            session,
            sequence: session.sequence,
            action: 'turn_skipped',
            actorUserId: input.isSystemTimer ? null : input.actorUserId,
            actorName: input.actorName,
            actorRole: input.isSystemTimer ? 'system' : input.actorRole,
            summary: `Pick #${activeSlot.overallPickNumber} pulado por ausência de atleta elegível.`,
            ruleWarningsCount: 1,
            payload: { slotIndex: activeSlot.slotIndex },
            deltaPatch: {
              slotUpdate: {
                slotIndex: activeSlot.slotIndex,
                status: 'skipped',
                pickId: null,
              },
              nextActiveSlot: advanced.isCompleted
                ? null
                : (advanced.nextSchedule[advanced.nextSlotIndex] ?? null),
              ...(appendedSlots ? { appendedSlots } : {}),
            },
            now,
          });

          if (!input.isSystemTimer) {
            await this.recordAuditLogUseCase.execute({
              federationId: context.federation.id,
              actorUserId: input.actorUserId,
              actorRole: input.actorRole,
              action: 'DRAFT_TIMEOUT_FORCED',
              entityType: 'DraftSession',
              entityId: session.id,
              after: {
                slotIndex: activeSlot.slotIndex,
                outcome: 'skipped',
              },
              ipAddress: input.ipAddress ?? null,
            });
          }

          let timerEffect: PostCommitTimerEffect = { kind: 'none' };
          if (advanced.isCompleted) {
            await this.completeDraftAndActivateSeasonInTx({
              context,
              session,
              actorUserId: input.isSystemTimer ? null : input.actorUserId,
              actorName: input.actorName,
              actorRole: input.isSystemTimer ? 'system' : input.actorRole,
              ipAddress: input.ipAddress ?? null,
              now,
            });
            context.season.status = 'active';
            timerEffect = { kind: 'cancel', sessionId: session.id };
          } else if (advanced.turnEndsAt) {
            timerEffect = {
              kind: 'turn_timeout',
              federationId: context.federation.id,
              seasonId: context.season.id,
              sessionId: session.id,
              slotIndex: advanced.nextSlotIndex,
              runAt: advanced.turnEndsAt,
              correlationId: this.random.uuid(),
            };
          }

          return {
            response: await this.buildCurrentWireResponseInTx(
              context,
              session,
              input,
            ),
            timerEffect,
          };
        }

        // Regra: PLT-AUD-01 (A14-14) — audita forçamento manual de timeout pelo organizador
        if (!input.isSystemTimer) {
          await this.recordAuditLogUseCase.execute({
            federationId: context.federation.id,
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
            action: 'DRAFT_TIMEOUT_FORCED',
            entityType: 'DraftSession',
            entityId: session.id,
            after: {
              slotIndex: activeSlot.slotIndex,
              clubId: activeSlot.clubId,
              playerId: candidate.player.id,
              mode: session.mode,
            },
            ipAddress: input.ipAddress ?? null,
          });
        }

        if (session.mode === 'opening_auction') {
          return this.executeAuctionNominationInLockedTx({
            context,
            session,
            input: {
              ...input,
              clubId: activeSlot.clubId,
              playerId: candidate.player.id,
              isSystemAutoNomination: true,
            },
            idempotencyKey: deterministicKey,
            now,
          });
        }

        return this.executeDraftPickInLockedTx({
          context,
          session,
          input: {
            ...input,
            clubId: activeSlot.clubId,
            playerId: candidate.player.id,
            source: candidate.source,
            isSystemAutoPick: true,
          },
          idempotencyKey: deterministicKey,
          now,
        });
      });

    await this.applyPostCommitEffects(timerEffect);
    return response;
  }

  /**
   * Re-sorteia a prévia do modo `balanced_auto` respeitando `maxPostDeployRerolls`,
   * injetando `serverNonce` CSPRNG anti-cherry-picking (`A14-05`), atualizando `clubOrder`
   * (`T01-05`) e registrando `audit_log` (`PLT-AUD-01`, `A14-14`).
   */
  async rerollBalancedDraft(
    input: DraftActorContext & { seedTag?: string; customSeed?: string },
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();
    const seedTag = normalizeOptionalSeedTag(input.seedTag ?? input.customSeed);

    const { response } = await this.transactionManagerService.execute(
      async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );
        if (session.status !== 'live' || session.mode !== 'balanced_auto') {
          throw new DraftInvalidStateError(
            'DRAFT_REROLL_UNSUPPORTED',
            'Re-sorteio só é permitido no modo Sorteio Balanceado ao vivo.',
          );
        }
        if (
          !session.configSnapshot.allowPostDeployReroll ||
          session.rerollCount >= session.configSnapshot.maxPostDeployRerolls
        ) {
          throw new DraftInvalidStateError(
            'DRAFT_REROLL_LIMIT_REACHED',
            'Limite máximo de re-sorteios pós-deploy atingido.',
            'DOMAIN_RULE',
          );
        }

        const previousSeed = session.configSnapshot.seed;
        const previousNonce = session.serverNonce;

        // Regra: DRF-CFG-01 (A14-05) — entropia CSPRNG obrigatória impede pré-simulação maliciosa
        const serverNonce = generateDraftServerNonce(this.random);
        const nextSeed = deriveAuditableBalancedSeed(
          seedTag ?? `reroll-${session.rerollCount + 1}`,
          serverNonce,
        );
        const parsed = this.assembler.parseSeasonDraftSetup(context);
        // Regra: T01-05 — não trava `orderedClubIds` antigo, permitindo que `resolveClubOrder`
        // re-sorteie `random_seed` mantendo `divisionId` reais intactos
        const { setup, draftConfig } = this.assembler.buildSetupContextForCore({
          context,
          parsed: { ...parsed, mode: 'balanced_auto', seed: nextSeed },
        });
        const nextVersion = session.configVersion + 1;
        const nextFingerprint = computeDraftSnapshotFingerprint(setup, {
          ...draftConfig,
          configVersion: nextVersion,
          seed: nextSeed,
        });
        const preview = simulateBalancedDraft(setup, {
          ...draftConfig,
          configVersion: nextVersion,
          seed: nextSeed,
        });

        const seq = session.applyBalancedReroll({
          nextSeed,
          nextFingerprint,
          serverNonce,
          preview,
          updatedAt: now,
        });
        await this.draftRepo.saveSession(session);

        await this.recordRoomEventAndOutbox({
          session,
          sequence: seq,
          action: 'balanced_rerolled',
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          summary: `Novo sorteio balanceado executado (seed ${nextSeed} · tentativa ${session.rerollCount}/${session.configSnapshot.maxPostDeployRerolls}).`,
          payload: {
            seed: nextSeed,
            serverNonce,
            ...(seedTag ? { seedTag } : {}),
            snapshotFingerprint: nextFingerprint,
            rerollCount: session.rerollCount,
            ovrSpread: preview.metrics.ovrSpread,
          },
          now,
        });

        // Regra: PLT-AUD-01 (A14-05, A14-14) — auditoria completa com seed, nonce e fingerprint
        await this.recordAuditLogUseCase.execute({
          federationId: context.federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'DRAFT_BALANCED_REROLLED',
          entityType: 'DraftSession',
          entityId: session.id,
          before: {
            seed: previousSeed,
            serverNonce: previousNonce,
            rerollCount: session.rerollCount - 1,
          },
          after: {
            seed: nextSeed,
            serverNonce,
            seedTag,
            snapshotFingerprint: nextFingerprint,
            rerollCount: session.rerollCount,
            ovrSpread: preview.metrics.ovrSpread,
          },
          ipAddress: input.ipAddress ?? null,
        });

        return {
          response: await this.buildCurrentWireResponseInTx(
            context,
            session,
            input,
          ),
        };
      },
    );

    await this.flushOutboxSafely();
    return response;
  }

  /**
   * Efetiva os elencos sorteados no modo `balanced_auto` (ou encerra a sala),
   * cria `ClubPlayer`s com salário `FIN-SAL-01`, inicializa `SquadGamePlan` 364B e ativa a temporada.
   */
  async finalizeDraftRoom(
    input: DraftActorContext,
  ): Promise<DraftRoomResponseDto> {
    this.assertCanControlRoom(input.actorRole);
    const now = this.clock.now();

    const { response, sessionId } =
      await this.transactionManagerService.execute(async () => {
        const { session, context } =
          await this.requireLockedSessionAndContextInTx(
            input.federationId,
            input.seasonId,
          );

        if (session.status === 'completed') {
          return {
            sessionId: session.id,
            response: await this.buildCurrentWireResponseInTx(
              context,
              session,
              input,
            ),
          };
        }

        let completeScheduleOverride: DraftTurnSlot[] | undefined;
        let completeSlotIndexOverride: number | undefined;

        if (session.mode === 'balanced_auto') {
          if (!session.balancedPreview) {
            throw new DraftInvalidStateError(
              'DRAFT_PREVIEW_MISSING',
              'Inicie a sala para gerar a prévia do sorteio balanceado antes de confirmar.',
            );
          }
          if (session.balancedPreview.hasHardRuleFailures) {
            throw new DraftRuleValidationError(
              'A simulação atual do sorteio balanceado possui violações bloqueantes. Execute um novo sorteio antes de finalizar.',
              [
                {
                  code: 'DRAFT_ROOM_GLOBAL_FEASIBILITY',
                  severity: 'error',
                  messageKey: 'draft.room.global_feasibility',
                  params: { seed: session.configSnapshot.seed },
                },
              ],
            );
          }

          const existingPlayerIds = new Set(
            context.existingClubPlayers.map((cp) => cp.playerId),
          );
          const newPicks: DraftPickPersistedRecord[] = [];
          const newClubPlayers: AssignDraftedClubPlayerInput[] = [];
          const clubCount = Math.max(
            1,
            session.balancedPreview.clubResults.length,
          );
          let pickCounter = 1;

          for (const clubResult of session.balancedPreview.clubResults) {
            for (const entry of clubResult.players) {
              if (
                entry.source === 'pre_allocated' ||
                existingPlayerIds.has(entry.player.id)
              ) {
                continue;
              }
              const currentPickNum = pickCounter++;
              newPicks.push({
                id: this.random.uuid(),
                federationId: context.federation.id,
                sessionId: session.id,
                seasonId: context.season.id,
                slotIndex: currentPickNum - 1,
                overallPickNumber: currentPickNum,
                roundNumber: Math.floor((currentPickNum - 1) / clubCount) + 1,
                clubId: clubResult.club.id,
                playerId: entry.player.id,
                origin: 'balanced_draw',
                winningBid: null,
                ruleVersion: session.configVersion,
                validationSummary: { seed: session.configSnapshot.seed },
                idempotencyKey: `draft-balanced:${session.id}:${entry.player.id}`,
                actorUserId: input.actorUserId,
                actorName: input.actorName,
                createdAt: now,
              });
              newClubPlayers.push({
                id: this.random.uuid(),
                federationId: context.federation.id,
                seasonId: context.season.id,
                clubId: clubResult.club.id,
                playerId: entry.player.id,
                acquiredPrice: 0n,
                salary: this.resolvePlayerSalaryForSeason(
                  context,
                  entry.player.overall,
                ),
                isPreAllocated: false,
                createdAt: now,
              });
            }
          }

          if (newPicks.length > 0) {
            await this.draftRepo.createPicks(newPicks);
          }
          if (newClubPlayers.length > 0) {
            await this.contextPort.assignDraftedPlayersBatch(newClubPlayers);
          }

          // Regra: AUC-RT-01 (A14-14) — passa schedule=[] direto para session.complete()
          // evitando advanceSchedule() extra que criava lacuna de sequence (#N -> #N+2)
          completeScheduleOverride = [];
          completeSlotIndexOverride = 0;
        } else {
          // Em modos interativos, só permite finalizar quando não há lote aberto nem slots pendentes
          const openLot = await this.draftRepo.findOpenAuctionLot({
            federationId: context.federation.id,
            sessionId: session.id,
          });
          if (openLot) {
            throw new DraftInvalidStateError(
              'DRAFT_AUCTION_LOT_OPEN',
              'Liquide o lote de leilão aberto antes de finalizar a sala.',
            );
          }
          const hasOpenSlot = session.schedule.some(
            (s) => s.status === 'pending' || s.status === 'active',
          );
          if (hasOpenSlot) {
            throw new DraftInvalidStateError(
              'DRAFT_SLOTS_PENDING',
              'Ainda existem turnos pendentes no quadro de picks.',
            );
          }
        }

        const finalizedContext = await this.completeDraftAndActivateSeasonInTx({
          context,
          session,
          actorUserId: input.actorUserId,
          actorName: input.actorName,
          actorRole: input.actorRole,
          ipAddress: input.ipAddress ?? null,
          scheduleOverride: completeScheduleOverride,
          currentSlotIndexOverride: completeSlotIndexOverride,
          now,
        });

        return {
          sessionId: session.id,
          response: await this.buildCurrentWireResponseInTx(
            finalizedContext,
            session,
            input,
          ),
        };
      });

    await this.applyPostCommitEffects({ kind: 'cancel', sessionId });
    return response;
  }

  /**
   * Atualiza a fila privada de prioridades (shortlist) de um clube.
   * Nunca dispara broadcast público (privacidade de estratégia).
   */
  async updateShortlist(
    input: DraftActorContext & {
      clubId?: string;
      playerIds: string[];
    },
  ): Promise<{ clubId: string; playerIds: string[] }> {
    const targetClubId = input.clubId ?? input.actorClubId ?? '';
    if (!targetClubId) {
      throw new DraftClubActionForbiddenError();
    }

    const now = this.clock.now();

    return this.transactionManagerService.execute(async () => {
      const { session, context } = await this.ensureLockedSessionAndContextInTx(
        {
          federationId: input.federationId,
          seasonId: input.seasonId,
          now,
          actorName: input.actorName,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
        },
      );

      // Regra: DRF-CFG-01 (A14-03) — impede alterar shortlist após encerramento do draft
      if (session.status === 'completed') {
        throw new DraftInvalidStateError(
          'DRAFT_ALREADY_COMPLETED',
          'Não é possível alterar a fila de prioridades após a conclusão do draft.',
        );
      }

      this.assertCanActForTargetClub({
        context,
        session,
        input,
        targetClubId,
      });

      // Regra: A14-18 — descarta atletas já draftados ou pré-alocados ao salvar shortlist
      const sessionPicks = await this.draftRepo.listPicksBySession({
        federationId: context.federation.id,
        sessionId: session.id,
      });
      const draftedIds = new Set<string>();
      for (const pick of sessionPicks) {
        if (pick.playerId && pick.origin !== 'skipped') {
          draftedIds.add(pick.playerId);
        }
      }
      for (const cp of context.existingClubPlayers) {
        draftedIds.add(cp.playerId);
      }

      const validPoolIds = new Set(context.players.map((p) => p.id));
      const deduplicated: string[] = [];
      const seen = new Set<string>();
      for (const id of input.playerIds) {
        if (
          validPoolIds.has(id) &&
          !draftedIds.has(id) &&
          !seen.has(id) &&
          deduplicated.length < DRAFT_MAX_SHORTLIST_LENGTH
        ) {
          seen.add(id);
          deduplicated.push(id);
        }
      }

      const saved = await this.draftRepo.upsertShortlist({
        id: this.random.uuid(),
        federationId: context.federation.id,
        sessionId: session.id,
        clubId: targetClubId,
        playerIds: deduplicated,
        updatedByUserId: input.actorUserId,
        updatedAt: now,
      });

      return {
        clubId: saved.clubId,
        playerIds: saved.playerIds,
      };
    });
  }

  // ============================================================================
  // Helpers privados
  // ============================================================================

  private assertCanControlRoom(role: FederationMemberRole): void {
    if (!canUserControlDraftRoom(role)) {
      throw new DraftRoomControlForbiddenError();
    }
  }

  private assertCanActForTargetClub(params: {
    context: DraftFederationContext;
    session: DraftSession;
    input: DraftActorContext;
    targetClubId: string;
  }): void {
    const targetClub = params.context.clubs.find(
      (c) => c.clubId === params.targetClubId,
    );
    if (!targetClub) {
      throw new DraftClubActionForbiddenError();
    }
    const targetClubIsVacant = targetClub.managerUserId === null;
    const allowed = canUserActForDraftClub({
      actorRole: params.input.actorRole,
      actorClubId: params.input.actorClubId,
      targetClubId: params.targetClubId,
      targetClubIsVacant,
      allowVacantClubs: params.session.allowVacantClubs,
    });
    if (!allowed) {
      throw new DraftClubActionForbiddenError();
    }
  }

  private resolvePlayerSalaryForSeason(
    context: DraftFederationContext,
    overall: number,
  ): bigint {
    const salariesEnabled =
      context.season.financesConfig['salariesEnabled'] !== false;
    if (!salariesEnabled) return 0n;
    const tiers = parseSharedOvrSalaryTiers(context.season.financesConfig);
    return resolveSharedSalaryPerRoundByOverall(overall, tiers).salaryPerRound;
  }

  private async requireContext(
    federationId: string,
    seasonId?: string,
    includeFinalizationData = false,
  ): Promise<DraftFederationContext> {
    const ctx = await this.contextPort.loadFederationDraftContext({
      federationId,
      seasonId,
      includeFinalizationData,
    });
    if (!ctx) {
      throw new DraftFederationNotFoundError();
    }
    if (!ctx.season) {
      throw new DraftSeasonNotFoundError();
    }
    return ctx;
  }

  /**
   * Regra: DRF-CFG-01 / CMP-TEM-01 (A14-03) — impede criação lazy de DraftSession(status='lobby')
   * ou reabertura de draft sobre temporadas `pre_deploy`, já ativas, encerradas ou com elencos prontos.
   */
  private assertSeasonEligibleForLiveDraftCreation(
    context: DraftFederationContext,
  ): void {
    if (
      deriveIsPreDrawnRoster(context.season) ||
      context.existingClubPlayers.some((cp) => !cp.isPreAllocated)
    ) {
      throw new DraftInvalidStateError(
        'DRAFT_ALREADY_COMPLETED',
        'Os elencos desta temporada já foram definidos (pré-sorteio ou draft anterior concluído).',
      );
    }
    if (context.season.status !== 'draft') {
      throw new DraftInvalidStateError(
        'DRAFT_SEASON_NOT_IN_DRAFT',
        'A temporada não está em fase de draft e não aceita abertura de Sala de Draft.',
      );
    }
    if (!deriveIsLiveDraftPending(context.season)) {
      throw new DraftInvalidStateError(
        'DRAFT_ALREADY_COMPLETED',
        'Esta temporada não possui Sala de Draft ao vivo pendente.',
      );
    }
  }

  /**
   * Garante existência da sessão, adquire lock `FOR UPDATE` e carrega o contexto da federação
   * **apenas 1 vez após o lock** (`A14-13`), usando `resolveActiveSeasonId` antes do lock para
   * eliminar over-fetching de 5.000 atletas sob concorrência (`READ COMMITTED`).
   * Bloqueia criação lazy em temporadas `pre_deploy`, `active` ou `finished` (`A14-03`).
   */
  private async ensureLockedSessionAndContextInTx(params: {
    federationId: string;
    seasonId?: string;
    now: Date;
    actorUserId: string | null;
    actorName: string;
    actorRole: FederationMemberRole;
  }): Promise<{ session: DraftSession; context: DraftFederationContext }> {
    const resolvedSeasonId = await this.contextPort.resolveActiveSeasonId({
      federationId: params.federationId,
      seasonId: params.seasonId,
    });
    if (!resolvedSeasonId) {
      // Delega a requireContext para distinguir corretamente FEDERATION_NOT_FOUND vs SEASON_NOT_FOUND
      await this.requireContext(params.federationId, params.seasonId);
      throw new DraftSeasonNotFoundError();
    }

    const existing = await this.draftRepo.findSessionBySeasonAndKind({
      federationId: params.federationId,
      seasonId: resolvedSeasonId,
      kind: 'initial',
    });

    if (existing) {
      const locked = await this.draftRepo.lockSessionForUpdate({
        federationId: params.federationId,
        sessionId: existing.id,
      });
      if (!locked) {
        throw new DraftInvalidStateError(
          'DRAFT_SESSION_NOT_FOUND',
          'Sessão de draft não encontrada.',
          'NOT_FOUND',
        );
      }
      const freshContext = await this.requireContext(
        params.federationId,
        locked.seasonId,
      );
      if (locked.status === 'completed') {
        return { session: locked, context: freshContext };
      }
      if (freshContext.season.status !== 'draft') {
        throw new DraftInvalidStateError(
          'DRAFT_SEASON_NOT_IN_DRAFT',
          'A temporada não está mais em fase de draft.',
        );
      }
      return { session: locked, context: freshContext };
    }

    const initialContext = await this.requireContext(
      params.federationId,
      resolvedSeasonId,
    );
    this.assertSeasonEligibleForLiveDraftCreation(initialContext);

    const blueprint = this.assembler.buildInitialBlueprint({
      context: initialContext,
    });
    const session = new DraftSession(
      {
        federationId: initialContext.federation.id,
        seasonId: initialContext.season.id,
        kind: 'initial',
        mode: blueprint.mode,
        status: 'lobby',
        allowVacantClubs: false,
        configVersion: blueprint.configSnapshot.configVersion,
        configSnapshot: blueprint.configSnapshot,
        snapshotFingerprint: blueprint.snapshotFingerprint,
        serverNonce: null,
        clubOrder: blueprint.clubOrder,
        schedule: blueprint.schedule,
        currentSlotIndex: 0,
        turnStartedAt: null,
        turnEndsAt: null,
        pausedRemainingMs: null,
        rerollCount: 0,
        balancedPreview: null,
        sequence: 1,
        version: 1,
        startedAt: null,
        completedAt: null,
        createdAt: params.now,
        updatedAt: params.now,
      },
      this.random.uuid(),
    );

    try {
      await this.draftRepo.createSession(session);
    } catch (error) {
      // Corrida simultânea na criação lazy da primeira sessão: re-busca e adquire lock
      if (
        error instanceof DraftConflictError &&
        error.code === 'DRAFT_SESSION_ALREADY_EXISTS'
      ) {
        const raced = await this.draftRepo.findSessionBySeasonAndKind({
          federationId: initialContext.federation.id,
          seasonId: initialContext.season.id,
          kind: 'initial',
        });
        if (raced) {
          const locked = await this.draftRepo.lockSessionForUpdate({
            federationId: initialContext.federation.id,
            sessionId: raced.id,
          });
          if (locked) {
            const freshContext = await this.requireContext(
              params.federationId,
              locked.seasonId,
            );
            return { session: locked, context: freshContext };
          }
        }
      }
      throw error;
    }

    // Persiste pré-alocações já existentes em club_players como DraftPick(origin='pre_allocated')
    if (blueprint.preAllocationPicks.length > 0) {
      await this.draftRepo.createPicks(
        blueprint.preAllocationPicks.map((pick) => ({
          id: this.random.uuid(),
          federationId: initialContext.federation.id,
          sessionId: session.id,
          seasonId: initialContext.season.id,
          slotIndex: null,
          overallPickNumber: 0,
          roundNumber: 0,
          clubId: pick.clubId,
          playerId: pick.playerId,
          origin: 'pre_allocated',
          winningBid: null,
          ruleVersion: session.configVersion,
          validationSummary: { preAllocated: true },
          idempotencyKey: `draft-prealloc:${session.id}:${pick.playerId}`,
          actorUserId: null,
          actorName: 'Pré-Alocação Oficial',
          createdAt: new Date(pick.pickedAtMs),
        })),
      );
    }

    await this.draftRepo.appendRoomEvent({
      id: this.random.uuid(),
      federationId: initialContext.federation.id,
      sessionId: session.id,
      sequence: 1,
      action: 'room_initialized',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      summary: `Sala de Draft inicializada (v${session.configVersion} • ${blueprint.clubOrder.length} clubes • seed ${blueprint.configSnapshot.seed}).`,
      configVersion: session.configVersion,
      ruleWarningsCount: 0,
      payload: { mode: session.mode },
      createdAt: params.now,
    });

    const locked = await this.draftRepo.lockSessionForUpdate({
      federationId: initialContext.federation.id,
      sessionId: session.id,
    });
    return { session: locked ?? session, context: initialContext };
  }

  /**
   * Localiza a sessão usando consulta mínima (`resolveActiveSeasonId`), adquire lock `FOR UPDATE`
   * e carrega o contexto da federação **uma única vez DEPOIS do lock** (`A14-13`), eliminando
   * a leitura duplicada antes do lock e garantindo visão fresca sob `READ COMMITTED`.
   */
  private async requireLockedSessionAndContextInTx(
    federationId: string,
    seasonId?: string,
  ): Promise<{ session: DraftSession; context: DraftFederationContext }> {
    const resolvedSeasonId = await this.contextPort.resolveActiveSeasonId({
      federationId,
      seasonId,
    });
    if (!resolvedSeasonId) {
      await this.requireContext(federationId, seasonId);
      throw new DraftSeasonNotFoundError();
    }

    const existing = await this.draftRepo.findSessionBySeasonAndKind({
      federationId,
      seasonId: resolvedSeasonId,
      kind: 'initial',
    });
    if (!existing) {
      throw new DraftInvalidStateError(
        'DRAFT_NOT_STARTED',
        'A Sala de Draft ainda não foi aberta.',
        'CONFLICT',
      );
    }
    const locked = await this.draftRepo.lockSessionForUpdate({
      federationId,
      sessionId: existing.id,
    });
    if (!locked) {
      throw new DraftInvalidStateError(
        'DRAFT_SESSION_NOT_FOUND',
        'Sessão de draft não encontrada.',
        'NOT_FOUND',
      );
    }
    const freshContext = await this.requireContext(
      federationId,
      locked.seasonId,
    );
    return { session: locked, context: freshContext };
  }

  private async completeDraftAndActivateSeasonInTx(params: {
    context: DraftFederationContext;
    session: DraftSession;
    actorUserId: string | null;
    actorName: string;
    actorRole: 'owner' | 'admin' | 'commissioner' | 'member' | 'system';
    ipAddress: string | null;
    scheduleOverride?: DraftTurnSlot[];
    currentSlotIndexOverride?: number;
    now: Date;
  }): Promise<DraftFederationContext> {
    const seq = params.session.complete({
      schedule: params.scheduleOverride,
      currentSlotIndex: params.currentSlotIndexOverride,
      completedAt: params.now,
    });
    await this.draftRepo.saveSession(params.session);

    // Regra: A14-13 / SQD-TAC-01 — carrega `attributes99` e `formationsJson` exclusivamente
    // na finalização do draft para inicializar SquadGamePlan 364B sem penalizar picks/lances.
    const freshCtx = await this.requireContext(
      params.context.federation.id,
      params.context.season.id,
      true,
    );
    const playerById = new Map(freshCtx.players.map((p) => [p.id, p]));
    const squadItems: InitializeClubSquadGamePlanItem[] = [];

    for (const club of freshCtx.clubs) {
      const clubPlayers = freshCtx.existingClubPlayers.filter(
        (cp) => cp.clubId === club.clubId,
      );
      if (clubPlayers.length < 11) continue;

      const roster = clubPlayers
        .map((cp, idx) => {
          const p = playerById.get(cp.playerId);
          if (!p || !p.attributes99) return null;
          return {
            playerId: p.id,
            optSlotIndex: cp.optSlotIndex ?? idx,
            registeredPosition: p.registeredPosition,
            playablePositions: p.playablePositions,
            overall: p.overall,
            attributes99: p.attributes99,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (roster.length >= 11) {
        squadItems.push({
          clubId: club.clubId,
          roster,
          optFormation:
            club.optClubIndex !== null
              ? (freshCtx.optFormationsByClubIndex.get(club.optClubIndex) ??
                null)
              : null,
          preserveOptStarterSlots: false,
        });
      }
    }

    if (squadItems.length > 0) {
      await this.initSquadGamePlansUseCase.execute({
        federationId: freshCtx.federation.id,
        seasonId: freshCtx.season.id,
        clubs: squadItems,
        createdAt: params.now,
      });
    }

    await this.contextPort.activateSeasonIfDraft({
      federationId: freshCtx.federation.id,
      seasonId: freshCtx.season.id,
      updatedAt: params.now,
    });
    freshCtx.season.status = 'active';

    await this.recordRoomEventAndOutbox({
      session: params.session,
      sequence: seq,
      action: 'room_completed',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      summary: `Draft concluído! Elencos salvos, planos táticos PES 6 inicializados e ${freshCtx.season.name} ativada.`,
      payload: {
        seasonId: freshCtx.season.id,
        seasonStatus: 'active',
        squadPlansCreated: squadItems.length,
      },
      deltaPatch: {
        activeAuction: null,
      },
      now: params.now,
    });

    await this.recordAuditLogUseCase.execute({
      federationId: freshCtx.federation.id,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      action: 'DRAFT_COMPLETED',
      entityType: 'DraftSession',
      entityId: params.session.id,
      after: {
        seasonId: freshCtx.season.id,
        mode: params.session.mode,
        configVersion: params.session.configVersion,
        squadPlansCreated: squadItems.length,
      },
      ipAddress: params.ipAddress,
    });

    return freshCtx;
  }

  private applyLedgerBalancesToContext(
    context: DraftFederationContext,
    accountsByClubId?: Map<
      string,
      { availableBalance: bigint; escrowReserved: bigint }
    >,
  ): void {
    if (!accountsByClubId || accountsByClubId.size === 0) return;
    for (const club of context.clubs) {
      const updated = accountsByClubId.get(club.clubId);
      if (updated) {
        club.availableBalance = updated.availableBalance;
        club.escrowReserved = updated.escrowReserved;
      }
    }
  }

  private buildAuctionLotWireFromPersisted(
    context: DraftFederationContext,
    lot: DraftAuctionLotPersistedRecord,
    bids: readonly DraftAuctionBidPersistedRecord[],
  ): DraftOpeningAuctionLot | undefined {
    const player = context.players.find((p) => p.id === lot.playerId);
    const category = player
      ? resolveDraftPositionCategory(player.registeredPosition)
      : null;
    if (!player || !category) return undefined;
    const clubById = new Map(context.clubs.map((c) => [c.clubId, c]));
    return {
      id: lot.id,
      slotIndex: lot.slotIndex,
      overallPickNumber: lot.overallPickNumber,
      roundNumber: lot.roundNumber,
      nominatedByClubId: lot.nominatedByClubId,
      playerId: player.id,
      playerName: player.name,
      playerPosition: player.registeredPosition,
      category,
      overall: player.overall,
      nationality: player.nationality,
      originalClub: player.originalClubName ?? 'Sem Clube',
      openingBid: bigIntToSafeMonetaryNumber(lot.openingBid),
      currentBid: bigIntToSafeMonetaryNumber(lot.currentBid),
      leadingClubId: lot.leaderClubId,
      minIncrement: bigIntToSafeMonetaryNumber(lot.minIncrement),
      endsAtMs: lot.endsAt.getTime(),
      bids: [...bids]
        .sort((a, b) => {
          if (a.amount !== b.amount) {
            return b.amount > a.amount ? 1 : -1;
          }
          return b.createdAt.getTime() - a.createdAt.getTime();
        })
        .map((b) => {
          const bidClub = clubById.get(b.clubId);
          return {
            id: b.id,
            clubId: b.clubId,
            clubName: bidClub?.name ?? 'Clube',
            clubAbbreviation: bidClub?.abbreviation ?? 'CLB',
            bidderName: b.bidderName,
            amount: bigIntToSafeMonetaryNumber(b.amount),
            createdAtMs: b.createdAt.getTime(),
            isInitialNomination: b.isInitialNomination,
          };
        }),
    };
  }

  /**
   * Regra: FIN-AUT-01 / A14-13 — só inclui deltas de caixa no broadcast público quando
   * o modo é `opening_auction` (transparência da mesa de leilão) ou `balanceVisibility !== 'club_and_admins'`.
   */
  private buildClubBudgetDeltasForBroadcast(
    context: DraftFederationContext,
    session: DraftSession,
    affectedClubIds: readonly string[],
    openLot: DraftAuctionLotPersistedRecord | null,
  ): DraftClubBudgetDeltaWireDto[] | undefined {
    const isRestrictedBalance =
      context.season.financesConfig['balanceVisibility'] === 'club_and_admins';
    if (isRestrictedBalance && session.mode !== 'opening_auction') {
      return undefined;
    }
    const uniqueIds = Array.from(new Set(affectedClubIds));
    const clubById = new Map(context.clubs.map((c) => [c.clubId, c]));
    const openLeaderClubId =
      openLot && openLot.status === 'open' ? openLot.leaderClubId : null;
    const openLeaderHeldEscrow =
      openLot && openLot.status === 'open' ? openLot.currentBid : 0n;

    const deltas: DraftClubBudgetDeltaWireDto[] = [];
    for (const cid of uniqueIds) {
      const club = clubById.get(cid);
      if (!club) continue;
      const effectiveRemaining =
        openLeaderClubId !== null && club.clubId === openLeaderClubId
          ? club.availableBalance + openLeaderHeldEscrow
          : club.availableBalance;
      deltas.push({
        clubId: club.clubId,
        remainingBudget: bigIntToSafeMonetaryNumber(effectiveRemaining),
        availableBalance: bigIntToSafeMonetaryNumber(club.availableBalance),
        escrowReserved: bigIntToSafeMonetaryNumber(club.escrowReserved),
      });
    }
    return deltas.length > 0 ? deltas : undefined;
  }

  private async recordRoomEventAndOutbox(params: {
    session: DraftSession;
    sequence: number;
    action: DraftRoomAuditAction;
    actorUserId: string | null;
    actorName: string;
    actorRole: 'owner' | 'admin' | 'commissioner' | 'member' | 'system';
    summary: string;
    ruleWarningsCount?: number;
    payload: JsonObject;
    deltaPatch?: Partial<
      Omit<
        DraftRoomRealtimeDeltaWireDto,
        | 'status'
        | 'sequence'
        | 'version'
        | 'configVersion'
        | 'currentSlotIndex'
        | 'turnStartedAtMs'
        | 'turnEndsAtMs'
        | 'pausedRemainingMs'
        | 'auditEntry'
      >
    >;
    now: Date;
  }): Promise<void> {
    const eventId = this.random.uuid();
    const ruleWarningsCount = params.ruleWarningsCount ?? 0;

    // Regra: AUC-RT-01 (A14-13) — monta delta leve aditivo para broadcast WS e catch-up `draft:sync`
    const delta: DraftRoomRealtimeDeltaWireDto = {
      status: params.session.status,
      sequence: params.sequence,
      version: params.session.version,
      configVersion: params.session.configVersion,
      currentSlotIndex: params.session.currentSlotIndex,
      turnStartedAtMs: params.session.turnStartedAt?.getTime() ?? null,
      turnEndsAtMs: params.session.turnEndsAt?.getTime() ?? null,
      pausedRemainingMs: params.session.pausedRemainingMs,
      auditEntry: {
        id: eventId,
        sequence: params.sequence,
        action: params.action,
        actorName: params.actorName,
        actorRole: params.actorRole,
        summary: params.summary,
        configVersion: params.session.configVersion,
        timestampMs: params.now.getTime(),
        ruleWarningsCount,
      },
      ...(params.deltaPatch ?? {}),
    };

    await this.draftRepo.appendRoomEvent({
      id: eventId,
      federationId: params.session.federationId,
      sessionId: params.session.id,
      sequence: params.sequence,
      action: params.action,
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      summary: params.summary,
      configVersion: params.session.configVersion,
      ruleWarningsCount,
      payload: {
        ...params.payload,
        delta: delta as unknown as JsonObject,
      },
      createdAt: params.now,
    });

    await this.enqueueOutboxEventUseCase.execute({
      federationId: params.session.federationId,
      aggregateType: 'DraftSession',
      aggregateId: params.session.id,
      eventType: 'DraftRoomUpdated',
      payload: {
        correlationId: this.random.uuid(),
        federationId: params.session.federationId,
        seasonId: params.session.seasonId,
        sessionId: params.session.id,
        sequence: params.sequence,
        action: params.action,
        status: params.session.status,
        delta: delta as unknown as JsonObject,
      },
    });
  }

  private async loadSessionChildren(
    federationId: string,
    session: DraftSession | null,
  ) {
    if (!session) {
      return {
        picks: [],
        openLot: null,
        openLotBids: [],
        shortlists: [],
        events: [],
      };
    }

    const [picks, openLot, shortlists, events] = await Promise.all([
      this.draftRepo.listPicksBySession({
        federationId,
        sessionId: session.id,
      }),
      this.draftRepo.findOpenAuctionLot({
        federationId,
        sessionId: session.id,
      }),
      this.draftRepo.listShortlistsBySession({
        federationId,
        sessionId: session.id,
      }),
      this.draftRepo.listRoomEvents({
        federationId,
        sessionId: session.id,
        limit: 120,
      }),
    ]);

    const openLotBids = openLot
      ? await this.draftRepo.listBidsByLot({ federationId, lotId: openLot.id })
      : [];

    return { picks, openLot, openLotBids, shortlists, events };
  }

  private async buildCurrentWireResponseInTx(
    context: DraftFederationContext,
    session: DraftSession,
    input: DraftActorContext,
  ): Promise<DraftRoomResponseDto> {
    const loaded = await this.loadSessionChildren(
      context.federation.id,
      session,
    );
    const roomState: DraftRoomState = this.assembler.assembleCoreState({
      context,
      session,
      ...loaded,
      viewerClubId: input.actorClubId,
      includeAllShortlists: false,
    });

    return this.assembler.buildWireResponse({
      context,
      session,
      roomState,
      viewerUserId: input.actorUserId,
      viewerRole: input.actorRole,
      viewerClubId: input.actorClubId,
      serverNowMs: this.clock.nowMs(),
    });
  }

  private async flushOutboxSafely(): Promise<void> {
    try {
      await this.outboxRelayService.flushRegistered();
    } catch (error) {
      this.logger.warn(
        `Falha ao drenar outbox do draft pós-commit (será reprocessado): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async applyPostCommitEffects(
    timerEffect: PostCommitTimerEffect,
  ): Promise<void> {
    await this.flushOutboxSafely();

    try {
      if (timerEffect.kind === 'cancel') {
        await this.draftTimerScheduler.cancelSessionTimers(
          timerEffect.sessionId,
        );
      } else if (timerEffect.kind === 'turn_timeout') {
        await this.draftTimerScheduler.scheduleTurnTimeout({
          federationId: timerEffect.federationId,
          seasonId: timerEffect.seasonId,
          sessionId: timerEffect.sessionId,
          slotIndex: timerEffect.slotIndex,
          runAt: timerEffect.runAt,
          correlationId: timerEffect.correlationId,
        });
      } else if (timerEffect.kind === 'auction_lot_close') {
        await this.draftTimerScheduler.scheduleAuctionLotClose({
          federationId: timerEffect.federationId,
          seasonId: timerEffect.seasonId,
          sessionId: timerEffect.sessionId,
          lotId: timerEffect.lotId,
          lotVersion: timerEffect.lotVersion,
          runAt: timerEffect.runAt,
          correlationId: timerEffect.correlationId,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Falha ao agendar timer pós-commit do draft: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
