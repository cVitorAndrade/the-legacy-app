import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Season } from './season.entity';

describe('Season Entity', () => {
  const baseProps = {
    federationId: 'fed-1',
    number: 1,
    name: 'Temporada 01 — 2026',
    launchMode: 'open_registrations' as const,
    setupConfig: {},
    financesConfig: {},
    operationsConfig: {},
    draftConfig: {},
  };

  it('FED-CAD-01: deriva status draft para open_registrations, active para active_season e rejeita launchMode inválido (ex.: draft_only)', () => {
    const s1 = new Season(baseProps, 'season-1');
    expect(s1.id).toBe('season-1');
    expect(s1.status).toBe('draft');
    expect(s1.rulesVersion).toBe(1);

    const s2 = new Season({ ...baseProps, launchMode: 'active_season' });
    expect(s2.status).toBe('active');

    expect(
      () =>
        new Season({
          ...baseProps,
          launchMode: 'draft_only' as unknown as 'open_registrations',
        }),
    ).toThrow(DomainError);
  });

  it('rejeita federationId vazio, nome curto/longo, number <= 0 ou rulesVersion <= 0', () => {
    expect(() => new Season({ ...baseProps, federationId: '  ' })).toThrow(
      DomainError,
    );
    expect(() => new Season({ ...baseProps, name: 'A' })).toThrow(DomainError);
    expect(() => new Season({ ...baseProps, name: 'A'.repeat(51) })).toThrow(
      DomainError,
    );
    expect(() => new Season({ ...baseProps, number: 0 })).toThrow(DomainError);
    expect(() => new Season({ ...baseProps, rulesVersion: 0 })).toThrow(
      DomainError,
    );
  });
});
