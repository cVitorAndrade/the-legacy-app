import {
  ClubFinancialAccount as PrismaClubFinancialAccount,
  FinancialLedgerEntry as PrismaFinancialLedgerEntry,
  Prisma,
} from '@repo/database';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  LEDGER_ACTOR_ROLES,
  LEDGER_DIRECTIONS,
  LEDGER_ENTRY_CATEGORIES,
  LedgerActorRole,
  LedgerDirection,
  LedgerEntryCategory,
} from 'src/modules/finance/domain/enums/finance.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';

function assertEnumValue<T extends string>(
  raw: string,
  allowed: readonly T[],
  fieldName: string,
): T {
  if ((allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  throw new DomainError(
    `Dado persistido inválido em "${fieldName}": "${raw}".`,
    { code: 'CORRUPTED_LEDGER_RECORD', kind: 'DOMAIN_RULE' },
  );
}

function toJsonObject(value: Prisma.JsonValue): JsonObject {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as JsonObject;
  }
  return {};
}

export class PrismaFinanceMapper {
  static accountToDomain(
    raw: PrismaClubFinancialAccount,
  ): ClubFinancialAccount {
    return new ClubFinancialAccount(
      {
        federationId: raw.federationId,
        clubId: raw.clubId,
        accountingBalance: raw.accountingBalance,
        availableBalance: raw.availableBalance,
        escrowReserved: raw.escrowReserved,
        lastSequence: raw.lastSequence,
        currentRoundNumber: raw.currentRoundNumber,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static accountToPersistence(
    account: ClubFinancialAccount,
  ): Prisma.ClubFinancialAccountUncheckedCreateInput {
    return {
      id: account.id,
      federationId: account.federationId,
      clubId: account.clubId,
      accountingBalance: account.accountingBalance,
      availableBalance: account.availableBalance,
      escrowReserved: account.escrowReserved,
      lastSequence: account.lastSequence,
      currentRoundNumber: account.currentRoundNumber,
      version: account.version,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  static entryToDomain(raw: PrismaFinancialLedgerEntry): FinancialLedgerEntry {
    return new FinancialLedgerEntry(
      {
        federationId: raw.federationId,
        clubId: raw.clubId,
        seasonId: raw.seasonId,
        sequence: raw.sequence,
        direction: assertEnumValue<LedgerDirection>(
          raw.direction,
          LEDGER_DIRECTIONS,
          'direction',
        ),
        amount: raw.amount,
        signedAmount: raw.signedAmount,
        escrowDelta: raw.escrowDelta,
        category: assertEnumValue<LedgerEntryCategory>(
          raw.category,
          LEDGER_ENTRY_CATEGORIES,
          'category',
        ),
        description: raw.description,
        causeRef: raw.causeRef,
        counterpartyLabel: raw.counterpartyLabel,
        actorUserId: raw.actorUserId,
        actorRole: assertEnumValue<LedgerActorRole>(
          raw.actorRole,
          LEDGER_ACTOR_ROLES,
          'actorRole',
        ),
        idempotencyKey: raw.idempotencyKey,
        requestPayloadHash: raw.requestPayloadHash,
        reversedEntryId: raw.reversedEntryId,
        roundNumber: raw.roundNumber,
        metadata: toJsonObject(raw.metadata),
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }

  static entryToPersistence(
    entry: FinancialLedgerEntry,
  ): Prisma.FinancialLedgerEntryUncheckedCreateInput {
    return {
      id: entry.id,
      federationId: entry.federationId,
      clubId: entry.clubId,
      seasonId: entry.seasonId,
      sequence: entry.sequence,
      direction: entry.direction,
      amount: entry.amount,
      signedAmount: entry.signedAmount,
      escrowDelta: entry.escrowDelta,
      category: entry.category,
      description: entry.description,
      causeRef: entry.causeRef,
      counterpartyLabel: entry.counterpartyLabel,
      actorUserId: entry.actorUserId,
      actorRole: entry.actorRole,
      idempotencyKey: entry.idempotencyKey,
      requestPayloadHash: entry.requestPayloadHash,
      reversedEntryId: entry.reversedEntryId,
      roundNumber: entry.roundNumber,
      metadata: entry.metadata as Prisma.InputJsonValue,
      createdAt: entry.createdAt,
    };
  }
}
