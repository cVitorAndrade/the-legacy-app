import { Player as PrismaPlayer, Prisma } from '@repo/database';
import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes8,
  Pes6Attributes99,
} from '@repo/contracts';
import { DuplicateFederationPlayerError } from 'src/modules/player/application/errors/duplicate-federation-player.error';
import { PlayerNotFoundError } from 'src/modules/player/application/errors/player-not-found.error';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaPlayerRepository } from './prisma-player.repository';

function makePlayer(
  id: string,
  federationId = 'fed-1',
  optPlayerId: number | null = null,
): Player {
  const attributes99 = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) attributes99[key] = 80;
  const attributes8 = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) attributes8[key] = 5;

  return Player.create(
    {
      federationId,
      optPlayerId,
      name: `Player ${id}`,
      nationality: 'Brazil',
      age: 24,
      registeredPosition: 'CF',
      attributes99,
      attributes8,
    },
    { id },
  );
}

function makeRawRow(player: Player): PrismaPlayer {
  return {
    id: player.id,
    federationId: player.federationId,
    optPlayerId: player.optPlayerId,
    name: player.name,
    shirtName: null,
    originalClubName: null,
    nationality: player.nationality,
    nationalityCode: null,
    age: player.age,
    heightCm: null,
    weightKg: null,
    preferredFoot: player.preferredFoot,
    favouredSide: player.favouredSide,
    injuryTolerance: player.injuryTolerance,
    registeredPosition: player.registeredPosition,
    playablePositions: player.playablePositions,
    basePlayablePositions: player.basePlayablePositions,
    overall: player.overall,
    baseOverall: player.baseOverall,
    attributes99: player.attributes99 as unknown as Prisma.JsonValue,
    baseAttributes99: player.baseAttributes99 as unknown as Prisma.JsonValue,
    attributes8: player.attributes8 as unknown as Prisma.JsonValue,
    baseAttributes8: player.baseAttributes8 as unknown as Prisma.JsonValue,
    specialSkills: player.specialSkills,
    baseSpecialSkills: player.baseSpecialSkills,
    growthType: player.growthType,
    retiringAtSeasonEnd: player.retiringAtSeasonEnd,
    isRetired: false,
    createdAt: player.createdAt,
    updatedAt: player.updatedAt,
  };
}

describe('PrismaPlayerRepository', () => {
  const createManyMock = jest.fn();
  const findFirstMock = jest.fn();
  const findManyMock = jest.fn();
  const countMock = jest.fn();
  const updateManyMock = jest.fn();

  const prismaService = {
    player: {
      createMany: createManyMock,
      findFirst: findFirstMock,
      findMany: findManyMock,
      count: countMock,
      updateMany: updateManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaPlayerRepository(prismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('não chama createMany quando a lista está vazia', async () => {
    await repository.createMany([]);
    expect(createManyMock).not.toHaveBeenCalled();
  });

  it('A03-16: divide createMany em chunks de 500 quando o lote excede 500 jogadores', async () => {
    const players = Array.from({ length: 1_250 }, (_, idx) =>
      makePlayer(`p-${idx + 1}`, 'fed-1', idx + 1),
    );
    await repository.createMany(players);

    expect(createManyMock).toHaveBeenCalledTimes(3);
    expect(
      (createManyMock.mock.calls[0] as [{ data: unknown[] }])[0].data,
    ).toHaveLength(500);
    expect(
      (createManyMock.mock.calls[1] as [{ data: unknown[] }])[0].data,
    ).toHaveLength(500);
    expect(
      (createManyMock.mock.calls[2] as [{ data: unknown[] }])[0].data,
    ).toHaveLength(250);
  });

  it('PLT-TEN-01 / A03-10: filtra por federationId em findById, findByOptPlayerIds, findManyByFederation, findPageByFederation, countByFederation, save e updateMany', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    expect(await repository.findById('fed-1', 'missing')).toBeNull();
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { id: 'missing', federationId: 'fed-1' },
    });

    const p = makePlayer('p-1', 'fed-1', 1500);
    const raw = makeRawRow(p);

    findManyMock.mockResolvedValueOnce([raw]);
    const list = await repository.findManyByFederation('fed-1');
    expect(list).toHaveLength(1);
    expect(findManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1' },
      orderBy: [{ overall: 'desc' }, { name: 'asc' }, { id: 'asc' }],
    });

    // findByOptPlayerIds vazio não bate no banco
    expect(await repository.findByOptPlayerIds('fed-1', [])).toEqual([]);
    findManyMock.mockResolvedValueOnce([raw]);
    const byOptIds = await repository.findByOptPlayerIds('fed-1', [1500, 1500]);
    expect(byOptIds).toHaveLength(1);
    expect(findManyMock).toHaveBeenLastCalledWith({
      where: { federationId: 'fed-1', optPlayerId: { in: [1500] } },
      orderBy: [{ optPlayerId: 'asc' }, { id: 'asc' }],
    });

    // findPageByFederation impõe teto de limit <= 200 e filtra por tenant
    findManyMock.mockResolvedValueOnce([raw]);
    countMock.mockResolvedValueOnce(1);
    const page = await repository.findPageByFederation({
      federationId: 'fed-1',
      position: 'CF',
      minOverall: 70,
      maxOverall: 90,
      search: 'Player',
      limit: 9999,
      offset: 10,
    });
    expect(page.total).toBe(1);
    expect(page.items).toHaveLength(1);
    const pageCall = (
      findManyMock.mock.calls[findManyMock.mock.calls.length - 1] as [
        { take: number; skip: number; where: Record<string, unknown> },
      ]
    )[0];
    expect(pageCall.take).toBe(200);
    expect(pageCall.skip).toBe(10);
    expect(pageCall.where).toMatchObject({
      federationId: 'fed-1',
      registeredPosition: 'CF',
      isRetired: false,
    });

    countMock.mockResolvedValueOnce(42);
    expect(await repository.countByFederation('fed-1')).toBe(42);
    expect(countMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1' },
    });

    // save e updateMany sempre escopados por (id, federationId) e rejeitam quando count === 0
    updateManyMock.mockResolvedValue({ count: 1 });
    await repository.save(p);
    expect(updateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p-1', federationId: 'fed-1' },
      }),
    );

    await repository.updateMany([p]);
    expect(updateManyMock).toHaveBeenCalledTimes(2);

    updateManyMock.mockResolvedValueOnce({ count: 0 });
    await expect(repository.save(p)).rejects.toBeInstanceOf(
      PlayerNotFoundError,
    );
  });

  it('FED-EXP-01 / PLT-TEN-01: traduz P2002 em createMany para DuplicateFederationPlayerError e protege limit/offset contra NaN/Infinity', async () => {
    const p = makePlayer('p-dup', 'fed-1', 1500);
    createManyMock.mockRejectedValueOnce({ code: 'P2002' });

    await expect(repository.createMany([p])).rejects.toBeInstanceOf(
      DuplicateFederationPlayerError,
    );

    findManyMock.mockResolvedValueOnce([]);
    countMock.mockResolvedValueOnce(0);
    await repository.findPageByFederation({
      federationId: 'fed-1',
      limit: Number.NaN,
      offset: Number.POSITIVE_INFINITY,
    });
    const lastCall = (
      findManyMock.mock.calls[findManyMock.mock.calls.length - 1] as [
        { take: number; skip: number },
      ]
    )[0];
    expect(lastCall.take).toBe(200);
    expect(lastCall.skip).toBe(0);
  });
});
