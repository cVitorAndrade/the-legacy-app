import 'reflect-metadata';
import { MAX_MONETARY_ENTRY_AMOUNT_NUMBER, MAX_OVR } from '@repo/contracts';
import {
  DRAFT_MAX_SHORTLIST_LENGTH,
  MAX_DRAFT_SEED_LENGTH,
} from '@repo/draft-core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ChangeLobbyDraftModeRequestDto,
  DryRunDraftActionRequestDto,
  ListDraftEventsQueryDto,
  NominateOpeningAuctionRequestDto,
  PlaceOpeningAuctionBidRequestDto,
  RerollBalancedDraftRequestDto,
  ResolveDraftTimeoutRequestDto,
  SubmitDraftPickRequestDto,
  UpdateDraftShortlistRequestDto,
  UpdateLobbyAuctionConfigRequestDto,
} from './draft.dto';

describe('Draft HTTP DTOs (borda de entrada)', () => {
  it('valida limites exatos em ChangeLobbyDraftMode, SubmitDraftPick e PlaceOpeningAuctionBid', async () => {
    const badMode = plainToInstance(ChangeLobbyDraftModeRequestDto, {
      mode: 'unknown',
    });
    expect(await validate(badMode)).not.toHaveLength(0);

    const okMode = plainToInstance(ChangeLobbyDraftModeRequestDto, {
      mode: 'opening_auction',
    });
    expect(await validate(okMode)).toHaveLength(0);

    const zeroBid = plainToInstance(PlaceOpeningAuctionBidRequestDto, {
      amount: 0,
    });
    expect(await validate(zeroBid)).not.toHaveLength(0);

    const okBid = plainToInstance(PlaceOpeningAuctionBidRequestDto, {
      amount: 1,
    });
    expect(await validate(okBid)).toHaveLength(0);

    const emptyPick = plainToInstance(SubmitDraftPickRequestDto, {
      playerId: '',
    });
    expect(await validate(emptyPick)).not.toHaveLength(0);

    const badShortIdemp = plainToInstance(SubmitDraftPickRequestDto, {
      playerId: 'p-1',
      idempotencyKey: 'abc', // min 4
    });
    expect(await validate(badShortIdemp)).not.toHaveLength(0);

    const okMinIdemp = plainToInstance(SubmitDraftPickRequestDto, {
      playerId: 'p-1',
      idempotencyKey: 'abcd',
    });
    expect(await validate(okMinIdemp)).toHaveLength(0);
  });

  it('respeita constantes canônicas de @repo/draft-core para shortlist (60), seed (40) e paginação', async () => {
    const shortlist60 = plainToInstance(UpdateDraftShortlistRequestDto, {
      playerIds: Array.from(
        { length: DRAFT_MAX_SHORTLIST_LENGTH },
        (_, i) => `p-${i}`,
      ),
    });
    expect(await validate(shortlist60)).toHaveLength(0);

    const shortlist61 = plainToInstance(UpdateDraftShortlistRequestDto, {
      playerIds: Array.from(
        { length: DRAFT_MAX_SHORTLIST_LENGTH + 1 },
        (_, i) => `p-${i}`,
      ),
    });
    expect(await validate(shortlist61)).not.toHaveLength(0);

    const seedOk = plainToInstance(RerollBalancedDraftRequestDto, {
      customSeed: 'A'.repeat(MAX_DRAFT_SEED_LENGTH),
    });
    expect(await validate(seedOk)).toHaveLength(0);

    const seedTooLong = plainToInstance(RerollBalancedDraftRequestDto, {
      customSeed: 'A'.repeat(MAX_DRAFT_SEED_LENGTH + 1),
    });
    expect(await validate(seedTooLong)).not.toHaveLength(0);

    const badEventsLimit = plainToInstance(ListDraftEventsQueryDto, {
      afterSequence: -1,
      limit: 201,
    });
    expect(await validate(badEventsLimit)).not.toHaveLength(0);

    const okTimeout = plainToInstance(ResolveDraftTimeoutRequestDto, {
      forceAutoPick: true,
      expectedSlotIndex: 0,
      expectedLotId: 'lot-1',
    });
    expect(await validate(okTimeout)).toHaveLength(0);

    const badDryRun = plainToInstance(DryRunDraftActionRequestDto, {
      kind: 'invalid',
    });
    expect(await validate(badDryRun)).not.toHaveLength(0);

    // DRF-FIN-01 / A14-02: limites exatos de UpdateLobbyAuctionConfigRequestDto
    const okLobbyCfg = plainToInstance(UpdateLobbyAuctionConfigRequestDto, {
      openingBidMode: 'ovr_reference_pct',
      fixedOpeningBid: 1,
      openingBidOvrPercent: 50,
      minBidIncrement: 100_000,
      auctionLotTimerSeconds: 45,
      auctionAntiSnipingWindowSec: 10,
      auctionAntiSnipingExtensionSec: 15,
      ovrReferenceValueEnabled: true,
      ovrReferenceValueTiers: [
        { minOverall: 1, maxOverall: 99, referenceValue: 2_000_000 },
      ],
      clubBudgetAdjustments: [{ clubId: 'club-1', targetBudget: 50_000_000 }],
    });
    expect(await validate(okLobbyCfg)).toHaveLength(0);

    const zeroFloorLobbyCfg = plainToInstance(
      UpdateLobbyAuctionConfigRequestDto,
      {
        fixedOpeningBid: 0,
      },
    );
    expect(await validate(zeroFloorLobbyCfg)).not.toHaveLength(0);

    const badPctLobbyCfg = plainToInstance(UpdateLobbyAuctionConfigRequestDto, {
      openingBidOvrPercent: 9, // min 10
    });
    expect(await validate(badPctLobbyCfg)).not.toHaveLength(0);

    const negBudgetLobbyCfg = plainToInstance(
      UpdateLobbyAuctionConfigRequestDto,
      {
        clubBudgetAdjustments: [{ clubId: 'club-1', targetBudget: -1 }],
      },
    );
    expect(await validate(negBudgetLobbyCfg)).not.toHaveLength(0);

    // DRF-CFG-01 / A14-05: seedTag opcional respeita teto MAX_DRAFT_SEED_LENGTH
    const okSeedTag = plainToInstance(RerollBalancedDraftRequestDto, {
      seedTag: 'RODADA-FINAL',
    });
    expect(await validate(okSeedTag)).toHaveLength(0);
    const badSeedTag = plainToInstance(RerollBalancedDraftRequestDto, {
      seedTag: 'X'.repeat(MAX_DRAFT_SEED_LENGTH + 1),
    });
    expect(await validate(badSeedTag)).not.toHaveLength(0);

    // FIN-LED-03 / fonte-unica-de-regras: teto monetário em lances/nomeações/dry-run e ArrayMaxSize(MAX_OVR = 99)
    const overMaxBid = plainToInstance(PlaceOpeningAuctionBidRequestDto, {
      amount: MAX_MONETARY_ENTRY_AMOUNT_NUMBER + 1,
    });
    expect(await validate(overMaxBid)).not.toHaveLength(0);

    const overMaxNom = plainToInstance(NominateOpeningAuctionRequestDto, {
      playerId: 'p-1',
      openingBidOverride: MAX_MONETARY_ENTRY_AMOUNT_NUMBER + 1,
    });
    expect(await validate(overMaxNom)).not.toHaveLength(0);

    const overMaxDryRun = plainToInstance(DryRunDraftActionRequestDto, {
      kind: 'bid',
      amount: MAX_MONETARY_ENTRY_AMOUNT_NUMBER + 1,
    });
    expect(await validate(overMaxDryRun)).not.toHaveLength(0);

    const tiers99 = Array.from({ length: MAX_OVR }, (_, i) => ({
      minOverall: i + 1,
      maxOverall: i + 1,
      referenceValue: 1_000_000,
    }));
    expect(
      await validate(
        plainToInstance(UpdateLobbyAuctionConfigRequestDto, {
          ovrReferenceValueTiers: tiers99,
        }),
      ),
    ).toHaveLength(0);

    const tiers100 = [
      ...tiers99,
      { minOverall: 99, maxOverall: 99, referenceValue: 1_000_000 },
    ];
    expect(
      await validate(
        plainToInstance(UpdateLobbyAuctionConfigRequestDto, {
          ovrReferenceValueTiers: tiers100,
        }),
      ),
    ).not.toHaveLength(0);
  });
});
