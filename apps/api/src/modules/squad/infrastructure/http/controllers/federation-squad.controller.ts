import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import { GetClubSquadUseCase } from 'src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case';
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
    private readonly updatePlayerShirtNumberUseCase: UpdatePlayerShirtNumberUseCase,
    private readonly updatePlayerTransferListingUseCase: UpdatePlayerTransferListingUseCase,
  ) {}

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
  @RequireFederationMember()
  @Put('clubs/:clubId/tactics')
  @HttpCode(HttpStatus.OK)
  async updateTactics(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Body() body: UpdateClubTacticsRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.updateClubTacticsUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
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

  @RequireFederationMember()
  @Patch('clubs/:clubId/tactics/active-plan')
  @HttpCode(HttpStatus.OK)
  async switchActivePlan(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Body() body: SwitchActiveGamePlanRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.switchActiveGamePlanUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
      activePlanId: body.activePlanId,
      expectedVersion: body.expectedVersion,
    });
  }

  @RequireFederationMember()
  @Patch('clubs/:clubId/players/:playerId/shirt-number')
  @HttpCode(HttpStatus.OK)
  async updateShirtNumber(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Param('playerId') playerId: string,
    @Body() body: UpdatePlayerShirtNumberRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.updatePlayerShirtNumberUseCase.execute({
      federationId: access.federationId,
      clubId,
      playerId,
      shirtNumber: body.shirtNumber,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }

  @RequireFederationMember()
  @Patch('clubs/:clubId/players/:playerId/transfer-listing')
  @HttpCode(HttpStatus.OK)
  async updateTransferListing(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Param('playerId') playerId: string,
    @Body() body: UpdatePlayerTransferListingRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.updatePlayerTransferListingUseCase.execute({
      federationId: access.federationId,
      clubId,
      playerId,
      transferListing: body.transferListing,
      actorUserId: user.id,
      actorRole: access.role,
      actorClubId: access.clubId,
      ipAddress,
    });
  }
}
