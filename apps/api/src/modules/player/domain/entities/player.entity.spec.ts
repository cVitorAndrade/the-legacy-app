import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes8,
  Pes6Attributes99,
} from '@repo/contracts';
import { Player } from './player.entity';
import { InvalidPlayerAttributeError } from '../errors/invalid-player-attribute.error';

function makeAttributes99(value = 80): Pes6Attributes99 {
  const attrs = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    attrs[key] = value;
  }
  return attrs;
}

function makeAttributes8(value = 5): Pes6Attributes8 {
  const attrs = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) {
    attrs[key] = value;
  }
  return attrs;
}

describe('Player Entity', () => {
  const fixedNow = new Date('2026-12-07T00:00:00.000Z');

  it('cria jogador válido com defaults, calcula OVR automaticamente e inclui posição registrada nas jogáveis', () => {
    const player = new Player({
      federationId: 'fed-1',
      optPlayerId: 1473,
      name: '  Adriano  ',
      shirtName: 'ADRIANO',
      originalClubName: 'Inter Milan',
      nationality: 'Brazil',
      nationalityCode: 45,
      age: 24,
      heightCm: 189,
      weightKg: 87,
      registeredPosition: 'CF',
      playablePositions: ['SS'],
      attributes99: makeAttributes99(88),
      attributes8: makeAttributes8(6),
      specialSkills: ['artilheiro', 'artilheiro', 'pivo'],
      createdAt: fixedNow,
    });

    expect(player.id).toBeTruthy();
    expect(player.name).toBe('Adriano');
    expect(player.preferredFoot).toBe('R');
    expect(player.favouredSide).toBe('S');
    expect(player.injuryTolerance).toBe('B');
    expect(player.playablePositions).toEqual(['CF', 'SS']);
    expect(player.specialSkills).toEqual(['artilheiro', 'pivo']);
    expect(player.overall).toBe(89);
    expect(player.isRetired).toBe(false);
    expect(player.createdAt).toBe(fixedNow);
    expect(player.updatedAt).toBe(fixedNow);
  });

  it('aceita optPlayerId nas faixas base (1..4999) e editado (32768..32951) e rejeita valores fora da faixa', () => {
    const edited = new Player(
      {
        federationId: 'fed-1',
        optPlayerId: 32768,
        name: 'Custom',
        nationality: 'Brazil',
        age: 20,
        registeredPosition: 'CM',
        attributes99: makeAttributes99(75),
        attributes8: makeAttributes8(5),
      },
      'player-explicit-id',
    );
    expect(edited.id).toBe('player-explicit-id');
    expect(edited.optPlayerId).toBe(32768);

    for (const badId of [0, -1, 5000, 32767, 32952, 1.5]) {
      expect(
        () =>
          new Player({
            federationId: 'fed-1',
            optPlayerId: badId,
            name: 'Invalid',
            nationality: 'Brazil',
            age: 20,
            registeredPosition: 'CM',
            attributes99: makeAttributes99(75),
            attributes8: makeAttributes8(5),
          }),
      ).toThrow(InvalidPlayerAttributeError);
    }
  });

  it.each([0, -5, 100, 75.5, Number.NaN])(
    'rejeita atributo 1–99 inválido (%s) com INVALID_PLAYER_ATTRIBUTE_99',
    (badValue) => {
      const attrs = makeAttributes99(75);
      attrs.attack = badValue;

      try {
        new Player({
          federationId: 'fed-1',
          name: 'Test',
          nationality: 'Brazil',
          age: 22,
          registeredPosition: 'CF',
          attributes99: attrs,
          attributes8: makeAttributes8(5),
        });
        fail('Deveria lançar InvalidPlayerAttributeError');
      } catch (err) {
        expect(err).toBeInstanceOf(InvalidPlayerAttributeError);
        expect((err as InvalidPlayerAttributeError).code).toBe(
          'INVALID_PLAYER_ATTRIBUTE_99',
        );
        expect((err as InvalidPlayerAttributeError).kind).toBe('DOMAIN_RULE');
      }
    },
  );

  it.each([0, -1, 9, 4.5, Number.NaN])(
    'rejeita atributo 1–8 inválido (%s) com INVALID_PLAYER_ATTRIBUTE_8',
    (badValue) => {
      const attrs8 = makeAttributes8(5);
      attrs8.consistency = badValue;

      try {
        new Player({
          federationId: 'fed-1',
          name: 'Test',
          nationality: 'Brazil',
          age: 22,
          registeredPosition: 'CF',
          attributes99: makeAttributes99(75),
          attributes8: attrs8,
        });
        fail('Deveria lançar InvalidPlayerAttributeError');
      } catch (err) {
        expect(err).toBeInstanceOf(InvalidPlayerAttributeError);
        expect((err as InvalidPlayerAttributeError).code).toBe(
          'INVALID_PLAYER_ATTRIBUTE_8',
        );
        expect((err as InvalidPlayerAttributeError).kind).toBe('DOMAIN_RULE');
      }
    },
  );

  it('aceita limites exatos: atributo 1–99 em 1 e 99, atributo 1–8 em 1 e 8, idade 15 e 46', () => {
    const pMin = new Player({
      federationId: 'fed-1',
      name: 'Min Boundary',
      nationality: 'Brazil',
      age: 15,
      heightCm: 148,
      weightKg: 1,
      nationalityCode: 0,
      registeredPosition: 'GK',
      attributes99: makeAttributes99(1),
      attributes8: makeAttributes8(1),
    });
    const pMax = new Player({
      federationId: 'fed-1',
      name: 'Max Boundary',
      nationality: 'Free Nationality',
      age: 46,
      heightCm: 211,
      weightKg: 127,
      nationalityCode: 105,
      registeredPosition: 'CF',
      attributes99: makeAttributes99(99),
      attributes8: makeAttributes8(8),
    });

    expect(pMin.overall).toBe(1);
    expect(pMax.overall).toBe(99);
  });

  it('rejeita idade, altura, peso, nome vazio ou federationId vazio fora das fronteiras', () => {
    const base = {
      federationId: 'fed-1',
      name: 'Valid',
      nationality: 'Brazil',
      age: 25,
      registeredPosition: 'CF' as const,
      attributes99: makeAttributes99(80),
      attributes8: makeAttributes8(5),
    };

    expect(() => new Player({ ...base, federationId: '   ' })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, name: '   ' })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, nationality: '' })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, age: 14 })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, age: 47 })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, heightCm: 147 })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, heightCm: 212 })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, weightKg: 0 })).toThrow(
      InvalidPlayerAttributeError,
    );
    expect(() => new Player({ ...base, weightKg: 128 })).toThrow(
      InvalidPlayerAttributeError,
    );
  });

  it('devolve cópias defensivas de objetos e arrays internos e recalcula OVR com timestamp', () => {
    const player = new Player({
      federationId: 'fed-1',
      name: 'Buffon',
      nationality: 'Italy',
      age: 28,
      registeredPosition: 'GK',
      attributes99: makeAttributes99(90),
      attributes8: makeAttributes8(5),
      overall: 85,
      createdAt: fixedNow,
    });

    const attrsCopy = player.attributes99;
    attrsCopy.attack = 1;
    expect(player.attributes99.attack).toBe(90);

    const updatedAt = new Date('2026-12-08T00:00:00.000Z');
    const recalculated = player.recalculateOverall(updatedAt);
    expect(recalculated).toBe(90);
    expect(player.overall).toBe(90);
    expect(player.updatedAt).toBe(updatedAt);

    // Aceita calculadora injetada e rejeita id vazio em rehydrate
    const customRecalc = player.recalculateOverall(updatedAt, () => 94);
    expect(customRecalc).toBe(94);
    expect(() =>
      Player.rehydrate(
        {
          federationId: 'fed-1',
          name: 'Buffon',
          nationality: 'Italy',
          age: 28,
          registeredPosition: 'GK',
          attributes99: makeAttributes99(90),
          attributes8: makeAttributes8(5),
        },
        '   ',
      ),
    ).toThrow(InvalidPlayerAttributeError);
  });

  it('TRN-EVO-03: inicializa linha de base a partir dos atributos atuais e valida baseOverall/growthType', () => {
    const player = new Player({
      federationId: 'fed-1',
      name: 'Kaka',
      nationality: 'Brazil',
      age: 24,
      registeredPosition: 'AM',
      attributes99: makeAttributes99(88),
      attributes8: makeAttributes8(6),
      specialSkills: ['drible'],
      growthType: 12,
    });

    expect(player.baseOverall).toBe(player.overall);
    expect(player.baseAttributes99).toEqual(player.attributes99);
    expect(player.baseAttributes8).toEqual(player.attributes8);
    expect(player.baseSpecialSkills).toEqual(['drible']);
    expect(player.growthType).toBe(12);

    const baseCopy = player.baseAttributes99;
    baseCopy.attack = 1;
    expect(player.baseAttributes99.attack).toBe(88);

    expect(
      () =>
        new Player({
          federationId: 'fed-1',
          name: 'Invalid Base',
          nationality: 'Brazil',
          age: 24,
          registeredPosition: 'AM',
          attributes99: makeAttributes99(80),
          attributes8: makeAttributes8(5),
          baseOverall: 0,
        }),
    ).toThrow(InvalidPlayerAttributeError);

    expect(
      () =>
        new Player({
          federationId: 'fed-1',
          name: 'Invalid Growth',
          nationality: 'Brazil',
          age: 24,
          registeredPosition: 'AM',
          attributes99: makeAttributes99(80),
          attributes8: makeAttributes8(5),
          growthType: 256,
        }),
    ).toThrow(InvalidPlayerAttributeError);
  });

  it('TRN-POS-01 / A03-06 / A03-14: Player.create deriva OVR e congela basePlayablePositions, bloqueando cruzamento GK <-> linha na criação e em learnPosition', () => {
    const cf = Player.create(
      {
        federationId: 'fed-1',
        optPlayerId: 1473,
        name: 'Ronaldo',
        nationality: 'Brazil',
        age: 25,
        registeredPosition: 'CF',
        playablePositions: ['CF', 'SS'],
        attributes99: makeAttributes99(86),
        attributes8: makeAttributes8(5),
        createdAt: fixedNow,
      },
      { id: 'p-ronaldo' },
    );

    expect(cf.id).toBe('p-ronaldo');
    expect(cf.overall).toBe(86);
    expect(cf.baseOverall).toBe(86);
    expect(cf.basePlayablePositions).toEqual(['CF', 'SS']);
    expect(cf.retiringAtSeasonEnd).toBe(false);

    // Aprender posição de linha preserva basePlayablePositions e registeredPosition
    const later = new Date('2026-12-20T00:00:00.000Z');
    cf.learnPosition('WF', later);
    expect(cf.playablePositions).toEqual(['CF', 'SS', 'WF']);
    expect(cf.basePlayablePositions).toEqual(['CF', 'SS']);
    expect(cf.registeredPosition).toBe('CF');
    expect(cf.updatedAt).toBe(later);

    // Jogador de linha não pode aprender GK
    expect(() => cf.learnPosition('GK', later)).toThrow(
      InvalidPlayerAttributeError,
    );

    // Goleiro não pode ser criado com posição de linha nem aprender posição de linha
    expect(() =>
      Player.create({
        federationId: 'fed-1',
        name: 'GK Invalid',
        nationality: 'Italy',
        age: 28,
        registeredPosition: 'GK',
        playablePositions: ['GK', 'CB'],
        attributes99: makeAttributes99(80),
        attributes8: makeAttributes8(5),
      }),
    ).toThrow(InvalidPlayerAttributeError);

    const gk = Player.create({
      federationId: 'fed-1',
      name: 'Buffon',
      nationality: 'Italy',
      age: 28,
      registeredPosition: 'GK',
      playablePositions: ['GK'],
      attributes99: makeAttributes99(88),
      attributes8: makeAttributes8(5),
    });
    expect(() => gk.learnPosition('CB', later)).toThrow(
      InvalidPlayerAttributeError,
    );

    gk.markRetiringAtSeasonEnd(true, later);
    expect(gk.retiringAtSeasonEnd).toBe(true);
  });
});
