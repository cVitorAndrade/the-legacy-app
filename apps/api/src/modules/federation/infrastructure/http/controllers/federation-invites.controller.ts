import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CreateFederationInviteUseCase } from 'src/modules/federation/application/use-cases/invites/create-federation-invite.use-case';
import { ListFederationInvitesUseCase } from 'src/modules/federation/application/use-cases/invites/list-federation-invites.use-case';
import { PreviewFederationInviteUseCase } from 'src/modules/federation/application/use-cases/invites/preview-federation-invite.use-case';
import { RedeemFederationInviteUseCase } from 'src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case';
import { RevokeFederationInviteUseCase } from 'src/modules/federation/application/use-cases/invites/revoke-federation-invite.use-case';
import { RotateFederationInviteUseCase } from 'src/modules/federation/application/use-cases/invites/rotate-federation-invite.use-case';
import type { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { CurrentFederationAccess } from 'src/shared/infrastructure/http/decorators/current-federation-access.decorator';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import { FederationRoles } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import {
  CreateFederationInviteRequestDto,
  InviteVersionRequestDto,
} from '../dtos/federation-invite.dto';

@Controller('federations/:federationId/invites')
export class FederationInvitesController {
  constructor(
    private readonly listFederationInvitesUseCase: ListFederationInvitesUseCase,
    private readonly createFederationInviteUseCase: CreateFederationInviteUseCase,
    private readonly revokeFederationInviteUseCase: RevokeFederationInviteUseCase,
    private readonly rotateFederationInviteUseCase: RotateFederationInviteUseCase,
  ) {}

  // Regra: FED-INV-03 (A12-01) — Central de Convites exclusiva de OWNER e ADMIN
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Get()
  @HttpCode(HttpStatus.OK)
  async list(@CurrentFederationAccess() access: FederationAccessContext) {
    return this.listFederationInvitesUseCase.execute({
      federationId: access.federationId,
      actorRole: access.role,
      actorClubId: access.clubId,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateFederationInviteRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.createFederationInviteUseCase.execute({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
      kind: body.kind,
      label: body.label,
      targetRole: body.targetRole,
      targetClubId: body.targetClubId,
      maxUses: body.maxUses,
      expiresInHours: body.expiresInHours,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post(':inviteId/revoke')
  @HttpCode(HttpStatus.OK)
  async revoke(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('inviteId', new ParseUUIDPipe()) inviteId: string,
    @Body() body: InviteVersionRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.revokeFederationInviteUseCase.execute({
      federationId: access.federationId,
      inviteId,
      expectedVersion: body?.expectedVersion,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post(':inviteId/rotate')
  @HttpCode(HttpStatus.CREATED)
  async rotate(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('inviteId', new ParseUUIDPipe()) inviteId: string,
    @Body() body: InviteVersionRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.rotateFederationInviteUseCase.execute({
      federationId: access.federationId,
      inviteId,
      expectedVersion: body?.expectedVersion,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }
}

@Controller('invites')
export class InvitesController {
  constructor(
    private readonly previewFederationInviteUseCase: PreviewFederationInviteUseCase,
    private readonly redeemFederationInviteUseCase: RedeemFederationInviteUseCase,
  ) {}

  // Regra: FED-INV-05 (A12-05) — rate limit anti-enumeração de códigos de convite
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':code')
  @HttpCode(HttpStatus.OK)
  async preview(
    @Param('code') code: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.previewFederationInviteUseCase.execute({
      rawCode: code,
      viewerUserId: user.id,
    });
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post(':code/redeem')
  @HttpCode(HttpStatus.OK)
  async redeem(
    @Param('code') code: string,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.redeemFederationInviteUseCase.execute({
      rawCode: code,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }
}
