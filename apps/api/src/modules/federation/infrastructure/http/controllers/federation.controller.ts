import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { DeployFederationUseCase } from 'src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case';
import { GetFederationDashboardUseCase } from 'src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case';
import { ListPublicFederationsUseCase } from 'src/modules/federation/application/use-cases/list-public-federations/list-public-federations.use-case';
import { ResolveFederationBySlugUseCase } from 'src/modules/federation/application/use-cases/resolve-federation-by-slug/resolve-federation-by-slug.use-case';
import type { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { CurrentFederationAccess } from 'src/shared/infrastructure/http/decorators/current-federation-access.decorator';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import { RequireFederationMember } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import { Public } from 'src/shared/infrastructure/http/decorators/public.decorator';
import { DeployFederationRequestDto } from '../dtos/deploy-federation-request.dto';
import { ListPublicFederationsQueryDto } from '../dtos/list-public-federations-query.dto';

@Controller('federations')
export class FederationController {
  constructor(
    private readonly deployFederationUseCase: DeployFederationUseCase,
    private readonly listPublicFederationsUseCase: ListPublicFederationsUseCase,
    private readonly getFederationDashboardUseCase: GetFederationDashboardUseCase,
    private readonly resolveFederationBySlugUseCase: ResolveFederationBySlugUseCase,
  ) {}

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get()
  @HttpCode(HttpStatus.OK)
  async listPublic(@Query() query: ListPublicFederationsQueryDto) {
    const result = await this.listPublicFederationsUseCase.execute(query);
    return {
      federations: result.items,
      pagination: result.pagination,
      totalCatalogCount: result.totalCatalogCount,
      filterOptions: result.filterOptions,
    };
  }

  // Regra: A11-06, seguranca-de-aplicacao — rate limit dedicado + suporte a Idempotency-Key
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('deploy')
  @HttpCode(HttpStatus.CREATED)
  async deploy(
    @Body() body: DeployFederationRequestDto,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ipAddress: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const receipt = await this.deployFederationUseCase.execute({
      ownerUserId: user.id,
      ipAddress,
      idempotencyKey,
      identity: body.identity,
      clubAssignment: body.clubAssignment,
      setup: body.setup,
      competitions: body.competitions,
      finances: body.finances,
      operations: body.operations,
      draft: body.draft,
      manifestFingerprint: body.manifestFingerprint ?? null,
      manifestSnapshot: body.manifestSnapshot ?? null,
    });

    return { receipt };
  }

  // Regra: FED-CAD-01, PLT-TEN-01 (A11-15) — resolução autenticada de slug com rate limit dedicado
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('by-slug/:slug')
  @HttpCode(HttpStatus.OK)
  async resolveBySlug(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resolveFederationBySlugUseCase.execute({
      slug,
      userId: user.id,
    });
  }

  @RequireFederationMember()
  @Get(':federationId/dashboard')
  @HttpCode(HttpStatus.OK)
  async getDashboard(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.getFederationDashboardUseCase.execute({
      federationId: access.federationId,
      userId: user.id,
    });
  }
}
