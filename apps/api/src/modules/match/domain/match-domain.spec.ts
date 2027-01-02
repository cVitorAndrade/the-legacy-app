import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  MatchConflict,
  MatchConflictAttachment,
  MatchConflictEvidenceRequest,
} from './entities/match-conflict.entity';
import { MatchEvent } from './entities/match-event.entity';
import { MatchPlayerAppearance } from './entities/match-player-appearance.entity';
import { MatchReport } from './entities/match-report.entity';
import { MatchRound } from './entities/match-round.entity';
import { Match } from './entities/match.entity';
import { PlayerSuspension } from './entities/player-suspension.entity';

describe('Match Domain Entities (M10 constraints mirror)', () => {
  const now = new Date('2026-07-01T12:00:00.000Z');

  it('CMP-STG-02 / MAT-WO-01: Match valida clubes distintos, bloqueia wo_double e pênaltis fora de KNOCKOUT e exige confirmedAt em confirmed', () => {
    const valid = new Match({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      createdAt: now,
    });
    expect(valid.status).toBe('scheduled');
    expect(valid.version).toBe(1);

    // Mesmo clube
    expect(
      () =>
        new Match({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          homeClubId: 'club-a',
          awayClubId: 'club-a',
        }),
    ).toThrow(DomainError);

    // wo_double em KNOCKOUT
    expect(
      () =>
        new Match({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-ko',
          knockoutTieId: 'tie-1',
          legNumber: 1,
          homeClubId: 'club-a',
          awayClubId: 'club-b',
          outcomeKind: 'wo_double',
        }),
    ).toThrow(DomainError);

    // Pênaltis fora de KNOCKOUT
    expect(
      () =>
        new Match({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          homeClubId: 'club-a',
          awayClubId: 'club-b',
          homeScore: 1,
          awayScore: 1,
          penaltiesHome: 4,
          penaltiesAway: 3,
          outcomeKind: 'penalties',
        }),
    ).toThrow(DomainError);

    // Confirmed sem confirmedAt
    expect(
      () =>
        new Match({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          homeClubId: 'club-a',
          awayClubId: 'club-b',
          homeScore: 2,
          awayScore: 1,
          status: 'confirmed',
        }),
    ).toThrow(DomainError);
  });

  it('MAT-EVT-01 / T04-09: MatchEvent permite playerId null apenas em own_goal e libera assistência em normal/free_kick bloqueando penalty e auto-assistência', () => {
    const ogNull = new MatchEvent({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      clubId: 'club-a',
      playerId: null,
      type: 'own_goal',
      minute: 44,
      createdAt: now,
    });
    expect(ogNull.playerId).toBeNull();

    const freeKickAssist = new MatchEvent({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      clubId: 'club-a',
      playerId: 'p-1',
      relatedPlayerId: 'p-2',
      type: 'goal',
      goalStyle: 'free_kick',
      minute: 60,
      createdAt: now,
    });
    expect(freeKickAssist.relatedPlayerId).toBe('p-2');

    // Penalty com assistência → erro
    expect(
      () =>
        new MatchEvent({
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'm-1',
          clubId: 'club-a',
          playerId: 'p-1',
          relatedPlayerId: 'p-2',
          type: 'goal',
          goalStyle: 'penalty',
        }),
    ).toThrow(DomainError);

    // Auto-assistência → erro
    expect(
      () =>
        new MatchEvent({
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'm-1',
          clubId: 'club-a',
          playerId: 'p-1',
          relatedPlayerId: 'p-1',
          type: 'goal',
          goalStyle: 'normal',
        }),
    ).toThrow(DomainError);

    // Gol sem playerId → erro
    expect(
      () =>
        new MatchEvent({
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'm-1',
          clubId: 'club-a',
          playerId: null,
          type: 'goal',
        }),
    ).toThrow(DomainError);
  });

  it('MAT-RPT-01 / MAT-DIS-01: valida MatchPlayerAppearance (faixa 1.0..10.0), MatchReport, MatchConflict, EvidenceRequest, Attachment, PlayerSuspension e MatchRound', () => {
    const app = new MatchPlayerAppearance({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      clubId: 'club-a',
      playerId: 'p-1',
      isStarter: true,
      participated: true,
      playedPosition: 'CF',
      rating: 7.35,
      source: 'manual',
      createdAt: now,
    });
    expect(app.rating).toBe(7.35);

    expect(
      () =>
        new MatchPlayerAppearance({
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'm-1',
          clubId: 'club-a',
          playerId: 'p-1',
          isStarter: false,
          participated: true,
          rating: 10.5,
          source: 'manual',
        }),
    ).toThrow(DomainError);

    const report = new MatchReport({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      submittedByUserId: 'u-1',
      submittedByClubId: 'club-a',
      reportRole: 'primary',
      homeScore: 2,
      awayScore: 1,
      method: 'manual',
      idempotencyKey: 'idem-key-1234',
      createdAt: now,
    });
    expect(report.idempotencyKey).toBe('idem-key-1234');

    const conflict = new MatchConflict({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      scope: 'layer1',
      openedByUserId: 'u-2',
      createdAt: now,
    });
    expect(() =>
      conflict.resolve({
        resolvedByUserId: 'u-admin',
        isSelfArbitration: false,
        verdict: 'homologate_without_complement',
        justification: 'Teste inválido em layer1',
        officialEvents: [],
        now,
      }),
    ).toThrow(DomainError);

    const resolved = conflict.resolve({
      resolvedByUserId: 'u-admin',
      isSelfArbitration: true,
      verdict: 'accept_home',
      justification: 'Print da tela principal confirma o placar.',
      officialEvents: [],
      now,
    });
    expect(resolved.status).toBe('resolved');
    expect(resolved.isSelfArbitration).toBe(true);

    const evReq = new MatchConflictEvidenceRequest({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      conflictId: conflict.id,
      requestedByUserId: 'u-admin',
      targetSide: 'both',
      message: 'Enviem print da tela Detalhes da Partida.',
      createdAt: now,
    });
    expect(evReq.targetClubId).toBeNull();

    const att = new MatchConflictAttachment({
      federationId: 'fed-1',
      seasonId: 'season-1',
      matchId: 'm-1',
      conflictId: conflict.id,
      uploadedByUserId: 'u-1',
      storageKey: 'proofs/fed-1/m-1/p1.webp',
      mimeType: 'image/webp',
      sizeBytes: 2048,
      sha256: 'a'.repeat(64),
      createdAt: now,
    });
    expect(att.sizeBytes).toBe(2048);

    // second_yellow exige exatamente 1 jogo
    expect(
      () =>
        new PlayerSuspension({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          playerId: 'p-1',
          clubId: 'club-a',
          sourceMatchId: 'm-1',
          reason: 'second_yellow',
          cardScopeApplied: 'per_competition',
          matchesRequired: 2,
          createdAt: now,
        }),
    ).toThrow(DomainError);

    const susp = new PlayerSuspension({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      playerId: 'p-1',
      clubId: 'club-a',
      sourceMatchId: 'm-1',
      reason: 'second_yellow',
      cardScopeApplied: 'per_competition',
      matchesRequired: 1,
      createdAt: now,
    });
    const served = susp.serveOneMatch(now);
    expect(served.status).toBe('served');
    expect(served.remainingMatches).toBe(0);

    const round = new MatchRound({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      roundNumber: 1,
      label: 'Rodada 1',
      status: 'open',
      opensAt: now,
      closesAt: new Date(now.getTime() + 86_400_000),
      graceEndsAt: new Date(now.getTime() + 86_400_000 + 6 * 3_600_000),
      createdAt: now,
    });
    expect(round.isOpenForPlay).toBe(true);
  });
});
