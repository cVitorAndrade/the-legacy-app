import {
  isStrictUtcIsoDateTime,
  isValidIanaTimezone,
  validateContinuousOverallTiers,
  validateTiebreakers,
} from '@repo/contracts';
import { plainToInstance, type ClassConstructor } from 'class-transformer';
import {
  ValidateIf,
  registerDecorator,
  validateSync,
  type ValidationArguments,
  type ValidationError,
  type ValidationOptions,
} from 'class-validator';

const FORBIDDEN_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export function isSafeRecordKey(key: string): boolean {
  const trimmed = key.trim();
  return (
    trimmed.length > 0 &&
    !FORBIDDEN_OBJECT_KEYS.has(key) &&
    !FORBIDDEN_OBJECT_KEYS.has(trimmed)
  );
}

export function IsSafeIdentifier(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSafeIdentifier',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isSafeRecordKey(value);
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'Identificador'} não pode ser vazio nem usar chaves reservadas (__proto__, constructor, prototype).`;
        },
      },
    });
  };
}

/**
 * Permite omitir a propriedade (`undefined`), mas rejeita explicitamente `null`
 * (evitando o bypass do `@IsOptional()` padrão do class-validator que pula validadores em `null`).
 */
export function IsOptionalNonNull(): PropertyDecorator {
  return ValidateIf((_object: unknown, value: unknown) => value !== undefined);
}

function collectNestedErrorPaths(
  errors: readonly ValidationError[],
  prefix: string,
): string[] {
  const paths: string[] = [];
  for (const error of errors) {
    const nextPrefix = prefix ? `${prefix}.${error.property}` : error.property;
    if (error.constraints) {
      const firstMsg = Object.values(error.constraints)[0];
      paths.push(`${nextPrefix}: ${firstMsg}`);
    }
    if (error.children && error.children.length > 0) {
      paths.push(...collectNestedErrorPaths(error.children, nextPrefix));
    }
  }
  return paths;
}

export function IsTrimmedNotEmpty(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isTrimmedNotEmpty',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && value.trim().length > 0;
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'Campo'} não pode ser vazio ou conter apenas espaços.`;
        },
      },
    });
  };
}

export function IsIanaTimezone(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isIanaTimezone',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isValidIanaTimezone(value);
        },
        defaultMessage(): string {
          return 'Fuso horário (timezone IANA) inválido.';
        },
      },
    });
  };
}

export function IsStrictUtcIsoDateTime(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isStrictUtcIsoDateTime',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isStrictUtcIsoDateTime(value);
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'Data'} deve estar em formato ISO-8601 UTC válido terminado em "Z".`;
        },
      },
    });
  };
}

export function IsUniqueStringArray(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isUniqueStringArray',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (!Array.isArray(value)) {
            return false;
          }
          const seen = new Set<string>();
          for (const item of value) {
            if (typeof item !== 'string' || item.trim().length === 0) {
              return false;
            }
            const normalized = item.trim();
            if (seen.has(normalized)) {
              return false;
            }
            seen.add(normalized);
          }
          return true;
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'Lista'} não pode conter itens vazios ou duplicados.`;
        },
      },
    });
  };
}

export function IsCanonicalTiebreakers(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isCanonicalTiebreakers',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (!Array.isArray(value)) {
            return false;
          }
          if (
            !value.every((item): item is string => typeof item === 'string')
          ) {
            return false;
          }
          return validateTiebreakers(value).valid;
        },
        defaultMessage(): string {
          return 'Critérios de desempate devem conter ao menos 1 critério esportivo válido sem duplicatas e terminar obrigatoriamente com "draw".';
        },
      },
    });
  };
}

export function IsContinuousOverallTiers(
  predicate?: (obj: Record<string, unknown>) => boolean,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isContinuousOverallTiers',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          if (predicate && !predicate(args.object as Record<string, unknown>)) {
            return true;
          }
          if (!Array.isArray(value)) {
            return false;
          }
          const tiers: Array<{ minOverall: number; maxOverall: number }> = [];
          for (const entry of value) {
            if (
              typeof entry !== 'object' ||
              entry === null ||
              Array.isArray(entry)
            ) {
              return false;
            }
            const record = entry as Record<string, unknown>;
            if (
              typeof record['minOverall'] !== 'number' ||
              typeof record['maxOverall'] !== 'number'
            ) {
              return false;
            }
            tiers.push({
              minOverall: record['minOverall'],
              maxOverall: record['maxOverall'],
            });
          }
          return validateContinuousOverallTiers(tiers).valid;
        },
        defaultMessage(): string {
          return 'As faixas de Overall devem cobrir continuamente de 1 a 99 sem buracos nem sobreposição.';
        },
      },
    });
  };
}

export function IsMonetaryIntRecord(
  bounds: { min: number; max: number },
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isMonetaryIntRecord',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (
            typeof value !== 'object' ||
            value === null ||
            Array.isArray(value)
          ) {
            return false;
          }
          for (const key of Object.keys(value)) {
            if (!isSafeRecordKey(key)) {
              return false;
            }
            const entryValue = (value as Record<string, unknown>)[key];
            if (
              typeof entryValue !== 'number' ||
              !Number.isFinite(entryValue) ||
              !Number.isSafeInteger(entryValue) ||
              entryValue < bounds.min ||
              entryValue > bounds.max
            ) {
              return false;
            }
          }
          return true;
        },
        defaultMessage(): string {
          return `Todos os valores devem usar chaves seguras e ser inteiros entre ${bounds.min} e ${bounds.max}.`;
        },
      },
    });
  };
}

export function IsValidatedRecordOf<T extends object>(
  dtoClass: ClassConstructor<T>,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidatedRecordOf',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (
            typeof value !== 'object' ||
            value === null ||
            Array.isArray(value)
          ) {
            return false;
          }
          for (const key of Object.keys(value)) {
            if (!isSafeRecordKey(key)) {
              return false;
            }
            const entryValue = (value as Record<string, unknown>)[key];
            if (
              typeof entryValue !== 'object' ||
              entryValue === null ||
              Array.isArray(entryValue)
            ) {
              return false;
            }
            const instance = plainToInstance(dtoClass, entryValue);
            const errors = validateSync(instance, {
              whitelist: true,
              forbidNonWhitelisted: true,
            });
            if (errors.length > 0) {
              return false;
            }
          }
          return true;
        },
        defaultMessage(args?: ValidationArguments): string {
          const value: unknown = args?.value;
          const prop = args?.property ?? 'record';
          if (
            typeof value === 'object' &&
            value !== null &&
            !Array.isArray(value)
          ) {
            const record = value as Record<string, unknown>;
            for (const key of Object.keys(record)) {
              if (!isSafeRecordKey(key)) {
                return `${prop}["${key}"]: chave de objeto inválida ou proibida.`;
              }
              const entryValue = record[key];
              if (
                typeof entryValue !== 'object' ||
                entryValue === null ||
                Array.isArray(entryValue)
              ) {
                return `${prop}["${key}"]: entrada deve ser um objeto válido.`;
              }
              const instance = plainToInstance(dtoClass, entryValue);
              const errors = validateSync(instance, {
                whitelist: true,
                forbidNonWhitelisted: true,
              });
              if (errors.length > 0) {
                const nested = collectNestedErrorPaths(
                  errors,
                  `${prop}["${key}"]`,
                );
                if (nested.length > 0) {
                  return nested.join('; ');
                }
              }
            }
          }
          return `Mapa "${prop}" contém entradas inválidas ou propriedades não permitidas.`;
        },
      },
    });
  };
}

export function IsValidatedRecordOfArray<T extends object>(
  dtoClass: ClassConstructor<T>,
  extraListValidator?: (items: readonly T[], key: string) => string | null,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidatedRecordOfArray',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (
            typeof value !== 'object' ||
            value === null ||
            Array.isArray(value)
          ) {
            return false;
          }
          for (const key of Object.keys(value)) {
            if (!isSafeRecordKey(key)) {
              return false;
            }
            const list = (value as Record<string, unknown>)[key];
            if (!Array.isArray(list)) {
              return false;
            }
            const instances: T[] = [];
            for (const item of list) {
              if (
                typeof item !== 'object' ||
                item === null ||
                Array.isArray(item)
              ) {
                return false;
              }
              const instance = plainToInstance(dtoClass, item);
              const errors = validateSync(instance, {
                whitelist: true,
                forbidNonWhitelisted: true,
              });
              if (errors.length > 0) {
                return false;
              }
              instances.push(instance);
            }
            if (extraListValidator && extraListValidator(instances, key)) {
              return false;
            }
          }
          return true;
        },
        defaultMessage(args?: ValidationArguments): string {
          const value: unknown = args?.value;
          const prop = args?.property ?? 'record';
          if (
            typeof value === 'object' &&
            value !== null &&
            !Array.isArray(value)
          ) {
            const record = value as Record<string, unknown>;
            for (const key of Object.keys(record)) {
              if (!isSafeRecordKey(key)) {
                return `${prop}["${key}"]: chave de objeto inválida ou proibida.`;
              }
              const list = record[key];
              if (!Array.isArray(list)) {
                return `${prop}["${key}"]: valor deve ser uma lista.`;
              }
              const instances: T[] = [];
              for (let idx = 0; idx < list.length; idx++) {
                const item: unknown = list[idx];
                if (
                  typeof item !== 'object' ||
                  item === null ||
                  Array.isArray(item)
                ) {
                  return `${prop}["${key}"][${idx}]: item deve ser um objeto válido.`;
                }
                const instance = plainToInstance(dtoClass, item);
                const errors = validateSync(instance, {
                  whitelist: true,
                  forbidNonWhitelisted: true,
                });
                if (errors.length > 0) {
                  const nested = collectNestedErrorPaths(
                    errors,
                    `${prop}["${key}"][${idx}]`,
                  );
                  if (nested.length > 0) {
                    return nested.join('; ');
                  }
                }
                instances.push(instance);
              }
              if (extraListValidator) {
                const extraErr = extraListValidator(instances, key);
                if (extraErr) {
                  return `${prop}["${key}"]: ${extraErr}`;
                }
              }
            }
          }
          return `Mapa de listas "${prop}" contém itens inválidos ou propriedades não permitidas.`;
        },
      },
    });
  };
}

export function MinWhen<T extends object>(
  minValue: number,
  predicate: (obj: T) => boolean,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'minWhen',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          if (!predicate(args.object as T)) {
            return true;
          }
          return (
            typeof value === 'number' &&
            Number.isFinite(value) &&
            value >= minValue
          );
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'Valor'} deve ser maior ou igual a ${minValue} quando o recurso está habilitado.`;
        },
      },
    });
  };
}

export function SatisfiesConstraint<T extends object>(
  name: string,
  check: (value: unknown, obj: T) => boolean,
  defaultMessage: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name,
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          return check(value, args.object as T);
        },
        defaultMessage(): string {
          return defaultMessage;
        },
      },
    });
  };
}
