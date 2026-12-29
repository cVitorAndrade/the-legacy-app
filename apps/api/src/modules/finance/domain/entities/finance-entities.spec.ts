import { MAX_SAFE_MONETARY_BIGINT } from '@repo/contracts';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { ClubFinancialAccount } from './club-financial-account.entity';
import { FinancialLedgerEntry } from './financial-ledger-entry.entity';

describe('Finance Domain Entities (FIN-LED-02, FIN-LED-03, FIN-LED-05, FIN-LED-07, FIN-ESC-01)', () => {
  const now = new Date('2026-12-14T10:00:00.000Z');

  describe('ClubFinancialAccount', () => {
    it('FIN-LED-05 & FIN-ESC-01: abre conta zerada e mantém accountingBalance = availableBalance + escrowReserved em deltas e reconciliação', () => {
      const opened = ClubFinancialAccount.open({
        id: 'acc-1',
        federationId: 'fed-1',
        clubId: 'club-1',
        createdAt: now,
      });

      expect(opened.accountingBalance).toBe(0n);
      expect(opened.availableBalance).toBe(0n);
      expect(opened.escrowReserved).toBe(0n);
      expect(opened.lastSequence).toBe(0);
      expect(opened.version).toBe(1);
      expect(opened.persistedVersion).toBe(1);

      const credited = opened.applyDelta({
        signedAmount: 100_000_000n,
        escrowDelta: 0n,
        nextSequence: 1,
        nextRoundNumber: 0,
        updatedAt: now,
      });
      expect(credited.availableBalance).toBe(100_000_000n);
      expect(credited.accountingBalance).toBe(100_000_000n);
      expect(credited.version).toBe(2);
      expect(credited.persistedVersion).toBe(1);

      // Escrow hold reduz disponível, aumenta escrow e preserva saldo contábil (e persistedVersion até markPersisted)
      const held = credited.applyDelta({
        signedAmount: -15_000_000n,
        escrowDelta: 15_000_000n,
        nextSequence: 2,
        updatedAt: now,
      });
      expect(held.availableBalance).toBe(85_000_000n);
      expect(held.escrowReserved).toBe(15_000_000n);
      expect(held.accountingBalance).toBe(100_000_000n);
      expect(held.version).toBe(3);
      expect(held.persistedVersion).toBe(1);

      const persisted = held.markPersisted();
      expect(persisted.version).toBe(3);
      expect(persisted.persistedVersion).toBe(3);

      const reconciled = persisted.reconcile({
        availableBalance: 90_000_000n,
        escrowReserved: 5_000_000n,
        lastSequence: 3,
        updatedAt: now,
      });
      expect(reconciled.accountingBalance).toBe(95_000_000n);
      expect(reconciled.lastSequence).toBe(3);
      expect(reconciled.version).toBe(4);
      expect(reconciled.persistedVersion).toBe(3);
    });

    it('FIN-LED-05 & FIN-LED-07 & FIN-ESC-01: rejeita invariantes violados na construção e em deltas', () => {
      expect(
        () =>
          new ClubFinancialAccount(
            {
              federationId: 'fed-1',
              clubId: 'club-1',
              accountingBalance: 50n,
              availableBalance: 10n,
              escrowReserved: 10n,
              lastSequence: 1,
              currentRoundNumber: 0,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
            'acc-bad',
          ),
      ).toThrow(DomainError);

      expect(
        () =>
          new ClubFinancialAccount(
            {
              federationId: 'fed-1',
              clubId: 'club-1',
              accountingBalance: -1n,
              availableBalance: 0n,
              escrowReserved: -1n,
              lastSequence: 0,
              currentRoundNumber: 0,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
            'acc-neg-escrow',
          ),
      ).toThrow(DomainError);

      const opened = ClubFinancialAccount.open({
        id: 'acc-1',
        federationId: 'fed-1',
        clubId: 'club-1',
        createdAt: now,
      });

      // FIN-LED-03 (A15-06): bloqueia saldos acima de Number.MAX_SAFE_INTEGER na entidade antes de gravar
      expect(
        () =>
          new ClubFinancialAccount(
            {
              federationId: 'fed-1',
              clubId: 'club-1',
              accountingBalance: MAX_SAFE_MONETARY_BIGINT + 1n,
              availableBalance: MAX_SAFE_MONETARY_BIGINT + 1n,
              escrowReserved: 0n,
              lastSequence: 1,
              currentRoundNumber: 0,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
            'acc-overflow',
          ),
      ).toThrow(DomainError);

      expect(() =>
        new ClubFinancialAccount(
          {
            federationId: 'fed-1',
            clubId: 'club-1',
            accountingBalance: MAX_SAFE_MONETARY_BIGINT - 5n,
            availableBalance: MAX_SAFE_MONETARY_BIGINT - 5n,
            escrowReserved: 0n,
            lastSequence: 1,
            currentRoundNumber: 0,
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
          'acc-near-max',
        ).applyDelta({
          signedAmount: 10n,
          escrowDelta: 0n,
          nextSequence: 2,
          updatedAt: now,
        }),
      ).toThrow(DomainError);

      // Sequência pulada
      expect(() =>
        opened.applyDelta({
          signedAmount: 100n,
          escrowDelta: 0n,
          nextSequence: 2,
          updatedAt: now,
        }),
      ).toThrow(DomainError);

      // Escrow negativo no delta
      expect(() =>
        opened.applyDelta({
          signedAmount: 100n,
          escrowDelta: -100n,
          nextSequence: 1,
          updatedAt: now,
        }),
      ).toThrow(DomainError);
    });
  });

  describe('FinancialLedgerEntry', () => {
    const baseInput = () => ({
      id: 'entry-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 1,
      direction: 'credit' as const,
      amount: 10_000_000n,
      category: 'opening_balance' as const,
      description: 'Orçamento inicial da temporada 1',
      causeRef: 'season-opening:season-1',
      counterpartyLabel: 'Tesouraria',
      actorUserId: 'user-1',
      actorRole: 'system' as const,
      idempotencyKey: 'opening:fed-1:season-1:club-1',
      requestPayloadHash: 'hash-1',
      createdAt: now,
    });

    it('FIN-LED-03 & FIN-ESC-01: deriva signedAmount e escrowDelta automaticamente na factory', () => {
      const hold = FinancialLedgerEntry.create({
        ...baseInput(),
        id: 'entry-hold',
        direction: 'debit',
        category: 'escrow_hold',
        amount: 5_000_000n,
      });
      expect(hold.signedAmount).toBe(-5_000_000n);
      expect(hold.escrowDelta).toBe(5_000_000n);

      const release = FinancialLedgerEntry.create({
        ...baseInput(),
        id: 'entry-rel',
        direction: 'credit',
        category: 'escrow_release',
        amount: 5_000_000n,
      });
      expect(release.signedAmount).toBe(5_000_000n);
      expect(release.escrowDelta).toBe(-5_000_000n);
    });

    it('FIN-LED-02 & FIN-LED-03 & FIN-ESC-01: rejeita amount<=0, signedAmount invertido, escrow inválido e estorno malformado', () => {
      expect(() =>
        FinancialLedgerEntry.create({ ...baseInput(), amount: 0n }),
      ).toThrow(DomainError);

      expect(() =>
        FinancialLedgerEntry.create({ ...baseInput(), amount: -10n }),
      ).toThrow(DomainError);

      expect(() =>
        FinancialLedgerEntry.create({ ...baseInput(), sequence: 0 }),
      ).toThrow(DomainError);

      expect(
        () =>
          new FinancialLedgerEntry(
            {
              ...baseInput(),
              signedAmount: -10_000_000n, // invertido para credit
              escrowDelta: 0n,
              reversedEntryId: null,
              roundNumber: null,
              metadata: {},
            },
            'entry-inv',
          ),
      ).toThrow(DomainError);

      // Reversal sem reversedEntryId
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          id: 'rev-1',
          category: 'reversal',
          reversedEntryId: null,
        }),
      ).toThrow(DomainError);

      // Auto-estorno
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          id: 'rev-self',
          category: 'reversal',
          reversedEntryId: 'rev-self',
        }),
      ).toThrow(DomainError);

      // Não-reversal com reversedEntryId
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          category: 'admin_adjustment',
          reversedEntryId: 'entry-0',
        }),
      ).toThrow(DomainError);

      // escrow_hold com direction=credit
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          direction: 'credit',
          category: 'escrow_hold',
          escrowDelta: 10_000_000n,
        }),
      ).toThrow(DomainError);

      // Categoria comum com escrowDelta != 0
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          category: 'admin_adjustment',
          escrowDelta: 100n,
        }),
      ).toThrow(DomainError);

      // idempotencyKey curta demais
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          idempotencyKey: 'abc',
        }),
      ).toThrow(DomainError);

      // Descrição vazia
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          description: '   ',
        }),
      ).toThrow(DomainError);

      // Reversal de crédito não pode ter escrowDelta positivo (+amount viola escrowDelta = -signedAmount)
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          id: 'rev-bad-escrow',
          direction: 'credit',
          amount: 5_000_000n,
          escrowDelta: 5_000_000n,
          category: 'reversal',
          reversedEntryId: 'entry-orig',
        }),
      ).toThrow(DomainError);

      // causeRef e counterpartyLabel vazios ou acima de 120 chars são rejeitados
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          causeRef: '   ',
        }),
      ).toThrow(DomainError);
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          causeRef: 'x'.repeat(121),
        }),
      ).toThrow(DomainError);
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          counterpartyLabel: '   ',
        }),
      ).toThrow(DomainError);
      expect(() =>
        FinancialLedgerEntry.create({
          ...baseInput(),
          counterpartyLabel: 'y'.repeat(121),
        }),
      ).toThrow(DomainError);
    });
  });
});
