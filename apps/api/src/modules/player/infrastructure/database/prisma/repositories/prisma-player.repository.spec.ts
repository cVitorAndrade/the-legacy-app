import { Player as PrismaPlayer, Prisma } from '@repo/database';
import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes8,
  Pes6Attributes99,
} from 'src/modules/player/domain/constants/pes6-player.constants';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaPlayerRepository } from './prisma-player.repository';

function makePlayer(id: string, federationId = 'fed-1'): Player {
  const attributes99 = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) attributes99[key] = 80;
  const attributes8 = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) attributes8[key] = 5;

  return new Player(
    {
      federationId,
      name: `Player ${id}`,
      nationality: 'Brazil',
      age: 24,
      registeredPosition: 'CF',
      attributes99,
      attributes8,
    },
    id,
  );
}

describe('PrismaPlayerRepository', () => {
  const createManyMock = jest.fn();
  const findFirstMock = jest.fn();
  const findManyMock = jest.fn();
  const countMock = jest.fn();

  const prismaService = {
    player: {
      createMany: createManyMock,
      findFirst: findFirstMock,
      findMany: findManyMock,
      count: countMock,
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

  it('persiste jogadores em lotes via createMany', async () => {
    const players = [makePlayer('p-1'), makePlayer('p-2')];
    await repository.createMany(players);

    expect(createManyMock).toHaveBeenCalledTimes(1);
    const callArg = (
      createManyMock.mock.calls[0] as [
        { data: Array<{ id: string; federationId: string }> },
      ]
    )[0];
    expect(callArg.data).toHaveLength(2);
    expect(callArg.data[0]).toMatchObject({ id: 'p-1', federationId: 'fed-1' });
    expect(callArg.data[1]).toMatchObject({ id: 'p-2', federationId: 'fed-1' });
  });

  it('filtra explicitamente por federationId em findById, findManyByFederation e countByFederation', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    expect(await repository.findById('fed-1', 'missing')).toBeNull();
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { id: 'missing', federationId: 'fed-1' },
    });

    const p = makePlayer('p-1', 'fed-1');
    const raw: PrismaPlayer = {
      id: p.id,
      federationId: p.federationId,
      optPlayerId: null,
      name: p.name,
      shirtName: null,
      originalClubName: null,
      nationality: p.nationality,
      nationalityCode: null,
      age: p.age,
      heightCm: null,
      weightKg: null,
      preferredFoot: p.preferredFoot,
      favouredSide: p.favouredSide,
      injuryTolerance: p.injuryTolerance,
      registeredPosition: p.registeredPosition,
      playablePositions: p.playablePositions,
      overall: p.overall,
      baseOverall: p.baseOverall,
      attributes99: p.attributes99 as unknown as Prisma.JsonValue,
      baseAttributes99: p.baseAttributes99 as unknown as Prisma.JsonValue,
      attributes8: p.attributes8 as unknown as Prisma.JsonValue,
      baseAttributes8: p.baseAttributes8 as unknown as Prisma.JsonValue,
      specialSkills: p.specialSkills,
      baseSpecialSkills: p.baseSpecialSkills,
      growthType: p.growthType,
      isRetired: false,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };

    findManyMock.mockResolvedValueOnce([raw]);
    const list = await repository.findManyByFederation('fed-1');
    expect(list).toHaveLength(1);
    expect(findManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1' },
      orderBy: [{ overall: 'desc' }, { name: 'asc' }],
    });

    countMock.mockResolvedValueOnce(42);
    expect(await repository.countByFederation('fed-1')).toBe(42);
    expect(countMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1' },
    });
  });
});
