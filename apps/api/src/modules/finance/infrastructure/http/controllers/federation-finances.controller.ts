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
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { InvalidFinanceOperationError } from 'src/modules/finance/application/errors/finance.errors';
import { BillPayrollRoundUseCase } from 'src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case';
import { ExportClubFinanceLedgerCsvUseCase } from 'src/modules/finance/application/use-cases/export-club-finance-ledger-csv/export-club-finance-ledger-csv.use-case';
import { GetClubFinanceLedgerUseCase } from 'src/modules/finance/application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case';
import { GetFederationFinancesOverviewUseCase } from 'src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case';
import { PostAdminAdjustmentUseCase } from 'src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case';
import { ReconcileClubAccountUseCase } from 'src/modules/finance/application/use-cases/reconcile-club-account/reconcile-club-account.use-case';
import { ReverseLedgerEntryUseCase } from 'src/modules/finance/application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case';
import {
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MIN_IDEMPOTENCY_KEY_LENGTH,
} from 'src/modules/finance/domain/enums/finance.enum';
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
  BillPayrollRoundRequestDto,
  ExportClubFinanceLedgerCsvQueryDto,
  GetClubFinanceLedgerQueryDto,
  GetFederationFinancesOverviewQueryDto,
  PostAdminAdjustmentRequestDto,
  ReconcileClubAccountRequestDto,
  ReverseLedgerEntryRequestDto,
} from '../dtos/finance.dto';

function resolveIdempotencyKey(
  headerValue: string | undefined,
  bodyValue: string | undefined,
  required: boolean,
): string | undefined {
  const raw = headerValue?.trim() || bodyValue?.trim();
  if (!raw) {
    if (required) {
      throw new InvalidFinanceOperationError(
        'INVALID_IDEMPOTENCY_KEY',
        'Informe uma chave de idempotência válida (cabeçalho Idempotency-Key ou campo idempotencyKey).',
      );
    }
    return undefined;
  }
  if (
    raw.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
    raw.length > MAX_IDEMPOTENCY_KEY_LENGTH
  ) {
    throw new InvalidFinanceOperationError(
      'INVALID_IDEMPOTENCY_KEY',
      `A chave de idempotência deve ter entre ${MIN_IDEMPOTENCY_KEY_LENGTH} e ${MAX_IDEMPOTENCY_KEY_LENGTH} caracteres.`,
    );
  }
  return raw;
}

@Controller('federations/:federationId/finances')
export class FederationFinancesController {
  constructor(
    private readonly getFederationFinancesOverviewUseCase: GetFederationFinancesOverviewUseCase,
    private readonly getClubFinanceLedgerUseCase: GetClubFinanceLedgerUseCase,
    private readonly exportClubFinanceLedgerCsvUseCase: ExportClubFinanceLedgerCsvUseCase,
    private readonly postAdminAdjustmentUseCase: PostAdminAdjustmentUseCase,
    private readonly reverseLedgerEntryUseCase: ReverseLedgerEntryUseCase,
    private readonly billPayrollRoundUseCase: BillPayrollRoundUseCase,
    private readonly reconcileClubAccountUseCase: ReconcileClubAccountUseCase,
  ) {}

  // Regra: seguranca-de-aplicacao (A15-08) — rate limit dedicado em todas as rotas financeiras
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get()
  @HttpCode(HttpStatus.OK)
  async getOverview(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: GetFederationFinancesOverviewQueryDto,
  ) {
    return this.getFederationFinancesOverviewUseCase.execute({
      federationId: access.federationId,
      viewerUserId: user.id,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      seasonId: query.seasonId,
    });
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('clubs/:clubId')
  @HttpCode(HttpStatus.OK)
  async getClubLedger(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Query() query: GetClubFinanceLedgerQueryDto,
  ) {
    return this.getClubFinanceLedgerUseCase.execute({
      federationId: access.federationId,
      clubId,
      viewerUserId: user.id,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      seasonId: query.seasonId,
      direction: query.direction,
      group: query.group,
      roundNumber: query.roundNumber,
      search: query.search,
      limit: query.limit,
      cursorSequence: query.cursorSequence,
    });
  }

  // Regra: A15-07, A15-17 — exportação CSV UTF-8 com BOM completa no servidor sobre o conjunto filtrado
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @RequireFederationMember()
  @Get('clubs/:clubId/export.csv')
  @HttpCode(HttpStatus.OK)
  async exportClubLedgerCsv(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Query() query: ExportClubFinanceLedgerCsvQueryDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.exportClubFinanceLedgerCsvUseCase.execute({
      federationId: access.federationId,
      clubId,
      viewerUserId: user.id,
      viewerRole: access.role,
      viewerClubId: access.clubId,
      seasonId: query.seasonId,
      direction: query.direction,
      group: query.group,
      roundNumber: query.roundNumber,
      search: query.search,
    });

    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    response.setHeader('Cache-Control', 'no-store');
    if (result.truncated) {
      response.setHeader('X-Export-Truncated', 'true');
    }
    return result.csvContent;
  }

  // Regra: FIN-AUT-01 — escrita na tesouraria restrita a owner e admin
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('clubs/:clubId/adjustments')
  @HttpCode(HttpStatus.CREATED)
  async postAdminAdjustment(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Body() body: PostAdminAdjustmentRequestDto,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Ip() ipAddress: string,
  ) {
    const idempotencyKey = resolveIdempotencyKey(
      idempotencyKeyHeader,
      body.idempotencyKey,
      true,
    )!;

    return this.postAdminAdjustmentUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
      direction: body.direction,
      category: body.category,
      amount: body.amount,
      description: body.description,
      causeRef: body.causeRef,
      counterpartyLabel: body.counterpartyLabel,
      idempotencyKey,
    });
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('clubs/:clubId/entries/:entryId/reverse')
  @HttpCode(HttpStatus.CREATED)
  async reverseEntry(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Param('entryId') entryId: string,
    @Body() body: ReverseLedgerEntryRequestDto,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Ip() ipAddress: string,
  ) {
    const idempotencyKey = resolveIdempotencyKey(
      idempotencyKeyHeader,
      body.idempotencyKey,
      false,
    );

    return this.reverseLedgerEntryUseCase.execute({
      federationId: access.federationId,
      clubId,
      entryId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
      reason: body.reason,
      idempotencyKey,
    });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('payroll/bill-round')
  @HttpCode(HttpStatus.CREATED)
  async billPayrollRound(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: BillPayrollRoundRequestDto,
    @Headers('idempotency-key') idempotencyKeyHeader: string | undefined,
    @Ip() ipAddress: string,
  ) {
    const clientIdempotencyKey = resolveIdempotencyKey(
      idempotencyKeyHeader,
      body.idempotencyKey,
      false,
    );

    return this.billPayrollRoundUseCase.execute({
      federationId: access.federationId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
      roundNumber: body.roundNumber,
      clubId: body.clubId,
      divisionCompetitionId: body.divisionCompetitionId,
      clientIdempotencyKey,
    });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
  @Post('clubs/:clubId/reconcile')
  @HttpCode(HttpStatus.OK)
  async reconcileClubAccount(
    @CurrentFederationAccess() access: FederationAccessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('clubId') clubId: string,
    @Body() body: ReconcileClubAccountRequestDto,
    @Ip() ipAddress: string,
  ) {
    return this.reconcileClubAccountUseCase.execute({
      federationId: access.federationId,
      clubId,
      actorUserId: user.id,
      actorName: user.name,
      actorRole: access.role,
      ipAddress,
      repair: body?.repair === true,
    });
  }
}
