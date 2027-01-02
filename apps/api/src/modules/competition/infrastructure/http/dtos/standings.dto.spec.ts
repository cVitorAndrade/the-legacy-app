import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  DrawCompetitionParticipantsRequestDto,
  GetCompetitionRankingQueryDto,
  GetCompetitionStandingsQueryDto,
  GetStandingsOverviewQueryDto,
  SetCompetitionParticipantsRequestDto,
} from './standings.dto';

describe('Standings HTTP DTOs (contratos-de-api)', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111';

  it('valida GetStandingsOverviewQueryDto e GetCompetitionStandingsQueryDto nos limites', async () => {
    const valid = plainToInstance(GetStandingsOverviewQueryDto, {
      seasonId: validUuid,
      competitionId: validUuid,
      scope: 'home',
      stageId: validUuid,
    });
    expect(await validate(valid)).toHaveLength(0);

    const invalid = plainToInstance(GetCompetitionStandingsQueryDto, {
      scope: 'invalid_scope',
      stageId: 'not-uuid',
    });
    expect((await validate(invalid)).length).toBeGreaterThanOrEqual(2);
  });

  it('valida paginação e filtros de GetCompetitionRankingQueryDto (limites 1..100 e boolean string)', async () => {
    const valid = plainToInstance(GetCompetitionRankingQueryDto, {
      page: '2',
      limit: '100',
      clubId: validUuid,
      position: 'CF',
      search: 'Adriano',
      mvpMode: 'rating',
      disciplineMode: 'clubs',
      qualifiedOnly: 'true',
    });
    expect(await validate(valid)).toHaveLength(0);
    expect(valid.page).toBe(2);
    expect(valid.limit).toBe(100);
    expect(valid.qualifiedOnly).toBe(true);

    const outOfRange = plainToInstance(GetCompetitionRankingQueryDto, {
      page: '0',
      limit: '101',
      mvpMode: 'invalid',
      disciplineMode: 'invalid',
    });
    expect((await validate(outOfRange)).length).toBeGreaterThanOrEqual(4);
  });

  it('valida SetCompetitionParticipantsRequestDto e DrawCompetitionParticipantsRequestDto', async () => {
    const validBody = plainToInstance(SetCompetitionParticipantsRequestDto, {
      participants: [{ clubId: validUuid, entryStage: 'knockout_bye' }],
    });
    expect(await validate(validBody)).toHaveLength(0);

    const invalidBody = plainToInstance(SetCompetitionParticipantsRequestDto, {
      participants: [{ clubId: 'bad-id', entryStage: 'other' }],
    });
    expect((await validate(invalidBody)).length).toBeGreaterThan(0);

    const validDraw = plainToInstance(DrawCompetitionParticipantsRequestDto, {
      adminTag: 'sorteio-t1',
    });
    expect(await validate(validDraw)).toHaveLength(0);

    const tooLongDraw = plainToInstance(DrawCompetitionParticipantsRequestDto, {
      adminTag: 'a'.repeat(41),
    });
    expect((await validate(tooLongDraw)).length).toBeGreaterThan(0);
  });
});
