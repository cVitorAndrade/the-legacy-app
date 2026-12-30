import { Injectable } from '@nestjs/common';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';

export interface FederationClubAccountSnapshotDto {
  clubId: string;
  accountingBalance: bigint;
  availableBalance: bigint;
  escrowReserved: bigint;
  lastSequence: number;
  currentRoundNumber: number;
  version: number;
}

/**
 * Contrato read-only para outros módulos (ex.: FederationDashboard) consultarem saldos reais
 * sem importar entidades ou repositórios do contexto finance.
 */
@Injectable()
export class ListFederationClubAccountsUseCase {
  constructor(
    private readonly accountRepository: ClubFinancialAccountRepository,
  ) {}

  async execute(
    federationId: string,
  ): Promise<Map<string, FederationClubAccountSnapshotDto>> {
    const accounts =
      await this.accountRepository.findManyByFederation(federationId);
    const map = new Map<string, FederationClubAccountSnapshotDto>();
    for (const account of accounts) {
      map.set(account.clubId, {
        clubId: account.clubId,
        accountingBalance: account.accountingBalance,
        availableBalance: account.availableBalance,
        escrowReserved: account.escrowReserved,
        lastSequence: account.lastSequence,
        currentRoundNumber: account.currentRoundNumber,
        version: account.version,
      });
    }
    return map;
  }

  // Regra: FIN-LED-05, PLT-TEN-01 (A02-01) — consulta read-only de contas vivas para múltiplos (federationId, clubId)
  async executeForClubPairs(
    pairs: ReadonlyArray<{ federationId: string; clubId: string }>,
  ): Promise<Map<string, FederationClubAccountSnapshotDto>> {
    const map = new Map<string, FederationClubAccountSnapshotDto>();
    if (pairs.length === 0) {
      return map;
    }

    const accounts =
      await this.accountRepository.findManyByFederationClubPairs(pairs);
    for (const account of accounts) {
      map.set(`${account.federationId}:${account.clubId}`, {
        clubId: account.clubId,
        accountingBalance: account.accountingBalance,
        availableBalance: account.availableBalance,
        escrowReserved: account.escrowReserved,
        lastSequence: account.lastSequence,
        currentRoundNumber: account.currentRoundNumber,
        version: account.version,
      });
    }
    return map;
  }
}
