import 'reflect-metadata';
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
  PlaceOpeningAuctionBidRequestDto,
  RerollBalancedDraftRequestDto,
  ResolveDraftTimeoutRequestDto,
  SubmitDraftPickRequestDto,
  UpdateDraftShortlistRequestDto,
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
  });
});
