import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  ClubManagerTenure,
  ClubManagerTenureBindingOrigin,
  ClubManagerTenureEndReason,
} from './club-manager-tenure.entity';

describe('ClubManagerTenure Entity', () => {
  const startedAt = new Date('2026-12-01T10:00:00.000Z');
  const endedAt = new Date('2026-12-13T18:00:00.000Z');

  it('FED-MEM-11: cria mandato ativo válido e encerra preservando histórico imutável', () => {
    const active = new ClubManagerTenure(
      {
        federationId: '  fed-1  ',
        clubId: '  club-1  ',
        memberId: '  mem-1  ',
        startedSeasonId: '  season-1  ',
        bindingOrigin: 'self_pick',
        startedAt,
      },
      'tenure-1',
    );

    expect(active.id).toBe('tenure-1');
    expect(active.federationId).toBe('fed-1');
    expect(active.clubId).toBe('club-1');
    expect(active.memberId).toBe('mem-1');
    expect(active.startedSeasonId).toBe('season-1');
    expect(active.endedSeasonId).toBeNull();
    expect(active.endedAt).toBeNull();
    expect(active.endReason).toBeNull();
    expect(active.isActive).toBe(true);

    const closed = active.close({
      endedAt,
      endedSeasonId: 'season-2',
      endReason: 'club_change_approved',
    });

    expect(closed.id).toBe('tenure-1');
    expect(closed.isActive).toBe(false);
    expect(closed.endedAt).toEqual(endedAt);
    expect(closed.endedSeasonId).toBe('season-2');
    expect(closed.endReason).toBe('club_change_approved');
    // Instância anterior permanece intacta
    expect(active.isActive).toBe(true);

    // Não permite encerrar mandato já encerrado
    expect(() =>
      closed.close({
        endedAt: new Date('2026-12-14T00:00:00.000Z'),
        endReason: 'admin_unassigned',
      }),
    ).toThrow(DomainError);
  });

  it('FED-MEM-11: rejeita campos obrigatórios vazios, datas invertidas e metadados de encerramento em mandato aberto', () => {
    expect(
      () =>
        new ClubManagerTenure({
          federationId: '',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'self_pick',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubManagerTenure({
          federationId: 'fed-1',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'unknown' as ClubManagerTenureBindingOrigin,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubManagerTenure({
          federationId: 'fed-1',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'club_draw',
          startedAt,
          endedAt: null,
          endReason: 'admin_unassigned',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubManagerTenure({
          federationId: 'fed-1',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'club_draw',
          startedAt,
          endedAt: null,
          endedSeasonId: 'season-1',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubManagerTenure({
          federationId: 'fed-1',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'club_invite',
          startedAt: endedAt,
          endedAt: startedAt,
          endReason: 'member_removed',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubManagerTenure({
          federationId: 'fed-1',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'admin_assign',
          startedAt,
          endedAt,
          endReason: 'invalid' as ClubManagerTenureEndReason,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubManagerTenure({
          federationId: 'fed-1',
          clubId: 'club-1',
          memberId: 'mem-1',
          startedSeasonId: 'season-1',
          bindingOrigin: 'admin_assign',
          startedAt,
          endedAt,
          endReason: null,
        }),
    ).toThrow(DomainError);

    // Aceita todas as 4 origens canônicas compartilhadas (self_pick, admin_assign, club_draw, club_invite)
    for (const origin of [
      'self_pick',
      'admin_assign',
      'club_draw',
      'club_invite',
    ] as const) {
      const tenure = new ClubManagerTenure({
        federationId: 'fed-1',
        clubId: 'club-1',
        memberId: 'mem-1',
        startedSeasonId: 'season-1',
        bindingOrigin: origin,
        startedAt,
      });
      expect(tenure.bindingOrigin).toBe(origin);
    }
  });
});
