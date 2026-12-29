import { Injectable } from '@nestjs/common';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import {
  LedgerCategoryGroup,
  LedgerDirection,
  getCategoriesForLedgerGroup,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  buildFinanceLedgerCsv,
  canViewerSeeClubFinance,
  parseFederationFinancePolicy,
  resolveEffectiveAuthBalanceVisibility,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  selectActiveOrDraftSeason,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  FinanceAccountNotFoundError,
  FinanceFederationNotFoundError,
  FinanceSeasonNotFoundError,
  LedgerVisibilityForbiddenError,
} from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';

export const FINANCE_CSV_EXPORT_MAX_ROWS = 10_000;

export interface ExportClubFinanceLedgerCsvRequest {
  federationId: string;
  clubId: string;
  viewerUserId: string;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  seasonId?: string;
  direction?: LedgerDirection;
  group?: LedgerCategoryGroup;
  roundNumber?: number;
  search?: string;
}

export interface ExportClubFinanceLedgerCsvResponse {
  filename: string;
  csvContent: string;
  rowsCount: number;
  truncated: boolean;
}

function sanitizeFilenameSlug(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized.slice(0, 48) : 'clube';
}

/**
 * Exporta o extrato filtrado completo do clube em CSV UTF-8 com BOM (`\uFEFF`) no servidor.
 * Regras: PLT-TEN-02, FIN-AUT-01, A15-07, A15-17.
 */
@Injectable()
export class ExportClubFinanceLedgerCsvUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
  ) {}

  async execute(
    request: ExportClubFinanceLedgerCsvRequest,
  ): Promise<ExportClubFinanceLedgerCsvResponse> {
    const [meta, seasons, account, clubs, managers] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
      this.accountRepository.findByClubId(request.federationId, request.clubId),
      this.findClubsByIdsUseCase.execute(
        [request.federationId],
        [request.clubId],
      ),
      this.financeFederationReadPort.listClubManagers(request.federationId),
    ]);

    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }
    const club = clubs.find((item) => item.id === request.clubId) ?? null;
    if (!account || !club) {
      throw new FinanceAccountNotFoundError(request.clubId);
    }

    const activeSeasonRaw = selectActiveOrDraftSeason(seasons);
    const targetSeasonRaw = request.seasonId
      ? (seasons.find((season) => season.id === request.seasonId) ?? null)
      : activeSeasonRaw;
    if (request.seasonId && !targetSeasonRaw) {
      throw new FinanceSeasonNotFoundError();
    }

    const policy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: targetSeasonRaw?.financesConfig ?? null,
      operationsConfig: targetSeasonRaw?.operationsConfig ?? null,
    });
    const activeSeasonPolicy =
      activeSeasonRaw && activeSeasonRaw.id !== targetSeasonRaw?.id
        ? parseFederationFinancePolicy({
            federationId: request.federationId,
            currencySymbol: meta.currencySymbol,
            economyModel: meta.economyModel,
            financesConfig: activeSeasonRaw.financesConfig ?? null,
            operationsConfig: activeSeasonRaw.operationsConfig ?? null,
          })
        : null;
    // Regra: FIN-AUT-01, PLT-TEN-02 — impede bypass de `club_and_admins` vigente via `?seasonId=<temporada_anterior_publica>`
    const effectiveAuthBalanceVisibility =
      resolveEffectiveAuthBalanceVisibility(
        policy.balanceVisibility,
        activeSeasonPolicy?.balanceVisibility,
      );

    const allowed = canViewerSeeClubFinance({
      balanceVisibility: effectiveAuthBalanceVisibility,
      viewerRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      targetClubId: request.clubId,
    });
    if (!allowed) {
      throw new LedgerVisibilityForbiddenError();
    }

    // Regra: FED-MEM-02 — bloqueia exportação CSV de clube vago com elenco pré-sorteado mascarado (nunca em temporadas finished)
    const manager =
      managers.find((item) => item.clubId === request.clubId) ?? null;
    const isPreDrawnRoster =
      targetSeasonRaw?.status !== 'finished' &&
      deriveIsPreDrawnRoster(targetSeasonRaw);
    const isRosterMasked = shouldMaskClubRoster({
      hidePreDrawnRoster: meta.hidePreDrawnRoster,
      isPreDrawnRoster,
      assignmentMode: meta.clubAssignmentMode,
      viewerRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      clubId: request.clubId,
      isOccupied: manager !== null,
    });
    if (isRosterMasked) {
      throw new LedgerVisibilityForbiddenError();
    }

    const categoriesForGroup = request.group
      ? getCategoriesForLedgerGroup(request.group)
      : undefined;

    const rawRows = await this.ledgerRepository.exportClubLedgerRows({
      federationId: request.federationId,
      clubId: request.clubId,
      seasonId: request.seasonId,
      direction: request.direction,
      categories: categoriesForGroup,
      roundNumber: request.roundNumber,
      search: request.search,
      maxRows: FINANCE_CSV_EXPORT_MAX_ROWS + 1,
    });
    const truncated = rawRows.length > FINANCE_CSV_EXPORT_MAX_ROWS;
    const rows = truncated
      ? rawRows.slice(0, FINANCE_CSV_EXPORT_MAX_ROWS)
      : rawRows;

    const csvContent = buildFinanceLedgerCsv(
      rows.map((item) => ({
        sequence: item.entry.sequence,
        createdAtIso: item.entry.createdAt.toISOString(),
        seasonId: item.entry.seasonId,
        roundNumber: item.entry.roundNumber,
        category: item.entry.category,
        direction: item.entry.direction,
        signedAmount: item.entry.signedAmount,
        escrowDelta: item.entry.escrowDelta,
        runningBalance: item.runningBalance,
        description: item.entry.description,
        counterpartyLabel: item.entry.counterpartyLabel,
        actorName: item.actorName,
        causeRef: item.entry.causeRef,
        idempotencyKey: item.entry.idempotencyKey,
        isReversed: item.isReversed,
      })),
    );

    const clubSlug = sanitizeFilenameSlug(club.abbreviation || club.name);
    const seasonSuffix =
      request.seasonId && targetSeasonRaw
        ? `-t${targetSeasonRaw.number}`
        : '-historico';

    return {
      filename: `extrato-${clubSlug}${seasonSuffix}.csv`,
      csvContent,
      rowsCount: rows.length,
      truncated,
    };
  }
}
