import { Injectable } from '@nestjs/common';
import { calculatePes6Overall } from 'src/modules/player/domain/services/pes6-overall-calculator';
import {
  CalculatePlayerOverallInput,
  PlayerOverallCalculator,
} from 'src/shared/domain/protocols/player-overall-calculator.protocol';

@Injectable()
export class Pes6PlayerOverallCalculatorAdapter
  implements PlayerOverallCalculator
{
  calculate(input: CalculatePlayerOverallInput): number {
    return calculatePes6Overall(input);
  }
}
