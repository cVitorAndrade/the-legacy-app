import {
  PES6_ATTRIBUTE_99_KEYS,
  PES6_POSITIONS,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6Position,
  normalizePes6Position,
} from '@repo/contracts';
import { InvalidPlayerAttributeError } from '../errors/invalid-player-attribute.error';
import {
  PES6_OVR_WEIGHTS_BY_POSITION,
  calculateAttributes8Modifier,
  calculatePes6Overall,
} from './pes6-overall-calculator';

function buildUniformAttributes99(value: number): Pes6Attributes99 {
  const result = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    result[key] = value;
  }
  return result;
}

const NEUTRAL_ATTRS_8: Pes6Attributes8 = {
  condition: 5,
  consistency: 5,
  weakFootFrequency: 5,
  weakFootAccuracy: 5,
};

describe('pes6-overall-calculator', () => {
  it.each(PES6_POSITIONS)(
    'possui pesos somando exatamente 1.00 para a posição %s',
    (position) => {
      const weights = PES6_OVR_WEIGHTS_BY_POSITION[position];
      const total = Object.values(weights).reduce(
        (sum, weight) => sum + (weight ?? 0),
        0,
      );

      expect(total).toBeCloseTo(1.0, 10);
    },
  );

  it.each(PES6_POSITIONS)(
    'retorna exatamente o valor uniforme quando todos os 26 atributos 1–99 são iguais e os 4 atributos 1–8 são neutros (5) na posição %s',
    (position) => {
      const overall = calculatePes6Overall({
        registeredPosition: position,
        attributes99: buildUniformAttributes99(80),
        attributes8: NEUTRAL_ATTRS_8,
      });

      expect(overall).toBe(80);
    },
  );

  it('aplica ajuste positivo (+2) quando os 4 atributos 1–8 estão no máximo (8) e negativo (-2) quando estão no mínimo (1)', () => {
    const max8: Pes6Attributes8 = {
      condition: 8,
      consistency: 8,
      weakFootFrequency: 8,
      weakFootAccuracy: 8,
    };
    const min8: Pes6Attributes8 = {
      condition: 1,
      consistency: 1,
      weakFootFrequency: 1,
      weakFootAccuracy: 1,
    };

    expect(calculateAttributes8Modifier('CF', max8)).toBe(2);
    expect(calculateAttributes8Modifier('CF', NEUTRAL_ATTRS_8)).toBe(0);
    expect(calculateAttributes8Modifier('CF', min8)).toBe(-2);
    expect(calculateAttributes8Modifier('GK', max8)).toBe(2);
    expect(calculateAttributes8Modifier('GK', min8)).toBe(-2);

    const baseAttrs = buildUniformAttributes99(82);
    expect(
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: baseAttrs,
        attributes8: max8,
      }),
    ).toBe(84);
    expect(
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: baseAttrs,
        attributes8: min8,
      }),
    ).toBe(80);
  });

  it('ignora weakFoot nos cálculos de modificador 1–8 para goleiros (GK)', () => {
    const gkWithBadWeakFoot: Pes6Attributes8 = {
      condition: 8,
      consistency: 8,
      weakFootFrequency: 1,
      weakFootAccuracy: 1,
    };

    expect(calculateAttributes8Modifier('GK', gkWithBadWeakFoot)).toBe(2);
    expect(calculateAttributes8Modifier('CF', gkWithBadWeakFoot)).toBeLessThan(
      2,
    );
  });

  it('concede bônus de +1 quando há pelo menos 3 estrelas relevantes à posição e 0 quando irrelevantes', () => {
    const baseAttrs = buildUniformAttributes99(80);

    expect(
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: baseAttrs,
        attributes8: NEUTRAL_ATTRS_8,
        specialSkills: ['artilheiro', 'matador_1x1', 'posicionamento'],
      }),
    ).toBe(81);

    expect(
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: baseAttrs,
        attributes8: NEUTRAL_ATTRS_8,
        specialSkills: ['goleiro_1x1', 'goleiro_pegador_penalti', 'carrinho'],
      }),
    ).toBe(80);
  });

  it('garante clamp final no intervalo [1, 99]', () => {
    expect(
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: buildUniformAttributes99(99),
        attributes8: {
          condition: 8,
          consistency: 8,
          weakFootFrequency: 8,
          weakFootAccuracy: 8,
        },
        specialSkills: ['artilheiro', 'matador_1x1', 'posicionamento'],
      }),
    ).toBe(99);

    expect(
      calculatePes6Overall({
        registeredPosition: 'GK',
        attributes99: buildUniformAttributes99(1),
        attributes8: {
          condition: 1,
          consistency: 1,
          weakFootFrequency: 1,
          weakFootAccuracy: 1,
        },
      }),
    ).toBe(1);
  });

  it('valoriza atributos coerentes com a posição (goleiro com goalkeepingSkills 95 e attack 30 tem OVR alto em GK e baixo em CF)', () => {
    const gkStats: Pes6Attributes99 = {
      ...buildUniformAttributes99(50),
      attack: 30,
      goalkeepingSkills: 96,
      response: 94,
      defense: 90,
      jump: 88,
      balance: 86,
      agility: 85,
      mentality: 90,
    };

    const ovrAsGk = calculatePes6Overall({
      registeredPosition: 'GK',
      attributes99: gkStats,
      attributes8: NEUTRAL_ATTRS_8,
    });
    const ovrAsCf = calculatePes6Overall({
      registeredPosition: 'CF',
      attributes99: gkStats,
      attributes8: NEUTRAL_ATTRS_8,
    });

    expect(ovrAsGk).toBeGreaterThanOrEqual(90);
    expect(ovrAsCf).toBeLessThan(65);
  });

  it.each<[string, Pes6Position | null]>([
    ['GK', 'GK'],
    ['CBT', 'CB'],
    ['LB', 'SB'],
    ['RB', 'SB'],
    ['DMF', 'DM'],
    ['CMF', 'CM'],
    ['AMF', 'AM'],
    ['LWF', 'WF'],
    ['RWF', 'WF'],
    ['LMF', 'SM'],
    ['SS', 'SS'],
    ['CF', 'CF'],
    ['UNKNOWN', null],
  ])('normaliza label de posição %s para %s', (input, expected) => {
    expect(normalizePes6Position(input)).toBe(expected);
  });

  it('SQD-OVR-01 / A03-14: rejeita NaN ou Infinity em atributos 1–99 e 1–8 em vez de propagar NaN', () => {
    const attrsWithNaN = buildUniformAttributes99(80);
    attrsWithNaN.attack = Number.NaN;

    expect(() =>
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: attrsWithNaN,
        attributes8: NEUTRAL_ATTRS_8,
      }),
    ).toThrow(InvalidPlayerAttributeError);

    expect(() =>
      calculatePes6Overall({
        registeredPosition: 'CF',
        attributes99: buildUniformAttributes99(80),
        attributes8: {
          ...NEUTRAL_ATTRS_8,
          condition: Number.POSITIVE_INFINITY,
        },
      }),
    ).toThrow(InvalidPlayerAttributeError);
  });
});
