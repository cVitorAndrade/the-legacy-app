import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionParticipant } from './competition-participant.entity';

describe('CompetitionParticipant Entity (CMP-QLF-01, CMP-QLF-02)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  it('CMP-QLF-01: cria participante válido com origem, fase, seedRank, manualOrder e drawSeed auditável', () => {
    const p = new CompetitionParticipant(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        clubId: 'club-1',
        qualificationRuleId: 'rule-1',
        originType: 'contingency_random',
        originPosition: 1,
        manualOrder: 2,
        seedRank: 1,
        entryStage: 'knockout_bye',
        drawSeed: 'sha256-seed-abc',
        confirmedByUserId: 'user-owner',
        confirmedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      'part-1',
    );

    expect(p.id).toBe('part-1');
    expect(p.originType).toBe('contingency_random');
    expect(p.entryStage).toBe('knockout_bye');
    expect(p.seedRank).toBe(1);
    expect(p.manualOrder).toBe(2);
    expect(p.drawSeed).toBe('sha256-seed-abc');
  });

  it('CMP-QLF-01: rejeita campos obrigatórios vazios, originType/entryStage inválidos, ordens <= 0 ou drawSeed vazio', () => {
    expect(
      () =>
        new CompetitionParticipant({
          federationId: ' ',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'manual_invite',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'invalid_origin' as never,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'manual_invite',
          entryStage: 'invalid_stage' as never,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'manual_invite',
          manualOrder: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'manual_invite',
          seedRank: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'contingency_random',
          drawSeed: '   ',
        }),
    ).toThrow(DomainError);
  });
});
