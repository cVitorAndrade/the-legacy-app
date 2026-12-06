export interface SeededRandom {
  next(): number;
  nextInt(minInclusive: number, maxInclusive: number): number;
  shuffle<T>(items: readonly T[]): T[];
}

export abstract class Random {
  abstract next(): number;
  abstract nextInt(minInclusive: number, maxInclusive: number): number;
  abstract uuid(): string;
  abstract createSeeded(seed: string): SeededRandom;
}
