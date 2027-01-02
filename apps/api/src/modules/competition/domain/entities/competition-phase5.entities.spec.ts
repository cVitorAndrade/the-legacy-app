import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionParticipant } from './competition-participant.entity';
import { CompetitionRound, Trophy } from './competition-round.entity';
import { CompetitionStage } from './competition-stage.entity';
import { Competition } from './competition.entity';
import { KnockoutRound, KnockoutTie } from './knockout.entities';
import { StageGroup, StageStanding } from './stage-standing.entity';

describe('Competition Phase 5 Domain Entities (CMP-FMT-01, CMP-STG-01, CMP-QLF-01, GAM-TRF-01)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  describe('Competition & CompetitionStage lifecycle transitions', () => {
    it('CMP-CAL-02 / CMP-QLF-02: permite transições pending -> active -> finished e pending -> skipped, bloqueando iniciar competição skipped ou já ativa', () => {
      const comp = new Competition(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SRA',
          color: '#22c55e',
          divisionLevel: 1,
          clubsCount: 10,
          format: 'points',
          scheduleConfig: {},
          createdAt: now,
          updatedAt: now,
        },
        'comp-1',
      );
      const stage = new CompetitionStage(
        {
          federationId: 'fed-1',
          competitionId: 'comp-1',
          order: 1,
          name: 'Pontos Corridos',
          type: 'LEAGUE',
          config: {},
          createdAt: now,
          updatedAt: now,
        },
        'stage-1',
      );

      comp.start(now);
      stage.start(now);
      expect(comp.status).toBe('active');
      expect(stage.status).toBe('active');

      expect(() => comp.start(now)).toThrow(DomainError);
      expect(() => stage.start(now)).toThrow(DomainError);

      comp.finish(now);
      stage.finish(now);
      expect(comp.status).toBe('finished');
      expect(stage.status).toBe('finished');

      const skippedCup = new Competition(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-2',
          kind: 'cup',
          category: 'supercup',
          name: 'Supercopa',
          acronym: 'SUP',
          color: '#00e3fd',
          clubsCount: 2,
          format: 'knockout',
          scheduleConfig: {},
          createdAt: now,
          updatedAt: now,
        },
        'cup-1',
      );
      skippedCup.markSkipped(now);
      expect(skippedCup.status).toBe('skipped');
      let caught: unknown;
      try {
        skippedCup.start(now);
      } catch (error: unknown) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DomainError);
      expect((caught as DomainError).code).toBe('COMPETITION_SKIPPED');
    });
  });

  describe('CompetitionParticipant', () => {
    it('CMP-QLF-01: cria participante válido e rejeita originType, entryStage, ordens <= 0 ou drawSeed vazio', () => {
      const p = new CompetitionParticipant(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: 'club-1',
          originType: 'contingency_random',
          entryStage: 'knockout_bye',
          manualOrder: 1,
          seedRank: 1,
          drawSeed: 'seed-hash-123',
          createdAt: now,
        },
        'part-1',
      );
      expect(p.id).toBe('part-1');
      expect(p.originType).toBe('contingency_random');
      expect(p.entryStage).toBe('knockout_bye');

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
            originType: 'contingency_random',
            drawSeed: '   ',
          }),
      ).toThrow(DomainError);
    });
  });

  describe('StageGroup & StageStanding', () => {
    it('CMP-STG-01 / FIN-CAP-01: garante consistência matemática de splits e rejeita divergência', () => {
      const group = new StageGroup({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        name: 'Grupo A',
        shortName: 'A',
        order: 1,
      });
      expect(group.name).toBe('Grupo A');

      const standing = new StageStanding({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        clubId: 'club-1',
        position: 1,
        homeWon: 2,
        homeGoalsFor: 5,
        homeGoalsAgainst: 1,
        homePoints: 6,
        awayDrawn: 1,
        awayGoalsFor: 1,
        awayGoalsAgainst: 1,
        awayPoints: 1,
        pointsDeduction: 2,
      });
      expect(standing.played).toBe(3);
      expect(standing.goalDifference).toBe(4);
      expect(standing.points).toBe(5);

      expect(
        () =>
          new StageStanding({
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'comp-1',
            stageId: 'stage-1',
            clubId: 'club-1',
            position: 1,
            played: 2,
            won: 1,
            drawn: 0,
            lost: 0,
          }),
      ).toThrow(DomainError);
    });
  });

  describe('KnockoutRound & KnockoutTie', () => {
    it('CMP-FMT-01 / MAT-WO-01: valida isThirdPlace sincronizado, lifecycle de BYE, decidedBy walkover/admin_decision e pênaltis sem empate', () => {
      expect(
        () =>
          new KnockoutRound({
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'cup-1',
            stageId: 'stage-1',
            name: 'Disputa 3º',
            shortName: '3º',
            roundOrder: 3,
            roundType: 'third_place',
            legsFormat: 'single_leg',
            isThirdPlace: false,
          }),
      ).toThrow(DomainError);

      const byeTie = new KnockoutTie({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        roundId: 'kr-1',
        tieCode: 'PREL-1',
        slotOrder: 1,
        status: 'finished',
        isBye: true,
        homeClubId: 'club-1',
        awayClubId: null,
        homeSeedLabel: 'Seed #1',
        awaySeedLabel: 'BYE',
        winnerClubId: 'club-1',
        decidedBy: 'bye',
      });
      expect(byeTie.isBye).toBe(true);
      expect(byeTie.winnerClubId).toBe('club-1');

      const adminTie = new KnockoutTie({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        roundId: 'kr-1',
        tieCode: 'FIN-1',
        slotOrder: 1,
        status: 'finished',
        homeClubId: 'club-1',
        awayClubId: 'club-2',
        homeSeedLabel: 'A',
        awaySeedLabel: 'B',
        winnerClubId: 'club-1',
        loserClubId: 'club-2',
        decidedBy: 'admin_decision',
      });
      expect(adminTie.decidedBy).toBe('admin_decision');

      // Rejeita empate nos pênaltis e auto-referência
      expect(
        () =>
          new KnockoutTie({
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'cup-1',
            stageId: 'stage-1',
            roundId: 'kr-1',
            tieCode: 'FIN-2',
            slotOrder: 1,
            status: 'finished',
            homeClubId: 'club-1',
            awayClubId: 'club-2',
            homeSeedLabel: 'A',
            awaySeedLabel: 'B',
            winnerClubId: 'club-1',
            loserClubId: 'club-2',
            decidedBy: 'penalties',
            penaltiesHome: 4,
            penaltiesAway: 4,
          }),
      ).toThrow(DomainError);

      expect(
        () =>
          new KnockoutTie(
            {
              federationId: 'fed-1',
              seasonId: 'season-1',
              competitionId: 'cup-1',
              stageId: 'stage-1',
              roundId: 'kr-1',
              tieCode: 'QF-1',
              slotOrder: 1,
              homeSeedLabel: 'A',
              awaySeedLabel: 'B',
              nextTieId: 'tie-self',
              nextTieSlot: 'home',
            },
            'tie-self',
          ),
      ).toThrow(DomainError);
    });
  });

  describe('CompetitionRound & Trophy', () => {
    it('MAT-PRZ-01 / GAM-TRF-01: valida timeline UTC de CompetitionRound e destinatário obrigatório em Trophy', () => {
      const openRound = new CompetitionRound({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        roundNumber: 1,
        label: 'Rodada 1',
        status: 'open',
        opensAt: new Date('2026-06-01T00:00:00.000Z'),
        closesAt: new Date('2026-06-08T00:00:00.000Z'),
        graceEndsAt: new Date('2026-06-08T06:00:00.000Z'),
      });
      expect(openRound.roundNumber).toBe(1);

      expect(
        () =>
          new CompetitionRound({
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'comp-1',
            stageId: 'stage-1',
            roundNumber: 1,
            label: 'Rodada 1',
            status: 'open',
            opensAt: null,
          }),
      ).toThrow(DomainError);

      const trophy = new Trophy({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        clubId: 'club-1',
        category: 'champion',
        title: 'Campeão Série A',
      });
      expect(trophy.category).toBe('champion');

      expect(
        () =>
          new Trophy({
            federationId: 'fed-1',
            seasonId: 'season-1',
            category: 'champion',
            title: 'Sem destinatário',
          }),
      ).toThrow(DomainError);
    });
  });
});
