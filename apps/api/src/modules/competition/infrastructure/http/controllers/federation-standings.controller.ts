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
  Put,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { DrawCompetitionParticipantsUseCase } from 'src/modules/competition/application/use-cases/draw-competition-participants/draw-competition-participants.use-case';
import { GetCompetitionRankingUseCase } from 'src/modules/competition/application/use-cases/get-competition-ranking/get-competition-ranking.use-case';
import { GetCompetitionStandingsUseCase } from 'src/modules/competition/application/use-cases/get-competition-standings/get-competition-standings.use-case';
import { GetFederationStandingsOverviewUseCase } from 'src/modules/competition/application/use-cases/get-federation-standings-overview/get-federation-standings-overview.use-case';
import { SetCompetitionParticipantsUseCase } from 'src/modules/competition/application/use-cases/set-competition-participants/set-competition-participants.use-case';
import { StartCompetitionUseCase } from 'src/modules/competition/application/use-cases/start-competition/start-competition.use-case';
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
  DrawCompetitionParticipantsRequestDto,
  GetCompetitionRankingQueryDto,
  GetCompetitionStandingsQueryDto,
  GetStandingsOverviewQueryDto,
  SetCompetitionParticipantsRequestDto,
} from '../dtos/standings.dto';

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, PLT-TEN-03, MAT-AUT-01 (A17-01, A17-05, A17-12, A17-16)
 * Endpoints autenticados e multi-tenant de Classificação, Copas, Participantes e Rankings Individuais.
 */
@Controller('federations/:federationId')
export class FederationStandingsController {
  constructor(
    private readonly getOverviewUseCase: GetFederationStandingsOverviewUseCase,
    private readonly getCompetitionStandingsUseCase: GetCompetitionStandingsUseCase,
    private readonly getCompetitionRankingUseCase: GetCompetitionRankingUseCase,
    private readonly setCompetitionParticipantsUseCase: SetCompetitionParticipantsUseCase,
    private readonly drawCompetitionParticipantsUseCase: DrawCompetitionParticipantsUseCase,
    private readonly startCompetitionUseCase: StartCompetitionUseCase,
  ) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('standings')
  @HttpCode(HttpStatus.OK)
  async getStandingsOverview(
    @CurrentFederationAccess() access: FederationAccessContext,
    @Query() query: GetStandingsOverviewQueryDto,
  ) {
    return this.getOverviewUseCase.execute({
      federationId: access.federationId,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      seasonId: query.seasonId,
      competitionId: query.competitionId,
      scope: query.scope,
      stageId: query.stageId,
    });
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('competitions/:competitionId/standings')
  @HttpCode(HttpStatus.OK)
  async getCompetitionStandings(
    @CurrentFederationAccess() access: FederationAccessContext,
    @Param('competitionId', new ParseUUIDPipe()) competitionId: string,
    @Query() query: GetCompetitionStandingsQueryDto,
  ) {
    return this.getCompetitionStandingsUseCase.execute({
      federationId: access.federationId,
      competitionId,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      scope: query.scope,
      stageId: query.stageId,
    });
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('competitions/:competitionId/rankings/:slug')
  @HttpCode(HttpStatus.OK)
  async getCompetitionRanking(
    @CurrentFederationAccess() access: FederationAccessContext,
    @Param('competitionId', new ParseUUIDPipe()) competitionId: string,
    @Param('slug') slug: string,
    @Query() query: GetCompetitionRankingQueryDto,
  ) {
    return this.getCompetitionRankingUseCase.execute({
      federationId: access.federationId,
      competitionId,
      slug,
      page: query.page,
      limit: query.limit,
      clubId: query.clubId,
      position: query.position,
      search: query.search,
      mvpMode: query.mvpMode,
      disciplineMode: query.disciplineMode,
      qualifiedOnly: query.qualifiedOnly,
    });
  }

  // Regra: CMP-QLF-01, MAT-AUT-01 — exclusivo owner/admin (vedado a commissioner)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Put('competitions/:competitionId/participants')
  @HttpCode(HttpStatus.OK)
  async setCompetitionParticipants(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('competitionId', new ParseUUIDPipe()) competitionId: string,
    @Body() body: SetCompetitionParticipantsRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.setCompetitionParticipantsUseCase.execute({
      federationId: access.federationId,
      competitionId,
      actorUserId: user.id,
      actorRole: access.role,
      ipAddress,
      participants: body.participants,
    });
  }

  // Regra: CMP-QLF-02, MAT-AUT-01 — sorteio auditável RANDOM exclusivo owner/admin
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('competitions/:competitionId/participants/draw')
  @HttpCode(HttpStatus.OK)
  async drawCompetitionParticipants(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('competitionId', new ParseUUIDPipe()) competitionId: string,
    @Body() body: DrawCompetitionParticipantsRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.drawCompetitionParticipantsUseCase.execute({
      federationId: access.federationId,
      competitionId,
      actorUserId: user.id,
      actorRole: access.role,
      ipAddress,
      adminTag: body?.adminTag ?? null,
    });
  }

  // Regra: CMP-CAL-02, CMP-QLF-02, MAT-AUT-01 — início manual de competição exclusivo owner/admin
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('competitions/:competitionId/start')
  @HttpCode(HttpStatus.OK)
  async startCompetition(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('competitionId', new ParseUUIDPipe()) competitionId: string,
    @Ip() ipAddress: string,
  ) {
    return this.startCompetitionUseCase.execute({
      federationId: access.federationId,
      competitionId,
      actorUserId: user.id,
      actorRole: access.role,
      ipAddress,
    });
  }
}
