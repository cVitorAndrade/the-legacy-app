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

  it('formata mensagem com caminho completo, code VALIDATION_ERROR e lista details (incluindo múltiplas constraints)', async () => {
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
      details: Array<{ path: string; message: string }>;
    };
    expect(response.statusCode).toBe(400);
    expect(response.code).toBe('VALIDATION_ERROR');
    expect(response.error).toBe('ValidationError');
    expect(response.message).toContain('items[0].label:');
    const labelIssues = response.details.filter(
      (issue) => issue.path === 'items[0].label',
    );
    expect(labelIssues.length).toBeGreaterThanOrEqual(2);
    expect(response.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'items[0].count' }),
      ]),
    );
  });

  it('rejeita propriedades não declaradas (forbidNonWhitelisted) indicando o campo', async () => {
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
      message: string;
    };
    expect(response.message).toContain('items[0].rogueField');
  });

  it('trata erros vazios e erros sem property em flattenValidationErrors', () => {
    expect(flattenValidationErrors([])).toEqual([]);
    expect(
      flattenValidationErrors([
        {
          property: '',
          constraints: { custom: 'Erro raiz' },
        },
      ]),
    ).toEqual([{ path: '', message: 'Erro raiz' }]);
  });
});
