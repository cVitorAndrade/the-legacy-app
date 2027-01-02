import {
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MIN_IDEMPOTENCY_KEY_LENGTH,
} from '@repo/contracts';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { MatchInvalidIdempotencyKeyError } from 'src/modules/match/application/errors/match.errors';
import { ApplyWalkoverUseCase } from 'src/modules/match/application/use-cases/apply-walkover/apply-walkover.use-case';
import { ConfirmMatchReportUseCase } from 'src/modules/match/application/use-cases/confirm-match-report/confirm-match-report.use-case';
import { GetFederationMatchesOverviewUseCase } from 'src/modules/match/application/use-cases/get-federation-matches-overview/get-federation-matches-overview.use-case';
import { GetMatchDetailUseCase } from 'src/modules/match/application/use-cases/get-match-detail/get-match-detail.use-case';
import { ManageCompetitionRoundsUseCase } from 'src/modules/match/application/use-cases/manage-competition-rounds/manage-competition-rounds.use-case';
import { ManageConflictEvidenceUseCase } from 'src/modules/match/application/use-cases/manage-conflict-evidence/manage-conflict-evidence.use-case';
import { ManageMatchScheduleUseCase } from 'src/modules/match/application/use-cases/manage-match-schedule/manage-match-schedule.use-case';
import { OpenMatchConflictUseCase } from 'src/modules/match/application/use-cases/open-match-conflict/open-match-conflict.use-case';
import { RectifyMatchUseCase } from 'src/modules/match/application/use-cases/rectify-match/rectify-match.use-case';
import { ResolveMatchConflictUseCase } from 'src/modules/match/application/use-cases/resolve-match-conflict/resolve-match-conflict.use-case';
import { SubmitMatchReportUseCase } from 'src/modules/match/application/use-cases/submit-match-report/submit-match-report.use-case';
import type { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { CurrentFederationAccess } from 'src/shared/infrastructure/http/decorators/current-federation-access.decorator';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import {
  FederationRoles,
  RequireFederationMember,
} from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import {
  AcceptMatchScheduleRequestDto,
  AddConflictAttachmentDto,
  ApplyWalkoverRequestDto,
  CloseCompetitionRoundRequestDto,
  ConfirmMatchReportRequestDto,
  ExtendCompetitionRoundRequestDto,
  GetMatchesOverviewQueryDto,
  OpenCompetitionRoundRequestDto,
  OpenMatchConflictRequestDto,
  ProposeMatchScheduleRequestDto,
  RectifyMatchRequestDto,
  RequestConflictEvidenceDto,
  ResolveMatchConflictRequestDto,
  SubmitMatchReportRequestDto,
  UpdateCompetitionRoundRequestDto,
} from '../dtos/match.dto';

function requireIdempotencyKeyHeader(raw: string | undefined): string {
  const key = raw?.trim() ?? '';
  if (
    key.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
    key.length > MAX_IDEMPOTENCY_KEY_LENGTH
  ) {
    throw new MatchInvalidIdempotencyKeyError(
      `O cabeçalho Idempotency-Key é obrigatório e deve ter entre ${MIN_IDEMPOTENCY_KEY_LENGTH} e ${MAX_IDEMPOTENCY_KEY_LENGTH} caracteres.`,
    );
  }
  return key;
}

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, PLT-TEN-03, MAT-RPT-01, MAT-AUT-01, MAT-WO-01, MAT-RET-01, MAT-PRZ-01
 * Endpoints autenticados e multi-tenant da Central de Jogos, Súmula, Arbitragem e Rodadas.
 */
@Controller('federations/:federationId')
export class FederationMatchesController {
  constructor(
    private readonly getOverviewUseCase: GetFederationMatchesOverviewUseCase,
    private readonly getMatchDetailUseCase: GetMatchDetailUseCase,
    private readonly manageScheduleUseCase: ManageMatchScheduleUseCase,
    private readonly submitReportUseCase: SubmitMatchReportUseCase,
    private readonly confirmReportUseCase: ConfirmMatchReportUseCase,
    private readonly openConflictUseCase: OpenMatchConflictUseCase,
    private readonly resolveConflictUseCase: ResolveMatchConflictUseCase,
    private readonly manageEvidenceUseCase: ManageConflictEvidenceUseCase,
    private readonly applyWalkoverUseCase: ApplyWalkoverUseCase,
    private readonly rectifyMatchUseCase: RectifyMatchUseCase,
    private readonly manageRoundsUseCase: ManageCompetitionRoundsUseCase,
  ) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('matches')
  @HttpCode(HttpStatus.OK)
  async getMatchesOverview(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: GetMatchesOverviewQueryDto,
  ) {
    return this.getOverviewUseCase.execute({
      federationId: access.federationId,
      viewerUserId: user.id,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      seasonId: query.seasonId,
      competitionId: query.competitionId,
      stageId: query.stageId,
      roundNumber: query.roundNumber,
      groupId: query.groupId,
      status: query.status,
      onlyMyClub: query.onlyMyClub,
      search: query.search,
      page: query.page,
      limit: query.limit,
    });
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('matches/:matchId')
  @HttpCode(HttpStatus.OK)
  async getMatchDetail(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
  ) {
    return this.getMatchDetailUseCase.execute({
      federationId: access.federationId,
      matchId,
      viewerUserId: user.id,
      viewerRole: access.role,
      viewerClubId: access.clubId,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('matches/:matchId/schedule')
  @HttpCode(HttpStatus.OK)
  async proposeSchedule(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Body() body: ProposeMatchScheduleRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageScheduleUseCase.propose({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      scheduledAtIso: body.scheduledAt,
      serverRoom: body.serverRoom ?? null,
      note: body.note ?? null,
      expectedVersion: body.expectedVersion,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('matches/:matchId/schedule/accept')
  @HttpCode(HttpStatus.OK)
  async acceptSchedule(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Body() body: AcceptMatchScheduleRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageScheduleUseCase.accept({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      expectedVersion: body.expectedVersion,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 25, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('matches/:matchId/reports')
  @HttpCode(HttpStatus.CREATED)
  async submitReport(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Body() body: SubmitMatchReportRequestDto,
    @Ip() ipAddress: string,
  ) {
    const idempotencyKey = requireIdempotencyKeyHeader(idempotencyKeyHeader);
    return this.submitReportUseCase.execute({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      idempotencyKey,
      expectedVersion: body.expectedVersion,
      homeScore: body.homeScore,
      awayScore: body.awayScore,
      penaltiesHome: body.penaltiesHome ?? null,
      penaltiesAway: body.penaltiesAway ?? null,
      wentToExtraTime: body.wentToExtraTime ?? false,
      events: body.events?.map((e) => ({
        clubId: e.clubId,
        playerId: e.playerId ?? null,
        relatedPlayerId: e.relatedPlayerId ?? null,
        type: e.type,
        goalStyle: e.goalStyle ?? null,
        minute: e.minute ?? null,
      })),
      appearances: body.appearances ?? null,
      motmPlayerId: body.motmPlayerId ?? null,
      technicalStats: body.technicalStats ?? null,
      note: body.note ?? null,
      isWalkoverRequest: body.isWalkoverRequest ?? false,
      walkoverWinnerSide: body.walkoverWinnerSide ?? null,
      method: body.method,
      attachmentIds: body.attachmentIds ?? [],
      homologateDirectly: body.homologateDirectly ?? false,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 25, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('matches/:matchId/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmReport(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Body() body: ConfirmMatchReportRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.confirmReportUseCase.execute({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      expectedVersion: body.expectedVersion,
      idempotencyKey: idempotencyKeyHeader?.trim() || undefined,
      mode: body.mode,
      complement: body.complement
        ? {
            events: body.complement.events?.map((e) => ({
              clubId: e.clubId,
              playerId: e.playerId ?? null,
              relatedPlayerId: e.relatedPlayerId ?? null,
              type: e.type,
              goalStyle: e.goalStyle ?? null,
              minute: e.minute ?? null,
            })),
            appearances: body.complement.appearances ?? null,
            motmPlayerId: body.complement.motmPlayerId ?? null,
            technicalStats: body.complement.technicalStats ?? null,
            note: body.complement.note ?? null,
            attachmentIds: body.complement.attachmentIds ?? [],
          }
        : undefined,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('matches/:matchId/conflicts')
  @HttpCode(HttpStatus.CREATED)
  async openConflict(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Body() body: OpenMatchConflictRequestDto,
    @Ip() ipAddress: string,
  ) {
    const idempotencyKey = requireIdempotencyKeyHeader(idempotencyKeyHeader);
    return this.openConflictUseCase.execute({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      expectedVersion: body.expectedVersion,
      idempotencyKey,
      reason: body.reason,
      scopeOverride: body.scopeOverride,
      counterReport: body.counterReport
        ? {
            homeScore: body.counterReport.homeScore,
            awayScore: body.counterReport.awayScore,
            penaltiesHome: body.counterReport.penaltiesHome ?? null,
            penaltiesAway: body.counterReport.penaltiesAway ?? null,
            wentToExtraTime: body.counterReport.wentToExtraTime ?? false,
            events: body.counterReport.events?.map((e) => ({
              clubId: e.clubId,
              playerId: e.playerId ?? null,
              relatedPlayerId: e.relatedPlayerId ?? null,
              type: e.type,
              goalStyle: e.goalStyle ?? null,
              minute: e.minute ?? null,
            })),
            appearances: body.counterReport.appearances ?? null,
            motmPlayerId: body.counterReport.motmPlayerId ?? null,
            technicalStats: body.counterReport.technicalStats ?? null,
            note: body.counterReport.note ?? null,
            method: body.counterReport.method,
            attachmentIds: body.counterReport.attachmentIds ?? [],
          }
        : undefined,
      ipAddress,
    });
  }

  // Regra: MAT-AUT-01 — comissário pode acessar esta rota (quando habilitado), mas conflito de interesse e vereditos W.O. são bloqueados no domínio
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(
    FederationMemberRole.OWNER,
    FederationMemberRole.ADMIN,
    FederationMemberRole.COMMISSIONER,
  )
  @Post('matches/:matchId/conflicts/:conflictId/resolve')
  @HttpCode(HttpStatus.OK)
  async resolveConflict(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Param('conflictId', new ParseUUIDPipe()) conflictId: string,
    @Body() body: ResolveMatchConflictRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.resolveConflictUseCase.execute({
      federationId: access.federationId,
      matchId,
      conflictId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      expectedMatchVersion: body.expectedMatchVersion,
      expectedConflictVersion: body.expectedConflictVersion,
      verdict: body.verdict,
      justification: body.justification,
      customScore: body.customScore
        ? {
            homeScore: body.customScore.homeScore,
            awayScore: body.customScore.awayScore,
            penaltiesHome: body.customScore.penaltiesHome ?? null,
            penaltiesAway: body.customScore.penaltiesAway ?? null,
            wentToExtraTime: body.customScore.wentToExtraTime ?? false,
            events: body.customScore.events?.map((e) => ({
              clubId: e.clubId,
              playerId: e.playerId ?? null,
              relatedPlayerId: e.relatedPlayerId ?? null,
              type: e.type,
              goalStyle: e.goalStyle ?? null,
              minute: e.minute ?? null,
            })),
            appearances: body.customScore.appearances ?? null,
            motmPlayerId: body.customScore.motmPlayerId ?? null,
            technicalStats: body.customScore.technicalStats ?? null,
          }
        : undefined,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(
    FederationMemberRole.OWNER,
    FederationMemberRole.ADMIN,
    FederationMemberRole.COMMISSIONER,
  )
  @Post('matches/:matchId/conflicts/:conflictId/evidence-requests')
  @HttpCode(HttpStatus.CREATED)
  async requestConflictEvidence(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Param('conflictId', new ParseUUIDPipe()) conflictId: string,
    @Body() body: RequestConflictEvidenceDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageEvidenceUseCase.requestEvidence({
      federationId: access.federationId,
      matchId,
      conflictId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      targetSide: body.targetSide,
      message: body.message,
      dueAtIso: body.dueAt ?? null,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('matches/:matchId/conflicts/:conflictId/attachments')
  @HttpCode(HttpStatus.CREATED)
  async addConflictAttachment(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Param('conflictId', new ParseUUIDPipe()) conflictId: string,
    @Body() body: AddConflictAttachmentDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageEvidenceUseCase.addAttachment({
      federationId: access.federationId,
      matchId,
      conflictId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      evidenceRequestId: body.evidenceRequestId ?? null,
      storageKey: body.storageKey,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
      sha256: body.sha256,
      originalFileName: body.originalFileName ?? null,
      note: body.note ?? null,
      ipAddress,
    });
  }

  // Regra: MAT-WO-01, MAT-AUT-01 — W.O. oficial exclusivo owner/admin (vedado a commissioner)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('matches/:matchId/walkover')
  @HttpCode(HttpStatus.OK)
  async applyWalkover(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Body() body: ApplyWalkoverRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.applyWalkoverUseCase.execute({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      expectedVersion: body.expectedVersion,
      outcomeKind: body.outcomeKind,
      justification: body.justification,
      ipAddress,
    });
  }

  // Regra: MAT-RET-01, MAT-AUT-01 — Retificação administrativa exclusiva owner/admin em temporada ativa
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('matches/:matchId/rectify')
  @HttpCode(HttpStatus.OK)
  async rectifyMatch(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('matchId', new ParseUUIDPipe()) matchId: string,
    @Body() body: RectifyMatchRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.rectifyMatchUseCase.execute({
      federationId: access.federationId,
      matchId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      expectedVersion: body.expectedVersion,
      justification: body.justification,
      outcomeKind: body.outcomeKind,
      homeScore: body.homeScore ?? null,
      awayScore: body.awayScore ?? null,
      penaltiesHome: body.penaltiesHome ?? null,
      penaltiesAway: body.penaltiesAway ?? null,
      events: body.events?.map((e) => ({
        clubId: e.clubId,
        playerId: e.playerId ?? null,
        relatedPlayerId: e.relatedPlayerId ?? null,
        type: e.type,
        goalStyle: e.goalStyle ?? null,
        minute: e.minute ?? null,
      })),
      appearances: body.appearances ?? null,
      motmPlayerId: body.motmPlayerId ?? null,
      technicalStats: body.technicalStats ?? null,
      ipAddress,
    });
  }

  // =========================================================================
  // Painel de Calendário & Rodadas (CMP-CAL-02, MAT-PRZ-01, MAT-AUT-01)
  // =========================================================================

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('competitions/:competitionId/rounds')
  @HttpCode(HttpStatus.OK)
  async listCompetitionRounds(
    @CurrentFederationAccess() access: FederationAccessContext,
    @Param('competitionId', new ParseUUIDPipe()) competitionId: string,
  ) {
    return this.manageRoundsUseCase.listByCompetition({
      federationId: access.federationId,
      competitionId,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('rounds/:roundId/open')
  @HttpCode(HttpStatus.OK)
  async openRound(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Body() body: OpenCompetitionRoundRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageRoundsUseCase.openRound({
      federationId: access.federationId,
      roundId,
      actorUserId: user.id,
      actorRole: access.role,
      expectedVersion: body.expectedVersion,
      opensAtIso: body.opensAt,
      closesAtIso: body.closesAt,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Patch('rounds/:roundId')
  @HttpCode(HttpStatus.OK)
  async updateRoundSchedule(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Body() body: UpdateCompetitionRoundRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageRoundsUseCase.updateSchedule({
      federationId: access.federationId,
      roundId,
      actorUserId: user.id,
      actorRole: access.role,
      expectedVersion: body.expectedVersion,
      opensAtIso: body.opensAt,
      closesAtIso: body.closesAt,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('rounds/:roundId/extend')
  @HttpCode(HttpStatus.OK)
  async extendRoundOnce(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Body() body: ExtendCompetitionRoundRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageRoundsUseCase.extendRoundOnce({
      federationId: access.federationId,
      roundId,
      actorUserId: user.id,
      actorRole: access.role,
      expectedVersion: body.expectedVersion,
      extendHours: body.extendHours,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('rounds/:roundId/close')
  @HttpCode(HttpStatus.OK)
  async closeRound(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Body() body: CloseCompetitionRoundRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageRoundsUseCase.closeRound({
      federationId: access.federationId,
      roundId,
      actorUserId: user.id,
      actorRole: access.role,
      expectedVersion: body.expectedVersion,
      ipAddress,
    });
  }
}
