import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListPublicFederationsQueryDto } from './list-public-federations-query.dto';

describe('ListPublicFederationsQueryDto (A02-02, A02-10, A02-18)', () => {
  async function validateQuery(raw: Record<string, unknown>) {
    const dto = plainToInstance(ListPublicFederationsQueryDto, raw);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    return { dto, errors };
  }

  it('A02-10: aceita query vazia e aplica defaults/transforms corretos em todos os campos válidos', async () => {
    const empty = await validateQuery({});
    expect(empty.errors).toHaveLength(0);

    const valid = await validateQuery({
      search: '  Federação Brasil  ',
      status: 'full',
      patch: '  PES 6 Vanilla  ',
      format: '  Master Liga  ',
      onlyWithSlots: 'true',
      onlyVerified: 'false',
      sortBy: 'most_slots',
      page: '2',
      limit: '24',
    });

    expect(valid.errors).toHaveLength(0);
    expect(valid.dto.search).toBe('Federação Brasil');
    expect(valid.dto.status).toBe('full');
    expect(valid.dto.patch).toBe('PES 6 Vanilla');
    expect(valid.dto.format).toBe('Master Liga');
    expect(valid.dto.onlyWithSlots).toBe(true);
    expect(valid.dto.onlyVerified).toBe(false);
    expect(valid.dto.sortBy).toBe('most_slots');
    expect(valid.dto.page).toBe(2);
    expect(valid.dto.limit).toBe(24);
  });

  it('A02-02: aceita todos os status canônicos do catálogo (all|open|request|full|closed) e rejeita status legado pending', async () => {
    for (const status of ['all', 'open', 'request', 'full', 'closed']) {
      const result = await validateQuery({ status });
      expect(result.errors).toHaveLength(0);
    }

    const legacyPending = await validateQuery({ status: 'pending' });
    expect(legacyPending.errors.map((e) => e.property)).toContain('status');
  });

  it('A02-10: rejeita paginação fora dos limites (limit > 24, page < 1, não-inteiro), sortBy fora da allowlist e booleano inválido', async () => {
    const overLimit = await validateQuery({ limit: '25' });
    expect(overLimit.errors.map((e) => e.property)).toContain('limit');

    const zeroLimit = await validateQuery({ limit: '0' });
    expect(zeroLimit.errors.map((e) => e.property)).toContain('limit');

    const zeroPage = await validateQuery({ page: '0' });
    expect(zeroPage.errors.map((e) => e.property)).toContain('page');

    const floatPage = await validateQuery({ page: '1.5' });
    expect(floatPage.errors.map((e) => e.property)).toContain('page');

    const badSort = await validateQuery({ sortBy: 'sql_injection' });
    expect(badSort.errors.map((e) => e.property)).toContain('sortBy');

    const badBool = await validateQuery({ onlyWithSlots: 'maybe' });
    expect(badBool.errors.map((e) => e.property)).toContain('onlyWithSlots');

    const overSearch = await validateQuery({ search: 'x'.repeat(81) });
    expect(overSearch.errors.map((e) => e.property)).toContain('search');

    const overPage = await validateQuery({ page: '1001' });
    expect(overPage.errors.map((e) => e.property)).toContain('page');

    const repeatedParam = await validateQuery({ status: ['open', 'closed'] });
    expect(repeatedParam.errors.map((e) => e.property)).toContain('status');

    const unknownParam = await validateQuery({ extra: 'hack' });
    expect(unknownParam.errors.map((e) => e.property)).toContain('extra');
  });

  it('A02-10: trata strings vazias como undefined sem erro de validação', async () => {
    const blank = await validateQuery({
      search: '   ',
      status: '',
      patch: ' ',
      format: '',
      onlyWithSlots: '',
      onlyVerified: ' ',
      sortBy: '',
      page: '',
      limit: ' ',
    });
    expect(blank.errors).toHaveLength(0);
    expect(blank.dto.search).toBeUndefined();
    expect(blank.dto.status).toBeUndefined();
    expect(blank.dto.onlyWithSlots).toBeUndefined();
    expect(blank.dto.page).toBeUndefined();
    expect(blank.dto.limit).toBeUndefined();
  });
});
