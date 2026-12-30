import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { DraftInvalidStateError } from 'src/modules/draft/application/errors/draft.errors';
import { DraftRoomOrchestratorService } from 'src/modules/draft/application/services/draft-room-orchestrator.service';
import {
  DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH,
  DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH,
} from 'src/modules/draft/domain/enums/draft.enum';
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
  ChangeLobbyDraftModeRequestDto,
  DryRunDraftActionRequestDto,
  GetDraftRoomQueryDto,
  ListDraftEventsQueryDto,
  NominateOpeningAuctionRequestDto,
  PlaceOpeningAuctionBidRequestDto,
  RerollBalancedDraftRequestDto,
  ResolveDraftTimeoutRequestDto,
  SettleAuctionLotRequestDto,
  StartDraftRoomRequestDto,
  SubmitDraftPickRequestDto,
  UpdateDraftShortlistRequestDto,
  UpdateLobbyAuctionConfigRequestDto,
} from '../dtos/draft.dto';

function resolveIdempotencyKey(
  headerKey: string | undefined,
  bodyKey: string | undefined,
): string {
  const candidate = (headerKey ?? bodyKey ?? '').trim();
  if (
    candidate.length < DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH ||
    candidate.length > DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH
  ) {
    throw new DraftInvalidStateError(
      'INVALID_IDEMPOTENCY_KEY',
      `O cabeçalho Idempotency-Key é obrigatório e deve ter entre ${DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH} e ${DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH} caracteres.`,
      'BAD_INPUT',
    );
  }
  return candidate;
}

@Controller('federations/:federationId/draft')
export class FederationDraftController {
  constructor(private readonly orchestrator: DraftRoomOrchestratorService) {}

  // Regra: seguranca-de-aplicacao (A14-12) — rate limit explícito em todas as rotas HTTP de /draft
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get()
  @HttpCode(HttpStatus.OK)
  async getDraftRoom(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: GetDraftRoomQueryDto,
  ) {
    return this.orchestrator.getDraftRoom({
      federationId: access.federationId,
      seasonId: query.seasonId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
    });
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('events')
  @HttpCode(HttpStatus.OK)
  async listDraftEvents(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListDraftEventsQueryDto,
  ) {
    return this.orchestrator.listDraftEvents({
      federationId: access.federationId,
      seasonId: query.seasonId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      afterSequence: query.afterSequence,
      limit: query.limit,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('dry-run')
  @HttpCode(HttpStatus.OK)
  async dryRunAction(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: DryRunDraftActionRequestDto,
  ) {
    return this.orchestrator.dryRunAction({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      kind: body.kind,
      clubId: body.clubId,
      playerId: body.playerId,
      amount: body.amount,
    });
  }

  // Regra: DRF-AUT-01 — controles de sala restritos a owner/admin (guard + domínio)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Patch('lobby/mode')
  @HttpCode(HttpStatus.OK)
  async changeLobbyMode(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ChangeLobbyDraftModeRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.changeLobbyMode({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      mode: body.mode,
    });
  }

  // Regra: DRF-FIN-01 / DRF-AUT-01 (A14-02) — ajustes de piso/fator/tabela OVR/orçamentos no Lobby
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Patch('lobby/auction-config')
  @HttpCode(HttpStatus.OK)
  async updateLobbyAuctionConfig(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpdateLobbyAuctionConfigRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.updateLobbyAuctionConfig({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      openingBidMode: body.openingBidMode,
      fixedOpeningBid: body.fixedOpeningBid,
      openingBidOvrPercent: body.openingBidOvrPercent,
      minBidIncrement: body.minBidIncrement,
      auctionLotTimerSeconds: body.auctionLotTimerSeconds,
      auctionAntiSnipingWindowSec: body.auctionAntiSnipingWindowSec,
      auctionAntiSnipingExtensionSec: body.auctionAntiSnipingExtensionSec,
      ovrReferenceValueEnabled: body.ovrReferenceValueEnabled,
      ovrReferenceValueTiers: body.ovrReferenceValueTiers,
      clubBudgetAdjustments: body.clubBudgetAdjustments,
    });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('start')
  @HttpCode(HttpStatus.OK)
  async startDraftRoom(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: StartDraftRoomRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.startDraftRoom({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      allowVacantClubs: body.allowVacantClubs === true,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('pause')
  @HttpCode(HttpStatus.OK)
  async pauseDraftRoom(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.pauseDraftRoom({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('resume')
  @HttpCode(HttpStatus.OK)
  async resumeDraftRoom(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.resumeDraftRoom({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('picks')
  @HttpCode(HttpStatus.OK)
  async submitDraftPick(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SubmitDraftPickRequestDto,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.submitDraftPick({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      clubId: body.clubId,
      playerId: body.playerId,
      idempotencyKey: resolveIdempotencyKey(
        idempotencyKeyHeader,
        body.idempotencyKey,
      ),
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('auction/nominate')
  @HttpCode(HttpStatus.OK)
  async nominateAuctionPlayer(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: NominateOpeningAuctionRequestDto,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.nominateAuctionPlayer({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      clubId: body.clubId,
      playerId: body.playerId,
      openingBidOverride: body.openingBidOverride,
      idempotencyKey: resolveIdempotencyKey(
        idempotencyKeyHeader,
        body.idempotencyKey,
      ),
    });
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Post('auction/bids')
  @HttpCode(HttpStatus.OK)
  async placeAuctionBid(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: PlaceOpeningAuctionBidRequestDto,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.placeAuctionBid({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      clubId: body.clubId,
      amount: body.amount,
      idempotencyKey: resolveIdempotencyKey(
        idempotencyKeyHeader,
        body.idempotencyKey,
      ),
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('auction/settle')
  @HttpCode(HttpStatus.OK)
  async settleAuctionLot(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SettleAuctionLotRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.settleAuctionLot({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      expectedLotId: body?.expectedLotId,
    });
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('timeout')
  @HttpCode(HttpStatus.OK)
  async resolveTimeout(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ResolveDraftTimeoutRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.resolveTurnTimeout({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      forceAutoPick: body.forceAutoPick === true,
      expectedSlotIndex: body.expectedSlotIndex,
      expectedLotId: body.expectedLotId,
    });
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('balanced/reroll')
  @HttpCode(HttpStatus.OK)
  async rerollBalanced(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: RerollBalancedDraftRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.rerollBalancedDraft({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      seedTag: body.seedTag ?? body.customSeed,
    });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('finalize')
  @HttpCode(HttpStatus.OK)
  async finalizeDraft(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.orchestrator.finalizeDraftRoom({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Put('shortlist')
  @HttpCode(HttpStatus.OK)
  async updateShortlist(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpdateDraftShortlistRequestDto,
  ) {
    return this.orchestrator.updateShortlist({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      clubId: body.clubId,
      playerIds: body.playerIds,
    });
  }
}
