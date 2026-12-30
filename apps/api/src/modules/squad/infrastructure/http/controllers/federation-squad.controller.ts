import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { GetClubSquadUseCase } from 'src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case';
import { PromotePrimaryGamePlanUseCase } from 'src/modules/squad/application/use-cases/promote-primary-game-plan/promote-primary-game-plan.use-case';
import { SwitchActiveGamePlanUseCase } from 'src/modules/squad/application/use-cases/switch-active-game-plan/switch-active-game-plan.use-case';
import { UpdateClubTacticsUseCase } from 'src/modules/squad/application/use-cases/update-club-tactics/update-club-tactics.use-case';
import { UpdatePlayerShirtNumberUseCase } from 'src/modules/squad/application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case';
import { UpdatePlayerTransferListingUseCase } from 'src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case';
import type { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { CurrentFederationAccess } from 'src/shared/infrastructure/http/decorators/current-federation-access.decorator';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import { RequireFederationMember } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import {
  GetClubSquadQueryDto,
  PromotePrimaryGamePlanRequestDto,
  SwitchActiveGamePlanRequestDto,
  UpdateClubTacticsRequestDto,
  UpdatePlayerShirtNumberRequestDto,
  UpdatePlayerTransferListingRequestDto,
} from '../dtos/squad.dto';

@Controller('federations/:federationId/squad')
export class FederationSquadController {
  constructor(
    private readonly getClubSquadUseCase: GetClubSquadUseCase,
    private readonly updateClubTacticsUseCase: UpdateClubTacticsUseCase,
    private readonly switchActiveGamePlanUseCase: SwitchActiveGamePlanUseCase,
    private readonly promotePrimaryGamePlanUseCase: PromotePrimaryGamePlanUseCase,
    private readonly updatePlayerShirtNumberUseCase: UpdatePlayerShirtNumberUseCase,
    private readonly updatePlayerTransferListingUseCase: UpdatePlayerTransferListingUseCase,
  ) {}

  // Regra: seguranca-de-aplicacao (A16-09) — rate limit e validação UUID estrita nos sub-recursos
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get()
  @HttpCode(HttpStatus.OK)
  async getClubSquad(
    @CurrentFederationAccess() access: FederationAccessContext,
    @Query() query: GetClubSquadQueryDto,
  ) {
    return this.getClubSquadUseCase.execute({
      federationId: access.federationId,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      clubId: query.clubId,
      seasonId: query.seasonId,
    });
  }

  // Regra: SQD-AUT-01 — validação de técnico titular ou owner/admin no caso de uso
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Put('clubs/:clubId/tactics')
  @HttpCode(HttpStatus.OK)
  async updateTactics(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId', new ParseUUIDPipe()) clubId: string,
    @Body() body: UpdateClubTacticsRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.updateClubTacticsUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      expectedVersion: body.expectedVersion,
      data: {
        activePlanId: body.activePlanId,
        starterPlayerIds: body.starterPlayerIds,
        setPieces: body.setPieces,
        quickStrategies: body.quickStrategies,
        cbOverlapStarterIndex: body.cbOverlapStarterIndex,
        strategyAuto: body.strategyAuto,
        plans: body.plans,
      },
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Patch('clubs/:clubId/tactics/active-plan')
  @HttpCode(HttpStatus.OK)
  async switchActivePlan(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId', new ParseUUIDPipe()) clubId: string,
    @Body() body: SwitchActiveGamePlanRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.switchActiveGamePlanUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      activePlanId: body.activePlanId,
      expectedVersion: body.expectedVersion,
    });
  }

  // Regra: SQD-TAC-01, OPT-EXP-01 (A16-05, D1) — promove plan_b ou plan_c para Plano A (Normal / Slot 0)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Patch('clubs/:clubId/tactics/promote-primary')
  @HttpCode(HttpStatus.OK)
  async promotePrimaryPlan(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId', new ParseUUIDPipe()) clubId: string,
    @Body() body: PromotePrimaryGamePlanRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.promotePrimaryGamePlanUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      sourcePlanId: body.sourcePlanId,
      expectedVersion: body.expectedVersion,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Patch('clubs/:clubId/players/:playerId/shirt-number')
  @HttpCode(HttpStatus.OK)
  async updateShirtNumber(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId', new ParseUUIDPipe()) clubId: string,
    @Param('playerId', new ParseUUIDPipe()) playerId: string,
    @Body() body: UpdatePlayerShirtNumberRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.updatePlayerShirtNumberUseCase.execute({
      federationId: access.federationId,
      clubId,
      playerId,
      shirtNumber: body.shirtNumber,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequireFederationMember()
  @Patch('clubs/:clubId/players/:playerId/transfer-listing')
  @HttpCode(HttpStatus.OK)
  async updateTransferListing(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId', new ParseUUIDPipe()) clubId: string,
    @Param('playerId', new ParseUUIDPipe()) playerId: string,
    @Body() body: UpdatePlayerTransferListingRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.updatePlayerTransferListingUseCase.execute({
      federationId: access.federationId,
      clubId,
      playerId,
      transferListing: body.transferListing,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }
}
