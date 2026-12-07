import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6Position,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';

export interface CalculatePlayerOverallInput {
  registeredPosition: Pes6Position;
  attributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  specialSkills: readonly Pes6SpecialSkill[];
}

export abstract class PlayerOverallCalculator {
  abstract calculate(input: CalculatePlayerOverallInput): number;
}
