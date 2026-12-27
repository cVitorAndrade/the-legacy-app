import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  createGlobalValidationPipe,
  flattenValidationErrors,
} from './create-global-validation-pipe';

class NestedItemDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  label!: string;

  @IsInt()
  @Min(1)
  count!: number;

  @IsBoolean()
  enabled!: boolean;
}

class SampleEnvelopeDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NestedItemDto)
  items!: NestedItemDto[];
}

describe('createGlobalValidationPipe', () => {
  const pipe = createGlobalValidationPipe();

  it('transforma e aceita payload válido incluindo arrays de objetos aninhados', async () => {
    const transformed = (await pipe.transform(
      {
        title: 'Campeonato',
        items: [{ label: 'Elite', count: 2, enabled: false }],
      },
      { type: 'body', metatype: SampleEnvelopeDto },
    )) as SampleEnvelopeDto;

    expect(transformed).toBeInstanceOf(SampleEnvelopeDto);
    expect(transformed.items[0]).toBeInstanceOf(NestedItemDto);
    expect(transformed.items[0].label).toBe('Elite');
    expect(transformed.items[0].count).toBe(2);
    expect(transformed.items[0].enabled).toBe(false);
  });

  it('rejeita coerções implícitas perigosas ("false" em boolean, ""/boolean/string em int, número/objeto em string)', async () => {
    const invalidPayloads = [
      {
        title: 'Campeonato',
        items: [{ label: 'Elite', count: 2, enabled: 'false' }],
      },
      {
        title: 'Campeonato',
        items: [{ label: 'Elite', count: '', enabled: true }],
      },
      {
        title: 'Campeonato',
        items: [{ label: 'Elite', count: true, enabled: true }],
      },
      {
        title: 'Campeonato',
        items: [{ label: 'Elite', count: '10', enabled: true }],
      },
      {
        title: 12345678,
        items: [{ label: 'Elite', count: 2, enabled: true }],
      },
      {
        title: { nested: true },
        items: [{ label: 'Elite', count: 2, enabled: true }],
      },
    ];

    for (const badPayload of invalidPayloads) {
      await expect(
        pipe.transform(badPayload, {
          type: 'body',
          metatype: SampleEnvelopeDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('formata envelope canônico com code VALIDATION_ERROR, error Bad Request e details estruturados { field, code, message } preservando caminhos aninhados', async () => {
    let caught: unknown;
    try {
      await pipe.transform(
        {
          title: 'Campeonato',
          items: [{ label: '', count: 0, enabled: true }],
        },
        { type: 'body', metatype: SampleEnvelopeDto },
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BadRequestException);
    const response = (caught as BadRequestException).getResponse() as {
      statusCode: number;
      code: string;
      error: string;
      message: string;
      details: Array<{ field: string; code: string; message: string }>;
    };
    expect(response.statusCode).toBe(400);
    expect(response.code).toBe('VALIDATION_ERROR');
    expect(response.error).toBe('Bad Request');
    expect(response.message).toContain('Dados inválidos');

    const labelIssues = response.details.filter(
      (issue) => issue.field === 'items[0].label',
    );
    expect(labelIssues.length).toBeGreaterThanOrEqual(2);
    expect(labelIssues.map((i) => i.code)).toEqual(
      expect.arrayContaining(['IS_NOT_EMPTY', 'MIN_LENGTH']),
    );
    expect(response.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'items[0].count',
          code: 'MIN',
        }),
      ]),
    );
  });

  it('rejeita propriedades não declaradas (forbidNonWhitelisted) indicando o campo estruturado em details', async () => {
    let caught: unknown;
    try {
      await pipe.transform(
        {
          title: 'Campeonato',
          items: [{ label: 'Elite', count: 2, enabled: true, rogueField: 1 }],
        },
        { type: 'body', metatype: SampleEnvelopeDto },
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BadRequestException);
    const response = (caught as BadRequestException).getResponse() as {
      details: Array<{ field: string; code: string; message: string }>;
    };
    expect(response.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'items[0].rogueField',
          code: 'WHITELIST_VALIDATION',
        }),
      ]),
    );
  });

  it('trata erros vazios e erros sem property em flattenValidationErrors', () => {
    expect(flattenValidationErrors([])).toEqual([]);
    expect(
      flattenValidationErrors([
        {
          property: '',
          constraints: { customRule: 'Erro raiz' },
        },
      ]),
    ).toEqual([{ field: '', code: 'CUSTOM_RULE', message: 'Erro raiz' }]);
  });
});
