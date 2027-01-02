import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';
import { PostLedgerEntriesUseCase } from '../post-ledger-entries/post-ledger-entries.use-case';
import {
  ReverseMatchFinancialsUseCase,
  SettleMatchFinancialsUseCase,
} from './match-financial-settlement.use-case';

describe('SettleMatchFinancialsUseCase & ReverseMatchFinancialsUseCase', () => {
  const baseSeason = {
    id: 'season-1',
    federationId: 'fed-1',
    number: 1,
    name: 'T1',
    status: 'active',
    financesConfig: {
      economyEnabled: true,
      winBonusEnabled: true,
      winBonusAmount: 200_000,
      drawBonusEnabled: true,
      drawBonusAmount: 80_000,
      goalScoredBonusEnabled: true,
      goalScoredBonusAmount: 25_000,
      cleanSheetBonusEnabled: true,
      cleanSheetBonusAmount: 50_000,
      lossPenaltyEnabled: true,
      lossPenaltyAmount: 60_000,
      matchBonusAppliesTo: { leagues: true, cups: true },
      matchBonusOverridesByCompetition: {},
    },
    operationsConfig: {
      woFineEnabled: true,
      woFineAmount: 300_000,
    },
  };

  function makeDeps(overrides?: {
    economyEnabled?: boolean;
    activeEntries?: FinancialLedgerEntry[];
  }) {
    const season = {
      ...baseSeason,
      financesConfig: {
        ...baseSeason.financesConfig,
        economyEnabled: overrides?.economyEnabled ?? true,
      },
    };
    const fedReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue({
        id: 'fed-1',
        currencySymbol: '€',
        economyModel: 'Padrão',
      }),
    } as unknown as FinanceFederationReadPort;
    const listSeasons = {
      execute: jest.fn().mockResolvedValue([season]),
    } as unknown as ListFederationSeasonsUseCase;
    const postLedgerExecuteMock = jest.fn<
      Promise<{
        idempotentHit: boolean;
        entries: Array<{ id: string }>;
        accountsByClubId: Map<string, unknown>;
      }>,
      [
        {
          lines: Array<{
            clubId: string;
            category: string;
            direction: string;
            amount: bigint;
            causeRef: string;
            minimumAvailableBalanceAfter?: bigint;
            reversedEntryId?: string;
          }>;
        },
      ]
    >((req) =>
      Promise.resolve({
        idempotentHit: false,
        entries: req.lines.map((_, i) => ({ id: `entry-${i + 1}` })),
        accountsByClubId: new Map(),
      }),
    );
    const postLedger = {
      execute: postLedgerExecuteMock,
    } as unknown as PostLedgerEntriesUseCase;
    const ledgerRepo = {
      findActiveEntriesByCauseRef: jest
        .fn()
        .mockResolvedValue(overrides?.activeEntries ?? []),
    } as unknown as FinancialLedgerRepository;
    const txManager = {
      execute: jest.fn((fn: () => Promise<unknown>) => fn()),
    } as unknown as TransactionManagerService;

    return {
      fedReadPort,
      listSeasons,
      postLedger,
      postLedgerExecuteMock,
      ledgerRepo,
      txManager,
      settleUc: new SettleMatchFinancialsUseCase(
        fedReadPort,
        listSeasons,
        postLedger,
      ),
      reverseUc: new ReverseMatchFinancialsUseCase(
        ledgerRepo,
        postLedger,
        txManager,
      ),
    };
  }

  it('FIN-CAP-01 / FED-MEM-07: liquida vitória, gols, clean sheet e penalidade por derrota em partida jogada pulando clube congelado', async () => {
    const { settleUc, postLedgerExecuteMock } = makeDeps();
    const res = await settleUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      competitionKind: 'league',
      competitionName: 'Série A',
      matchId: 'match-1',
      roundNumber: 1,
      settlementRevision: 1,
      outcomeKind: 'normal',
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      homeClubName: 'Time A',
      awayClubName: 'Time B',
      homeClubFrozen: false,
      awayClubFrozen: false,
      homeScore: 2,
      awayScore: 0,
      penaltiesHome: null,
      penaltiesAway: null,
      actorUserId: 'u-1',
      actorRole: 'admin',
    });

    expect(res.postedEntriesCount).toBe(4);
    const call = postLedgerExecuteMock.mock.calls[0]?.[0];
    expect(call).toBeDefined();
    expect(call.lines).toHaveLength(4);
    // Home: win (200k), goals (2*25k = 50k), clean sheet (50k)
    expect(call.lines.map((l) => [l.category, l.direction, l.amount])).toEqual([
      ['match_bonus', 'credit', 200_000n],
      ['match_bonus', 'credit', 50_000n],
      ['match_bonus', 'credit', 50_000n],
      ['match_penalty', 'debit', 60_000n],
    ]);
    // Nenhuma linha tem minimumAvailableBalanceAfter (débito compulsório)
    for (const line of call.lines) {
      expect(line.minimumAvailableBalanceAfter).toBeUndefined();
      expect(line.causeRef).toBe('match:match-1');
    }
  });

  it('MAT-WO-01 / T04-02: em W.O. unilateral credita apenas winBonus ao vencedor (sem gols/clean sheet) e debita apenas woFineAmount em fine (sem lossPenalty)', async () => {
    const { settleUc, postLedgerExecuteMock } = makeDeps();
    const res = await settleUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      competitionKind: 'league',
      competitionName: 'Série A',
      matchId: 'match-wo',
      roundNumber: 2,
      settlementRevision: 1,
      outcomeKind: 'wo_home',
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      homeClubName: 'Time A',
      awayClubName: 'Time B',
      homeClubFrozen: false,
      awayClubFrozen: false,
      homeScore: 3,
      awayScore: 0,
      penaltiesHome: null,
      penaltiesAway: null,
      actorUserId: 'u-admin',
      actorRole: 'admin',
    });

    expect(res.postedEntriesCount).toBe(2);
    const call = postLedgerExecuteMock.mock.calls[0]?.[0];
    expect(call).toBeDefined();
    expect(
      call.lines.map((l) => ({
        clubId: l.clubId,
        category: l.category,
        direction: l.direction,
        amount: l.amount,
      })),
    ).toEqual([
      {
        clubId: 'club-a',
        category: 'match_bonus',
        direction: 'credit',
        amount: 200_000n,
      },
      {
        clubId: 'club-b',
        category: 'fine',
        direction: 'debit',
        amount: 300_000n,
      },
    ]);
  });

  it('MAT-WO-01 / FED-MEM-07 [Decisão #1]: em wo_double aplica apenas woFineAmount em fine a clubes não congelados, sem bônus nem lossPenalty', async () => {
    const { settleUc, postLedgerExecuteMock } = makeDeps();
    const res = await settleUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      competitionKind: 'league',
      competitionName: 'Série A',
      matchId: 'match-wo2',
      roundNumber: 3,
      settlementRevision: 1,
      outcomeKind: 'wo_double',
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      homeClubName: 'Time A',
      awayClubName: 'Time B',
      homeClubFrozen: false,
      awayClubFrozen: true,
      homeScore: 0,
      awayScore: 0,
      penaltiesHome: null,
      penaltiesAway: null,
      actorUserId: null,
      actorRole: 'system',
    });

    expect(res.postedEntriesCount).toBe(1);
    const call = postLedgerExecuteMock.mock.calls[0]?.[0];
    expect(call).toBeDefined();
    expect(call.lines).toHaveLength(1);
    expect(call.lines[0]?.clubId).toBe('club-a');
    expect(call.lines[0]?.category).toBe('fine');
    expect(call.lines[0]?.direction).toBe('debit');
    expect(call.lines[0]?.amount).toBe(300_000n);
  });

  it('MAT-WO-01: em not_played ou economia desativada não gera lançamentos no ledger', async () => {
    const { settleUc, postLedgerExecuteMock } = makeDeps();
    const resNotPlayed = await settleUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      competitionKind: 'league',
      competitionName: 'Série A',
      matchId: 'match-np',
      roundNumber: 4,
      settlementRevision: 1,
      outcomeKind: 'not_played',
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      homeClubName: 'Time A',
      awayClubName: 'Time B',
      homeClubFrozen: false,
      awayClubFrozen: false,
      homeScore: null,
      awayScore: null,
      penaltiesHome: null,
      penaltiesAway: null,
      actorUserId: 'u-admin',
      actorRole: 'admin',
    });
    expect(resNotPlayed.postedEntriesCount).toBe(0);
    expect(postLedgerExecuteMock).not.toHaveBeenCalled();

    const disabled = makeDeps({ economyEnabled: false });
    const resDisabled = await disabled.settleUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      competitionKind: 'league',
      competitionName: 'Série A',
      matchId: 'match-off',
      roundNumber: 4,
      settlementRevision: 1,
      outcomeKind: 'normal',
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      homeClubName: 'Time A',
      awayClubName: 'Time B',
      homeClubFrozen: false,
      awayClubFrozen: false,
      homeScore: 1,
      awayScore: 0,
      penaltiesHome: null,
      penaltiesAway: null,
      actorUserId: 'u-admin',
      actorRole: 'admin',
    });
    expect(resDisabled.economyEnabled).toBe(false);
    expect(disabled.postLedgerExecuteMock).not.toHaveBeenCalled();
  });

  it('MAT-RET-01 / FIN-LED-01 / FIN-LED-02: ReverseMatchFinancialsUseCase estorna lançamentos ativos da partida via category reversal sem mutação', async () => {
    const fineEntry = FinancialLedgerEntry.create({
      id: 'entry-wo-fine',
      federationId: 'fed-1',
      clubId: 'club-a',
      seasonId: 'season-1',
      sequence: 2,
      direction: 'debit',
      amount: 300_000n,
      category: 'fine',
      description: 'Multa W.O. duplo',
      causeRef: 'match:match-wo2',
      counterpartyLabel: 'Tesouraria',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'match-fin:fed-1:match-wo2:r1:club-a:wo_fine',
      requestPayloadHash: 'a'.repeat(64),
      roundNumber: 3,
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    });

    const { reverseUc, postLedgerExecuteMock } = makeDeps({
      activeEntries: [fineEntry],
    });
    const res = await reverseUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'match-wo2',
      rectificationRevision: 2,
      reason: 'Clube A comprovou presença na sala',
      actorUserId: 'u-owner',
      actorRole: 'owner',
    });

    expect(res.reversedCount).toBe(1);
    const call = postLedgerExecuteMock.mock.calls[0]?.[0];
    expect(call).toBeDefined();
    expect(call.lines[0]).toMatchObject({
      clubId: 'club-a',
      direction: 'credit',
      amount: 300_000n,
      category: 'reversal',
      reversedEntryId: 'entry-wo-fine',
    });
  });
});
