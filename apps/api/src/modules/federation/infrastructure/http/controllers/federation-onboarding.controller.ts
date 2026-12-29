import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ClaimClubUseCase,
  ManageWaitlistAndSpectatorUseCase,
} from 'src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case';
import { GetFederationOnboardingUseCase } from 'src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case';
import { ManageClubChangesUseCase } from 'src/modules/federation/application/use-cases/onboarding/manage-club-changes.use-case';
import { ManageClubDrawUseCase } from 'src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case';
import { ManageClubPreferencesUseCase } from 'src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case';
import {
  JoinFederationUseCase,
  ManageJoinRequestsUseCase,
} from 'src/modules/federation/application/use-cases/onboarding/manage-join-requests.use-case';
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
  AssignClubToMemberRequestDto,
  ClaimClubRequestDto,
  LockClubDrawRequestDto,
  OpenClubDrawRoundRequestDto,
  ReviewClubPreferenceRequestDto,
  ReviewDecisionDto,
  SetClubDrawParticipantCheckinRequestDto,
  SetClubDrawParticipantPotRequestDto,
  SubmitClubChangeRequestDto,
  SubmitClubPreferenceRequestDto,
  SubmitJoinRequestDto,
  UpdateClubDrawModeRequestDto,
} from '../dtos/federation-onboarding.dto';

@Controller('federations/:federationId')
export class FederationOnboardingController {
  constructor(
    private readonly joinFederationUseCase: JoinFederationUseCase,
    private readonly manageJoinRequestsUseCase: ManageJoinRequestsUseCase,
    private readonly getFederationOnboardingUseCase: GetFederationOnboardingUseCase,
    private readonly claimClubUseCase: ClaimClubUseCase,
    private readonly manageWaitlistAndSpectatorUseCase: ManageWaitlistAndSpectatorUseCase,
    private readonly manageClubPreferencesUseCase: ManageClubPreferencesUseCase,
    private readonly manageClubDrawUseCase: ManageClubDrawUseCase,
    private readonly manageClubChangesUseCase: ManageClubChangesUseCase,
  ) {}

  // =========================================================================
  // Filiação & Pedidos de Entrada (FED-MEM-01, FED-MEM-12)
  // =========================================================================

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('join')
  @HttpCode(HttpStatus.OK)
  async joinFederation(
    @Param('federationId') federationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.joinFederationUseCase.execute({
      federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('join-requests')
  @HttpCode(HttpStatus.CREATED)
  async submitJoinRequest(
    @Param('federationId') federationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SubmitJoinRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageJoinRequestsUseCase.submit({
      federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      message: body?.message ?? null,
      ipAddress,
    });
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Delete('join-requests/me')
  @HttpCode(HttpStatus.OK)
  async cancelMyJoinRequest(
    @Param('federationId') federationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.manageJoinRequestsUseCase.cancelMine({
      federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Get('join-requests')
  @HttpCode(HttpStatus.OK)
  async listJoinRequests(
    @CurrentFederationAccess() access: FederationAccessContext,
  ) {
    return this.manageJoinRequestsUseCase.list({
      federationId: access.federationId,
      actorRole: access.role,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('join-requests/:requestId/review')
  @HttpCode(HttpStatus.OK)
  async reviewJoinRequest(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: ReviewDecisionDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageJoinRequestsUseCase.review({
      federationId: access.federationId,
      requestId,
      decision: body.decision,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  // =========================================================================
  // Estado do Onboarding & Escolha Livre (FED-MEM-02, FED-MEM-03)
  // =========================================================================

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('onboarding')
  @HttpCode(HttpStatus.OK)
  async getOnboarding(
    @Param('federationId') federationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.getFederationOnboardingUseCase.execute({
      federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
    });
  }

  @RequireFederationMember()
  @Post('clubs/:clubId/claim')
  @HttpCode(HttpStatus.OK)
  async claimClub(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId', new ParseUUIDPipe()) clubId: string,
    @Body() body: ClaimClubRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.claimClubUseCase.execute({
      federationId: access.federationId,
      clubId,
      expectedVersion: body?.expectedVersion,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  @RequireFederationMember()
  @Post('enter-without-club')
  @HttpCode(HttpStatus.OK)
  async enterWithoutClub(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.manageWaitlistAndSpectatorUseCase.enterWithoutClub({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  // =========================================================================
  // Preferências & Atribuição pelo Admin (FED-MEM-04)
  // =========================================================================

  @RequireFederationMember()
  @Post('club-preferences')
  @HttpCode(HttpStatus.CREATED)
  async submitClubPreference(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SubmitClubPreferenceRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubPreferencesUseCase.submit({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      preferredClubIds: body.preferredClubIds,
      anyAvailableClub: body.anyAvailableClub,
      note: body.note ?? null,
      ipAddress,
    });
  }

  @RequireFederationMember()
  @Delete('club-preferences/me')
  @HttpCode(HttpStatus.OK)
  async cancelMyClubPreference(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubPreferencesUseCase.cancelMine({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('club-preferences/:requestId/review')
  @HttpCode(HttpStatus.OK)
  async reviewClubPreference(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: ReviewClubPreferenceRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubPreferencesUseCase.review({
      federationId: access.federationId,
      requestId,
      decision: body.decision,
      clubId: body.clubId ?? null,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('members/:memberId/assign-club')
  @HttpCode(HttpStatus.OK)
  async assignClubToMember(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Body() body: AssignClubToMemberRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubPreferencesUseCase.assignClubToMember({
      federationId: access.federationId,
      memberId,
      clubId: body.clubId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  // =========================================================================
  // Sorteio de Clubes Cego Multi-Rodada & Potes (FED-MEM-05)
  // =========================================================================

  @RequireFederationMember()
  @Post('club-draw/check-in')
  @HttpCode(HttpStatus.OK)
  async toggleClubDrawCheckin(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manageClubDrawUseCase.toggleCheckin({
      federationId: access.federationId,
      userId: user.id,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('club-draw/rounds')
  @HttpCode(HttpStatus.CREATED)
  async openClubDrawRound(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: OpenClubDrawRoundRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubDrawUseCase.openNewRound({
      federationId: access.federationId,
      drawMode: body?.drawMode,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Patch('club-draw/mode')
  @HttpCode(HttpStatus.OK)
  async updateClubDrawMode(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpdateClubDrawModeRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubDrawUseCase.updateDrawMode({
      federationId: access.federationId,
      drawMode: body.drawMode,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Patch('club-draw/participants/:memberId/check-in')
  @HttpCode(HttpStatus.OK)
  async setClubDrawParticipantCheckin(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Body() body: SetClubDrawParticipantCheckinRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubDrawUseCase.setParticipantCheckinByAdmin({
      federationId: access.federationId,
      targetMemberId: memberId,
      checkedIn: body.checkedIn,
      potDivisionId: body.potDivisionId ?? null,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Patch('club-draw/participants/:memberId/pot')
  @HttpCode(HttpStatus.OK)
  async setClubDrawParticipantPot(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Body() body: SetClubDrawParticipantPotRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubDrawUseCase.setParticipantPotByAdmin({
      federationId: access.federationId,
      targetMemberId: memberId,
      potDivisionId: body.potDivisionId ?? null,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('club-draw/lock')
  @HttpCode(HttpStatus.OK)
  async lockClubDraw(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: LockClubDrawRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubDrawUseCase.lockDraw({
      federationId: access.federationId,
      adminTag: body?.adminTag,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  // =========================================================================
  // Fila de Espera FIFO (FED-MEM-06)
  // =========================================================================

  @RequireFederationMember()
  @Post('waitlist')
  @HttpCode(HttpStatus.OK)
  async joinWaitlist(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.manageWaitlistAndSpectatorUseCase.joinWaitlist({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  @RequireFederationMember()
  @Delete('waitlist')
  @HttpCode(HttpStatus.OK)
  async leaveWaitlist(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.manageWaitlistAndSpectatorUseCase.leaveWaitlist({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  // =========================================================================
  // Solicitação de Troca ou Liberação de Clube & Desvinculação (FED-MEM-10)
  // =========================================================================

  @RequireFederationMember()
  @Post('club-change-requests')
  @HttpCode(HttpStatus.CREATED)
  async submitClubChangeRequest(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SubmitClubChangeRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubChangesUseCase.submit({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      requestedClubId: body?.requestedClubId ?? null,
      reason: body?.reason ?? null,
      ipAddress,
    });
  }

  @RequireFederationMember()
  @Delete('club-change-requests/me')
  @HttpCode(HttpStatus.OK)
  async cancelMyClubChangeRequest(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubChangesUseCase.cancelMine({
      federationId: access.federationId,
      userId: user.id,
      userName: user.name,
      username: user.username,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('club-change-requests/:requestId/review')
  @HttpCode(HttpStatus.OK)
  async reviewClubChangeRequest(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: ReviewDecisionDto,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubChangesUseCase.review({
      federationId: access.federationId,
      requestId,
      decision: body.decision,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }

  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('members/:memberId/unassign-club')
  @HttpCode(HttpStatus.OK)
  async unassignMemberClub(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Ip() ipAddress: string,
  ) {
    return this.manageClubChangesUseCase.unassignMemberClub({
      federationId: access.federationId,
      memberId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
    });
  }
}
