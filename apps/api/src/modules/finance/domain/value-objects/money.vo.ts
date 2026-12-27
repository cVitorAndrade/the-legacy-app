import {
  BASIS_POINTS_DENOMINATOR_BIGINT,
  applyBasisPointsHalfUp,
} from '@repo/contracts';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';

export type MoneyRoundingMode = 'half_up' | 'floor';

/**
 * Value Object imutável para valores monetários na menor unidade inteira da moeda.
 * Regra: FIN-LED-03, tempo-dinheiro-e-unidades.md — aritmética monetária estritamente em bigint.
 */
export class Money {
  private constructor(public readonly amount: bigint) {}

  static zero(): Money {
    return new Money(0n);
  }

  static fromBigInt(value: bigint): Money {
    return new Money(value);
  }

  static fromSafeInt(value: number, fieldName = 'amount'): Money {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      !Number.isSafeInteger(value)
    ) {
      throw new DomainError(
        `Valor monetário inválido em "${fieldName}": informe um número inteiro seguro.`,
        {
          code: 'INVALID_AMOUNT',
          kind: 'DOMAIN_RULE',
          details: { field: fieldName },
        },
      );
    }
    return new Money(BigInt(value));
  }

  static sum(values: readonly Money[]): Money {
    let total = 0n;
    for (const item of values) {
      total += item.amount;
    }
    return new Money(total);
  }

  add(other: Money): Money {
    return new Money(this.amount + other.amount);
  }

  subtract(other: Money): Money {
    return new Money(this.amount - other.amount);
  }

  negate(): Money {
    return new Money(-this.amount);
  }

  abs(): Money {
    return new Money(this.amount < 0n ? -this.amount : this.amount);
  }

  multiplyByInt(factor: number): Money {
    if (!Number.isSafeInteger(factor)) {
      throw new DomainError(
        'Fator de multiplicação monetária deve ser um inteiro seguro.',
        { code: 'INVALID_AMOUNT', kind: 'DOMAIN_RULE' },
      );
    }
    return new Money(this.amount * BigInt(factor));
  }

  /**
   * Aplica percentual em basis points (1% = 100 bps, 100% = 10_000 bps) sem float.
   */
  applyBasisPoints(
    bps: number,
    rounding: MoneyRoundingMode = 'half_up',
  ): Money {
    if (!Number.isSafeInteger(bps) || bps < 0) {
      throw new DomainError(
        'Basis points (bps) deve ser um número inteiro maior ou igual a zero.',
        { code: 'INVALID_AMOUNT', kind: 'DOMAIN_RULE', details: { bps } },
      );
    }

    if (rounding === 'half_up') {
      return new Money(applyBasisPointsHalfUp(this.amount, bps));
    }

    const product = this.amount * BigInt(bps);
    if (product === 0n) {
      return Money.zero();
    }

    if (product >= 0n) {
      return new Money(product / BASIS_POINTS_DENOMINATOR_BIGINT);
    }
    return new Money(
      (product - (BASIS_POINTS_DENOMINATOR_BIGINT - 1n)) /
        BASIS_POINTS_DENOMINATOR_BIGINT,
    );
  }

  isPositive(): boolean {
    return this.amount > 0n;
  }

  isNegative(): boolean {
    return this.amount < 0n;
  }

  isZero(): boolean {
    return this.amount === 0n;
  }

  equals(other: Money): boolean {
    return this.amount === other.amount;
  }

  greaterThan(other: Money): boolean {
    return this.amount > other.amount;
  }

  greaterThanOrEqual(other: Money): boolean {
    return this.amount >= other.amount;
  }

  lessThan(other: Money): boolean {
    return this.amount < other.amount;
  }

  lessThanOrEqual(other: Money): boolean {
    return this.amount <= other.amount;
  }

  /**
   * Converte para número seguro apenas na borda HTTP/JSON.
   */
  toSafeNumber(): number {
    return bigIntToSafeMonetaryNumber(this.amount);
  }

  toString(): string {
    return this.amount.toString();
  }
}

export { bigIntToSafeMonetaryNumber };
