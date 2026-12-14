import { Random } from 'src/shared/domain/protocols/random.protocol';
import { generateInviteCode, normalizeInviteCode } from './invite-code.service';

describe('invite-code.service', () => {
  it('normalizeInviteCode extrai código de URL completa, path ou string com espaços', () => {
    expect(normalizeInviteCode('  lgcy-ab12-cd34  ')).toBe('LGCY-AB12-CD34');
    expect(
      normalizeInviteCode(
        'https://thelegacy.gg/app/federations/join/lgcy-xy99-zk22?utm=1',
      ),
    ).toBe('LGCY-XY99-ZK22');
    expect(normalizeInviteCode('/join/LGCY-1234-5678#hash')).toBe(
      'LGCY-1234-5678',
    );
    expect(normalizeInviteCode('   ')).toBe('');
  });

  it('generateInviteCode gera código no formato LGCY-XXXX-XXXX usando Random injetado', () => {
    let idx = 0;
    const fakeRandom: Random = {
      next: () => 0,
      nextInt: (min, max) => {
        const val = min + (idx % (max - min + 1));
        idx += 1;
        return val;
      },
      uuid: () => 'uuid-1',
      createSeeded: jest.fn(),
    };

    const code = generateInviteCode(fakeRandom);
    expect(code).toMatch(/^LGCY-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
});
