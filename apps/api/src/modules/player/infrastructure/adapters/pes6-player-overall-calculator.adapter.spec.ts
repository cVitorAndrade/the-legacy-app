import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Pes6PlayerOverallCalculatorAdapter } from './pes6-player-overall-calculator.adapter';

describe('Pes6PlayerOverallCalculatorAdapter', () => {
  it('delega ao serviço puro calculatePes6Overall considerando atributos 1–99, 1–8 e estrelas', () => {
    const adapter = new Pes6PlayerOverallCalculatorAdapter();
    const attrs99 = {} as Pes6Attributes99;
    for (const key of PES6_ATTRIBUTE_99_KEYS) {
      attrs99[key] = 85;
    }

    const overall = adapter.calculate({
      registeredPosition: 'CF',
      attributes99: attrs99,
      attributes8: {
        condition: 7,
        consistency: 7,
        weakFootFrequency: 6,
        weakFootAccuracy: 6,
      },
      specialSkills: ['artilheiro', 'posicionamento', 'matador_1x1'],
    });

    expect(overall).toBeGreaterThanOrEqual(85);
    expect(overall).toBeLessThanOrEqual(99);
  });
});
