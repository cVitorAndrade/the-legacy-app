import { Injectable } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID } from 'crypto';
import {
  Random,
  SeededRandom,
} from 'src/shared/domain/protocols/random.protocol';

const MAX_CRYPTO_INT_SPAN = 2 ** 48 - 1;

function hashSeedToUint32(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createMulberry32(initialState: number): () => number {
  let state = initialState >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assertValidIntRange(minInclusive: number, maxInclusive: number): void {
  if (
    !Number.isSafeInteger(minInclusive) ||
    !Number.isSafeInteger(maxInclusive)
  ) {
    throw new RangeError('Os limites do intervalo devem ser inteiros seguros.');
  }
  if (minInclusive > maxInclusive) {
    throw new RangeError(
      'O limite mínimo não pode ser maior que o limite máximo.',
    );
  }
  if (maxInclusive - minInclusive >= MAX_CRYPTO_INT_SPAN) {
    throw new RangeError('Amplitude de intervalo excede o limite suportado.');
  }
}

@Injectable()
export class CryptoRandomAdapter implements Random {
  next(): number {
    const value = randomBytes(4).readUInt32BE(0);
    return value / 4294967296;
  }

  nextInt(minInclusive: number, maxInclusive: number): number {
    assertValidIntRange(minInclusive, maxInclusive);
    if (minInclusive === maxInclusive) {
      return minInclusive;
    }
    return randomInt(minInclusive, maxInclusive + 1);
  }

  uuid(): string {
    return randomUUID();
  }

  createSeeded(seed: string): SeededRandom {
    const generator = createMulberry32(hashSeedToUint32(seed));

    const next = (): number => generator();

    const nextInt = (minInclusive: number, maxInclusive: number): number => {
      assertValidIntRange(minInclusive, maxInclusive);
      if (minInclusive === maxInclusive) {
        return minInclusive;
      }
      const span = maxInclusive - minInclusive + 1;
      return minInclusive + Math.floor(next() * span);
    };

    const shuffle = <T>(items: readonly T[]): T[] => {
      const result = [...items];
      for (let i = result.length - 1; i > 0; i -= 1) {
        const j = nextInt(0, i);
        const temp = result[i];
        result[i] = result[j];
        result[j] = temp;
      }
      return result;
    };

    return { next, nextInt, shuffle };
  }
}
