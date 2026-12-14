import { ClubFinancialAccount } from '../entities/club-financial-account.entity';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
import { NON_REVERSIBLE_CATEGORIES } from '../enums/finance.enum';
import {
  computeReconciliationDiff,
  computeRequestPayloadHash,
} from './finance-policy.service';

/**
 * PRNG determinístico (Mulberry32) para testes de propriedade 100% reproduzíveis.
 */
function createMulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Finance Ledger Property-Based Invariants (FIN-LED-01..07, FIN-ESC-01)', () => {
  it('FIN-LED-05 & FIN-LED-02 & FIN-LED-04 & FIN-ESC-01: mantém todas as identidades contábeis após 50 sequências pseudo-aleatórias de créditos, débitos, escrow, estornos e replays idempotentes', () => {
    const baseDate = new Date('2026-12-14T10:00:00.000Z');

    for (let seed = 1; seed <= 50; seed += 1) {
      const rand = createMulberry32(seed * 7919);
      let account = ClubFinancialAccount.open({
        id: `acc-${seed}`,
        federationId: 'fed-prop',
        clubId: 'club-prop',
        createdAt: baseDate,
      });

      const entries: FinancialLedgerEntry[] = [];
      const entriesByIdempotencyKey = new Map<string, FinancialLedgerEntry>();
      const reversedIds = new Set<string>();

      const appendWithIdempotency = (
        entryFactory: (seq: number) => FinancialLedgerEntry,
      ) => {
        const probe = entryFactory(account.lastSequence + 1);
        const existing = entriesByIdempotencyKey.get(probe.idempotencyKey);
        if (existing) {
          // Replay idempotente: saldo e sequência não podem mudar
          return existing;
        }
        entries.push(probe);
        entriesByIdempotencyKey.set(probe.idempotencyKey, probe);
        if (probe.reversedEntryId) {
          reversedIds.add(probe.reversedEntryId);
        }
        account = account.applyDelta({
          signedAmount: probe.signedAmount,
          escrowDelta: probe.escrowDelta,
          nextSequence: probe.sequence,
          updatedAt: baseDate,
        });
        return probe;
      };

      // Abertura #1
      appendWithIdempotency((seq) =>
        FinancialLedgerEntry.create({
          id: `e-${seed}-${seq}`,
          federationId: 'fed-prop',
          clubId: 'club-prop',
          seasonId: 'season-1',
          sequence: seq,
          direction: 'credit',
          amount: 100_000_000n,
          category: 'opening_balance',
          description: 'Abertura',
          causeRef: 'opening:1',
          counterpartyLabel: 'Tesouraria',
          actorUserId: null,
          actorRole: 'system',
          idempotencyKey: `key-${seed}-opening`,
          requestPayloadHash: computeRequestPayloadHash({ seed, seq: 1 }),
          createdAt: baseDate,
        }),
      );

      for (let step = 0; step < 40; step += 1) {
        const op = Math.floor(rand() * 6);
        const amount = BigInt((Math.floor(rand() * 20) + 1) * 500_000);

        if (op === 0) {
          // Crédito operacional
          appendWithIdempotency((seq) =>
            FinancialLedgerEntry.create({
              id: `e-${seed}-${seq}`,
              federationId: 'fed-prop',
              clubId: 'club-prop',
              seasonId: 'season-1',
              sequence: seq,
              direction: 'credit',
              amount,
              category: 'match_bonus',
              description: `Bonus step ${step}`,
              causeRef: `bonus:${step}`,
              counterpartyLabel: 'Liga',
              actorUserId: 'u-1',
              actorRole: 'owner',
              idempotencyKey: `key-${seed}-${step}`,
              requestPayloadHash: computeRequestPayloadHash({ seed, step }),
              createdAt: baseDate,
            }),
          );
        } else if (op === 1) {
          // Débito operacional
          appendWithIdempotency((seq) =>
            FinancialLedgerEntry.create({
              id: `e-${seed}-${seq}`,
              federationId: 'fed-prop',
              clubId: 'club-prop',
              seasonId: 'season-1',
              sequence: seq,
              direction: 'debit',
              amount,
              category: 'salary_payroll',
              description: `Folha step ${step}`,
              causeRef: `payroll:${step}`,
              counterpartyLabel: 'Elenco',
              actorUserId: 'u-1',
              actorRole: 'owner',
              idempotencyKey: `key-${seed}-${step}`,
              requestPayloadHash: computeRequestPayloadHash({ seed, step }),
              createdAt: baseDate,
            }),
          );
        } else if (op === 2) {
          // Escrow hold
          appendWithIdempotency((seq) =>
            FinancialLedgerEntry.create({
              id: `e-${seed}-${seq}`,
              federationId: 'fed-prop',
              clubId: 'club-prop',
              seasonId: 'season-1',
              sequence: seq,
              direction: 'debit',
              amount,
              category: 'escrow_hold',
              description: `Hold step ${step}`,
              causeRef: `auction:${step}`,
              counterpartyLabel: 'Escrow',
              actorUserId: 'u-1',
              actorRole: 'member',
              idempotencyKey: `key-${seed}-${step}`,
              requestPayloadHash: computeRequestPayloadHash({ seed, step }),
              createdAt: baseDate,
            }),
          );
        } else if (op === 3 && account.escrowReserved > 0n) {
          // Escrow release dentro do reservado
          const releaseAmt =
            amount <= account.escrowReserved ? amount : account.escrowReserved;
          appendWithIdempotency((seq) =>
            FinancialLedgerEntry.create({
              id: `e-${seed}-${seq}`,
              federationId: 'fed-prop',
              clubId: 'club-prop',
              seasonId: 'season-1',
              sequence: seq,
              direction: 'credit',
              amount: releaseAmt,
              category: 'escrow_release',
              description: `Release step ${step}`,
              causeRef: `auction:${step}`,
              counterpartyLabel: 'Escrow',
              actorUserId: 'u-1',
              actorRole: 'system',
              idempotencyKey: `key-${seed}-${step}`,
              requestPayloadHash: computeRequestPayloadHash({ seed, step }),
              createdAt: baseDate,
            }),
          );
        } else if (op === 4) {
          // Estorno de um lançamento elegível (incluindo verificação de neutralização exata)
          const candidates = entries.filter(
            (e) =>
              !NON_REVERSIBLE_CATEGORIES.has(e.category) &&
              !reversedIds.has(e.id) &&
              account.escrowReserved - e.escrowDelta >= 0n,
          );
          if (candidates.length > 0) {
            const target = candidates[Math.floor(rand() * candidates.length)];
            const availableBefore = account.availableBalance;
            const escrowBefore = account.escrowReserved;

            appendWithIdempotency((seq) =>
              FinancialLedgerEntry.create({
                id: `e-${seed}-${seq}`,
                federationId: 'fed-prop',
                clubId: 'club-prop',
                seasonId: 'season-1',
                sequence: seq,
                direction: target.direction === 'credit' ? 'debit' : 'credit',
                amount: target.amount,
                escrowDelta: -target.escrowDelta,
                category: 'reversal',
                description: `Estorno de #${target.sequence}`,
                causeRef: `reversal:${target.id}`,
                counterpartyLabel: 'Tesouraria',
                actorUserId: 'u-1',
                actorRole: 'admin',
                idempotencyKey: `rev-${seed}-${target.id}`,
                requestPayloadHash: computeRequestPayloadHash({
                  rev: target.id,
                }),
                reversedEntryId: target.id,
                createdAt: baseDate,
              }),
            );

            // Invariante: estorno anula exatamente signedAmount e escrowDelta do lançamento original
            expect(account.availableBalance).toBe(
              availableBefore - target.signedAmount,
            );
            expect(account.escrowReserved).toBe(
              escrowBefore - target.escrowDelta,
            );
          }
        } else if (entries.length > 0) {
          // Replay idempotente de uma chave existente -> não altera estado
          const sample = entries[Math.floor(rand() * entries.length)];
          const seqBefore = account.lastSequence;
          const availBefore = account.availableBalance;
          const escrowBefore = account.escrowReserved;

          appendWithIdempotency((seq) =>
            FinancialLedgerEntry.create({
              id: `dup-${seed}-${seq}`,
              federationId: 'fed-prop',
              clubId: 'club-prop',
              seasonId: 'season-1',
              sequence: seq,
              direction: sample.direction,
              amount: sample.amount,
              escrowDelta: sample.escrowDelta,
              category: sample.category,
              description: sample.description,
              causeRef: sample.causeRef,
              counterpartyLabel: sample.counterpartyLabel,
              actorUserId: sample.actorUserId,
              actorRole: sample.actorRole,
              idempotencyKey: sample.idempotencyKey,
              requestPayloadHash: sample.requestPayloadHash,
              reversedEntryId: sample.reversedEntryId,
              createdAt: baseDate,
            }),
          );

          expect(account.lastSequence).toBe(seqBefore);
          expect(account.availableBalance).toBe(availBefore);
          expect(account.escrowReserved).toBe(escrowBefore);
        }

        // Verifica todas as identidades contábeis após CADA passo
        let sumSigned = 0n;
        let sumEscrow = 0n;
        for (let idx = 0; idx < entries.length; idx += 1) {
          expect(entries[idx].sequence).toBe(idx + 1);
          sumSigned += entries[idx].signedAmount;
          sumEscrow += entries[idx].escrowDelta;
        }

        expect(sumEscrow >= 0n).toBe(true);
        expect(account.availableBalance).toBe(sumSigned);
        expect(account.escrowReserved).toBe(sumEscrow);
        expect(account.accountingBalance).toBe(
          account.availableBalance + account.escrowReserved,
        );
        expect(
          computeReconciliationDiff(account, {
            availableBalance: sumSigned,
            escrowReserved: sumEscrow,
            lastSequence: entries.length,
            entriesCount: entries.length,
          }).isConsistent,
        ).toBe(true);
      }
    }
  });
});
