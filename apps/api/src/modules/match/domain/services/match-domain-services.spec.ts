import { extractFullMatchPolicy } from '@repo/contracts';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { MatchEvent } from '../entities/match-event.entity';
import { MatchPlayerAppearance } from '../entities/match-player-appearance.entity';
import { MatchReport } from '../entities/match-report.entity';
import { MatchRound } from '../entities/match-round.entity';
import { Match } from '../entities/match.entity';
import { PlayerSuspension } from '../entities/player-suspension.entity';
import {
  applyLayer2ComplementToPrimaryReport,
  compareMatchReportsThreeLayers,
} from './match-comparison.service';
import {
  computeYellowCardAccumulationState,
  evaluateMatchDisciplineEffects,
} from './match-discipline.service';
import {
  canActorApplyDirectWalkover,
  canActorConfirmPendingReport,
  canActorContestPendingReport,
  canActorHomologateDirectlyOnSubmit,
  canActorRequestWalkover,
  canActorSubmitMatchReport,
  evaluateConflictArbitrationEligibility,
} from './match-permissions.policy';
import { validateMatchReportSubmission } from './match-report-validator.service';
import {
  evaluateMatchExpirationDecision,
  validateMatchScheduledAt,
} from './round-timeline.service';

describe('Match Domain Services (MAT-AUT-01, MAT-RPT-01, MAT-EVT-01, MAT-DIS-01, MAT-PRZ-01, MAT-WO-01)', () => {
  const now = new Date('2026-07-01T12:00:00.000Z');
  const fullPolicy = extractFullMatchPolicy(
    {
      registerMode: 'any',
      approvalMode: 'auto_timed',
      autoConfirmMatchingScore: true,
      resultDetailLevel: 'full_with_cards',
      playerRatingsMode: 'optional',
      technicalStatsEnabled: true,
      requireScoreScreenshot: true,
      conflictResolver: 'admin_or_commissioner',
      expireAction: 'auto_wo',
      yellowCardSuspensionEnabled: true,
      yellowCardsThreshold: 3,
      yellowCardResetMode: 'every_x_rounds',
      yellowCardResetRounds: 3,
      redCardSuspensionEnabled: true,
      redCardSuspensionMatches: 2,
      cardCountScope: 'per_competition',
    },
    { economyEnabled: true },
  );

  describe('match-permissions.policy (MAT-AUT-01)', () => {
    const baseTarget = {
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      status: 'scheduled' as const,
      isKnockout: false,
      roundIsOpen: true,
      isDeadlineExpired: false,
      primaryReportSubmittedByClubId: null,
      primaryReportSubmittedByUserId: null,
      hasComplementSubmitted: false,
    };

    it.each([
      {
        label:
          'commissioner sem clube em jogo de terceiros NÃO pode lançar placar',
        role: FederationMemberRole.COMMISSIONER,
        clubId: null,
        expectedSubmit: false,
        expectedDirect: false,
        expectedDirectWo: false,
      },
      {
        label:
          'admin em jogo de terceiros PODE lançar e homologar diretamente + aplicar W.O.',
        role: FederationMemberRole.ADMIN,
        clubId: 'club-z',
        expectedSubmit: true,
        expectedDirect: true,
        expectedDirectWo: true,
      },
      {
        label:
          'owner jogando pelo próprio clube NÃO tem bypass de homologação direta nem W.O. direto antes da expiração (D1b)',
        role: FederationMemberRole.OWNER,
        clubId: 'club-a',
        expectedSubmit: true,
        expectedDirect: false,
        expectedDirectWo: false,
      },
      {
        label:
          'member participante PODE lançar e solicitar W.O., mas nunca homologar direto',
        role: FederationMemberRole.MEMBER,
        clubId: 'club-a',
        expectedSubmit: true,
        expectedDirect: false,
        expectedDirectWo: false,
      },
    ])(
      'MAT-AUT-01: $label',
      ({ role, clubId, expectedSubmit, expectedDirect, expectedDirectWo }) => {
        const actor = { userId: 'u-1', role, clubId };
        expect(canActorSubmitMatchReport(fullPolicy, actor, baseTarget)).toBe(
          expectedSubmit,
        );
        expect(
          canActorHomologateDirectlyOnSubmit(fullPolicy, actor, baseTarget),
        ).toBe(expectedDirect);
        expect(canActorApplyDirectWalkover(actor, baseTarget)).toBe(
          expectedDirectWo,
        );
      },
    );

    it('MAT-AUT-01 (D1a / D2b): bloqueia conflito de interesse para commissioner/admin, restringe commissioner a vereditos esportivos e destrava owner único com isSelfArbitration', () => {
      // Commissioner em jogo de terceiros: pode accept_home, proibido wo_home
      const commSport = evaluateConflictArbitrationEligibility({
        policy: fullPolicy,
        actor: {
          userId: 'u-comm',
          role: FederationMemberRole.COMMISSIONER,
          clubId: 'club-z',
        },
        match: { homeClubId: 'club-a', awayClubId: 'club-b' },
        conflictScope: 'layer1',
        verdict: 'accept_home',
        neutralArbitratorsCount: 1,
      });
      expect(commSport.allowed).toBe(true);
      expect(commSport.isSelfArbitration).toBe(false);

      const commWo = evaluateConflictArbitrationEligibility({
        policy: fullPolicy,
        actor: {
          userId: 'u-comm',
          role: FederationMemberRole.COMMISSIONER,
          clubId: 'club-z',
        },
        match: { homeClubId: 'club-a', awayClubId: 'club-b' },
        conflictScope: 'layer1',
        verdict: 'wo_home',
        neutralArbitratorsCount: 1,
      });
      expect(commWo.allowed).toBe(false);
      expect(commWo.reasonCode).toBe('COMMISSIONER_WO_FORBIDDEN');

      // Admin jogando no confronto → bloqueado por conflito de interesse
      const adminOwn = evaluateConflictArbitrationEligibility({
        policy: fullPolicy,
        actor: {
          userId: 'u-admin',
          role: FederationMemberRole.ADMIN,
          clubId: 'club-a',
        },
        match: { homeClubId: 'club-a', awayClubId: 'club-b' },
        conflictScope: 'layer1',
        verdict: 'accept_home',
        neutralArbitratorsCount: 0,
      });
      expect(adminOwn.allowed).toBe(false);
      expect(adminOwn.reasonCode).toBe('CONFLICT_OF_INTEREST');

      // Owner jogando COM outro staff neutro → bloqueado
      const ownerWithStaff = evaluateConflictArbitrationEligibility({
        policy: fullPolicy,
        actor: {
          userId: 'u-owner',
          role: FederationMemberRole.OWNER,
          clubId: 'club-a',
        },
        match: { homeClubId: 'club-a', awayClubId: 'club-b' },
        conflictScope: 'layer1',
        verdict: 'accept_home',
        neutralArbitratorsCount: 1,
      });
      expect(ownerWithStaff.allowed).toBe(false);
      expect(ownerWithStaff.reasonCode).toBe('CONFLICT_OF_INTEREST');

      // Owner ÚNICO staff → destrava com isSelfArbitration = true
      const ownerSole = evaluateConflictArbitrationEligibility({
        policy: fullPolicy,
        actor: {
          userId: 'u-owner',
          role: FederationMemberRole.OWNER,
          clubId: 'club-a',
        },
        match: { homeClubId: 'club-a', awayClubId: 'club-b' },
        conflictScope: 'layer1',
        verdict: 'accept_home',
        neutralArbitratorsCount: 0,
      });
      expect(ownerSole.allowed).toBe(true);
      expect(ownerSole.isSelfArbitration).toBe(true);
    });

    it('MAT-RPT-01 / MAT-PRZ-01 / MAT-WO-01 (A18-02, A18-03, D3): impede auto-confirmação/auto-contestação, respeita approvalMode manual e libera pedido de W.O. em rodada aberta', () => {
      const pendingTarget = {
        ...baseTarget,
        status: 'pending_approval' as const,
        primaryReportSubmittedByClubId: 'club-a',
        primaryReportSubmittedByUserId: 'u-a',
      };
      // Autor nunca confirma nem contesta sua própria súmula
      expect(
        canActorConfirmPendingReport(
          fullPolicy,
          { userId: 'u-a', role: FederationMemberRole.OWNER, clubId: 'club-a' },
          pendingTarget,
        ),
      ).toBe(false);
      expect(
        canActorContestPendingReport(
          {
            userId: 'u-a',
            role: FederationMemberRole.MEMBER,
            clubId: 'club-a',
          },
          pendingTarget,
        ),
      ).toBe(false);

      // Em manual, member adversário não homologa diretamente
      const manualPolicy = extractFullMatchPolicy({ approvalMode: 'manual' });
      expect(
        canActorConfirmPendingReport(
          manualPolicy,
          {
            userId: 'u-b',
            role: FederationMemberRole.MEMBER,
            clubId: 'club-b',
          },
          pendingTarget,
        ),
      ).toBe(false);

      // Pedido de W.O. liberado em rodada aberta e bloqueado em registerMode=admin
      expect(
        canActorRequestWalkover(
          fullPolicy,
          {
            userId: 'u-a',
            role: FederationMemberRole.MEMBER,
            clubId: 'club-a',
          },
          baseTarget,
        ),
      ).toBe(true);
      const adminRegPolicy = extractFullMatchPolicy({ registerMode: 'admin' });
      expect(
        canActorRequestWalkover(
          adminRegPolicy,
          {
            userId: 'u-a',
            role: FederationMemberRole.MEMBER,
            clubId: 'club-a',
          },
          baseTarget,
        ),
      ).toBe(false);
    });
  });

  describe('match-report-validator & match-comparison (MAT-RPT-01, MAT-EVT-01, T04-06, T04-09)', () => {
    const homeRoster = new Set(['h1', 'h2', 'h3']);
    const awayRoster = new Set(['a1', 'a2', 'a3']);

    it('MAT-EVT-01 / T04-06 / T04-09: valida own_goal com clubId beneficiado e autor do adversário ou null, assistência em free_kick, e pênaltis em KNOCKOUT agregado', () => {
      const validRes = validateMatchReportSubmission({
        policy: fullPolicy,
        homeClubId: 'club-h',
        awayClubId: 'club-a',
        homeScore: 2,
        awayScore: 1,
        penaltiesHome: 4,
        penaltiesAway: 3,
        proposedEvents: [
          {
            clubId: 'club-h',
            playerId: 'h1',
            relatedPlayerId: 'h2',
            type: 'goal',
            goalStyle: 'free_kick',
            minute: 30,
          },
          {
            clubId: 'club-h', // clube beneficiado!
            playerId: 'a1', // autor do adversário!
            type: 'own_goal',
            minute: 70,
          },
          {
            clubId: 'club-a',
            playerId: 'a2',
            type: 'goal',
            goalStyle: 'normal',
            minute: 85,
          },
        ],
        proposedAppearances: null,
        motmPlayerId: 'h1',
        hasTechnicalStats: true,
        linkedAttachmentScreenTypes: ['match_details'],
        requireProofForActor: true,
        homeRosterPlayerIds: homeRoster,
        awayRosterPlayerIds: awayRoster,
        knockoutContext: {
          isKnockoutDecider: true,
          legsFormat: 'two_legs',
          legNumber: 2,
          knockoutTiebreak: 'extra_time_penalties',
          awayGoalsRule: false,
          leg1GoalsForCurrentHome: 1,
          leg1GoalsForCurrentAway: 2,
          leg1AwayGoalsForCurrentHome: 1,
          leg1Confirmed: true,
        },
      });
      expect(validRes.valid).toBe(true);
      expect(validRes.derivedOutcomeKind).toBe('penalties');

      // Rejeita own_goal quando playerId pertence ao próprio clube beneficiado (inversão A18-04)
      const invertedOg = validateMatchReportSubmission({
        policy: fullPolicy,
        homeClubId: 'club-h',
        awayClubId: 'club-a',
        homeScore: 1,
        awayScore: 0,
        penaltiesHome: null,
        penaltiesAway: null,
        proposedEvents: [
          {
            clubId: 'club-h',
            playerId: 'h1', // ERRO: pertence ao beneficiado, não ao adversário!
            type: 'own_goal',
          },
        ],
        proposedAppearances: null,
        motmPlayerId: null,
        hasTechnicalStats: false,
        linkedAttachmentScreenTypes: ['match_details'],
        requireProofForActor: true,
        homeRosterPlayerIds: homeRoster,
        awayRosterPlayerIds: awayRoster,
        knockoutContext: null,
      });
      expect(invertedOg.valid).toBe(false);
      expect(
        invertedOg.issues.some(
          (i) => i.code === 'OWN_GOAL_PLAYER_MUST_BE_OPPONENT',
        ),
      ).toBe(true);
    });

    it('MAT-RPT-01 (A18-03): comparação 3 camadas detecta divergência de cartão (1 CA vs 1 CV), mantém pendente em Layer 2 unilateral, ignora Layer 3 e aplica complemento 1x', () => {
      const primary = new MatchReport({
        federationId: 'fed-1',
        seasonId: 's-1',
        matchId: 'm-1',
        submittedByUserId: 'u-h',
        submittedByClubId: 'club-h',
        reportRole: 'primary',
        homeScore: 1,
        awayScore: 0,
        proposedEvents: [
          { clubId: 'club-h', playerId: 'h1', type: 'goal', minute: 12 },
          { clubId: 'club-a', playerId: 'a1', type: 'yellow', minute: 50 },
        ],
        method: 'manual',
        idempotencyKey: 'k-primary',
        createdAt: now,
      });

      // Mesmo total de cartões (1), mas tipo diferente (red vs yellow) → conflito Layer 1!
      const differentCard = new MatchReport({
        federationId: 'fed-1',
        seasonId: 's-1',
        matchId: 'm-1',
        submittedByUserId: 'u-a',
        submittedByClubId: 'club-a',
        reportRole: 'counter',
        homeScore: 1,
        awayScore: 0,
        proposedEvents: [
          { clubId: 'club-h', playerId: 'h1', type: 'goal', minute: 15 },
          { clubId: 'club-a', playerId: 'a1', type: 'red', minute: 50 },
        ],
        method: 'manual',
        idempotencyKey: 'k-card',
        createdAt: now,
      });
      const cardCmp = compareMatchReportsThreeLayers({
        policy: fullPolicy,
        primary,
        secondary: differentCard,
      });
      expect(cardCmp.verdict).toBe('conflict_layer1');

      // Minuto diferente (Layer 3) + MOTM só em um lado (Layer 2 unilateral) → layer2_one_sided_pending (sem falso conflito!)
      const oneSidedL2 = new MatchReport({
        federationId: 'fed-1',
        seasonId: 's-1',
        matchId: 'm-1',
        submittedByUserId: 'u-a',
        submittedByClubId: 'club-a',
        reportRole: 'counter',
        homeScore: 1,
        awayScore: 0,
        proposedEvents: [
          { clubId: 'club-h', playerId: 'h1', type: 'goal', minute: 88 },
          { clubId: 'club-a', playerId: 'a1', type: 'yellow', minute: 55 },
        ],
        motmPlayerId: 'h1',
        note: 'Observação diferente ignorada',
        method: 'manual',
        idempotencyKey: 'k-l2',
        createdAt: now,
      });
      const l2Cmp = compareMatchReportsThreeLayers({
        policy: fullPolicy,
        primary,
        secondary: oneSidedL2,
      });
      expect(l2Cmp.verdict).toBe('layer2_one_sided_pending');
      expect(l2Cmp.mergedMotmPlayerId).toBe('h1');

      // Complemento 1x preenchendo assistência e MOTM vazios
      const complement = applyLayer2ComplementToPrimaryReport({
        policy: fullPolicy,
        primary,
        complement: {
          motmPlayerId: 'h1',
          events: [
            {
              clubId: 'club-h',
              playerId: 'h1',
              relatedPlayerId: 'h2',
              type: 'goal',
            },
          ],
        },
      });
      expect(complement.ok).toBe(true);
      expect(complement.complementedFields).toEqual([
        'assists',
        'motmPlayerId',
      ]);
      expect(complement.mergedEvents[0].relatedPlayerId).toBe('h2');
    });
  });

  describe('match-discipline & round-timeline (MAT-DIS-01, MAT-PRZ-01, MAT-WO-01)', () => {
    it('MAT-DIS-01 (A09-06, A09-07, A18-07, D4): second_yellow = 1 jogo sem somar amarelos, reset every_x_rounds preserva suspensão, W.O. unilateral só cumpre para inocente, detecta irregular em appearances', () => {
      // Acumulador com 2 amarelos em R1 e R2 + second_yellow em R2 (não soma!)
      const acc = computeYellowCardAccumulationState({
        policy: fullPolicy,
        clubId: 'club-a',
        competitionId: 'comp-1',
        confirmedMatchesInScope: [
          {
            id: 'm1',
            competitionId: 'comp-1',
            stageId: 'st1',
            stageType: 'LEAGUE',
            roundNumber: 1,
            homeClubId: 'club-a',
            awayClubId: 'club-b',
            outcomeKind: 'normal',
            confirmedAt: new Date('2026-07-01T10:00:00.000Z'),
          },
          {
            id: 'm2',
            competitionId: 'comp-1',
            stageId: 'st1',
            stageType: 'LEAGUE',
            roundNumber: 2,
            homeClubId: 'club-a',
            awayClubId: 'club-c',
            outcomeKind: 'normal',
            confirmedAt: new Date('2026-07-02T10:00:00.000Z'),
          },
        ],
        cardEventsInScope: [
          {
            id: 'e1',
            matchId: 'm1',
            competitionId: 'comp-1',
            stageId: 'st1',
            roundNumber: 1,
            clubId: 'club-a',
            playerId: 'p1',
            type: 'yellow',
            confirmedAt: new Date('2026-07-01T10:00:00.000Z'),
          },
          {
            id: 'e2',
            matchId: 'm2',
            competitionId: 'comp-1',
            stageId: 'st1',
            roundNumber: 2,
            clubId: 'club-a',
            playerId: 'p1',
            type: 'second_yellow', // NÃO soma no acumulador!
            confirmedAt: new Date('2026-07-02T10:00:00.000Z'),
          },
        ],
      });
      expect(acc.get('p1')?.yellowCardsAccumulated).toBe(1);

      const activeSuspA = new PlayerSuspension(
        {
          federationId: 'fed-1',
          seasonId: 's-1',
          competitionId: 'comp-1',
          playerId: 'p-susp-a',
          clubId: 'club-a',
          sourceMatchId: 'm-prev',
          reason: 'direct_red',
          cardScopeApplied: 'per_competition',
          matchesRequired: 1,
          createdAt: now,
        },
        'susp-a',
      );
      const activeSuspB = new PlayerSuspension(
        {
          federationId: 'fed-1',
          seasonId: 's-1',
          competitionId: 'comp-1',
          playerId: 'p-susp-b',
          clubId: 'club-b',
          sourceMatchId: 'm-prev',
          reason: 'direct_red',
          cardScopeApplied: 'per_competition',
          matchesRequired: 1,
          createdAt: now,
        },
        'susp-b',
      );

      // W.O. unilateral pró club-a → apenas club-a (inocente) cumpre suspensão!
      const woEval = evaluateMatchDisciplineEffects({
        policy: fullPolicy,
        federationId: 'fed-1',
        seasonId: 's-1',
        competitionId: 'comp-1',
        matchId: 'm-wo',
        homeClubId: 'club-a',
        awayClubId: 'club-b',
        outcomeKind: 'wo_home',
        events: [],
        appearances: [],
        activeSuspensionsBeforeMatch: [activeSuspA, activeSuspB],
        yellowCountBeforeMatchByPlayer: new Map(),
        now,
        generateId: () => 'new-susp-id',
      });
      expect(woEval.suspensionsToServe.map((s) => s.id)).toEqual(['susp-a']);

      // Jogador suspenso aparece em appearances sem eventos → alerta irregular e NÃO cumpre suspensão
      const irregularEval = evaluateMatchDisciplineEffects({
        policy: fullPolicy,
        federationId: 'fed-1',
        seasonId: 's-1',
        competitionId: 'comp-1',
        matchId: 'm-play',
        homeClubId: 'club-a',
        awayClubId: 'club-b',
        outcomeKind: 'normal',
        events: [
          new MatchEvent({
            federationId: 'fed-1',
            seasonId: 's-1',
            matchId: 'm-play',
            clubId: 'club-a',
            playerId: 'p-2y',
            type: 'second_yellow',
          }),
        ],
        appearances: [
          new MatchPlayerAppearance({
            federationId: 'fed-1',
            seasonId: 's-1',
            matchId: 'm-play',
            clubId: 'club-a',
            playerId: 'p-susp-a',
            isStarter: true,
            participated: true,
            source: 'ai',
          }),
        ],
        activeSuspensionsBeforeMatch: [activeSuspA],
        yellowCountBeforeMatchByPlayer: new Map(),
        now,
        generateId: () => 'susp-2y',
      });
      expect(irregularEval.irregularSuspendedPlayerIds).toEqual(['p-susp-a']);
      expect(irregularEval.suspensionsToServe).toHaveLength(0);
      expect(irregularEval.newSuspensions).toHaveLength(1);
      expect(irregularEval.newSuspensions[0].reason).toBe('second_yellow');
      expect(irregularEval.newSuspensions[0].matchesRequired).toBe(1);
    });

    it('MAT-PRZ-01 / MAT-WO-01 [Decisões #1 e #2]: protege pending_approval/conflict, bloqueia wo_double em clube congelado/KNOCKOUT/admin e valida janela UTC', () => {
      const round = new MatchRound({
        federationId: 'fed-1',
        seasonId: 's-1',
        competitionId: 'c-1',
        stageId: 'st-1',
        roundNumber: 1,
        label: 'Rodada 1',
        status: 'open',
        opensAt: new Date('2026-07-01T00:00:00.000Z'),
        closesAt: new Date('2026-07-05T23:59:59.000Z'),
        createdAt: now,
      });
      expect(
        validateMatchScheduledAt({
          scheduledAt: new Date('2026-07-03T20:00:00.000Z'),
          now,
          round,
        }).valid,
      ).toBe(true);
      expect(
        validateMatchScheduledAt({
          scheduledAt: new Date('2026-07-06T20:00:00.000Z'),
          now,
          round,
        }).valid,
      ).toBe(false);

      const schedMatch = new Match({
        federationId: 'fed-1',
        seasonId: 's-1',
        competitionId: 'c-1',
        stageId: 'st-1',
        homeClubId: 'club-a',
        awayClubId: 'club-b',
        status: 'scheduled',
      });
      const pendingMatch = schedMatch.withUpdate({
        status: 'pending_approval',
        homeScore: 1,
        awayScore: 0,
      });
      const koMatch = new Match({
        federationId: 'fed-1',
        seasonId: 's-1',
        competitionId: 'c-1',
        stageId: 'st-ko',
        knockoutTieId: 'tie-1',
        legNumber: 1,
        homeClubId: 'club-a',
        awayClubId: 'club-b',
        status: 'scheduled',
      });

      // Ambos ativos em liga → auto_wo_double
      expect(
        evaluateMatchExpirationDecision({
          policy: fullPolicy,
          match: schedMatch,
          homeClubFrozen: false,
          awayClubFrozen: false,
          isExtendedExpiration: false,
        }).action,
      ).toBe('auto_wo_double');

      // Guarda de clube congelado → NÃO dispara wo_double!
      expect(
        evaluateMatchExpirationDecision({
          policy: fullPolicy,
          match: schedMatch,
          homeClubFrozen: false,
          awayClubFrozen: true,
          isExtendedExpiration: false,
        }).action,
      ).toBe('flag_admin_pending');

      // Partida em pending_approval → protegida!
      expect(
        evaluateMatchExpirationDecision({
          policy: fullPolicy,
          match: pendingMatch,
          homeClubFrozen: false,
          awayClubFrozen: false,
          isExtendedExpiration: false,
        }).action,
      ).toBe('protected_in_flight');

      // Partida KNOCKOUT → nunca auto_wo_double!
      expect(
        evaluateMatchExpirationDecision({
          policy: fullPolicy,
          match: koMatch,
          homeClubFrozen: false,
          awayClubFrozen: false,
          isExtendedExpiration: false,
        }).action,
      ).toBe('flag_admin_pending');
    });

    it('MAT-DIS-01: each_knockout_phase preserva cartões amarelos entre Ida e Volta do mesmo KnockoutRound e zera apenas na fase seguinte', () => {
      const koPolicy = extractFullMatchPolicy({
        cardCountScope: 'per_competition',
        yellowCardsThreshold: 3,
        yellowCardResetMode: 'each_knockout_phase',
      });
      const confirmedMatches = [
        {
          id: 'qf-leg1',
          competitionId: 'cup-1',
          stageId: 'stage-ko',
          stageType: 'KNOCKOUT' as const,
          roundNumber: 1,
          knockoutRoundId: 'kr-qf',
          homeClubId: 'club-a',
          awayClubId: 'club-b',
          outcomeKind: 'normal' as const,
          confirmedAt: new Date('2027-01-01T12:00:00.000Z'),
        },
        {
          id: 'qf-leg2',
          competitionId: 'cup-1',
          stageId: 'stage-ko',
          stageType: 'KNOCKOUT' as const,
          roundNumber: 2,
          knockoutRoundId: 'kr-qf',
          homeClubId: 'club-b',
          awayClubId: 'club-a',
          outcomeKind: 'normal' as const,
          confirmedAt: new Date('2027-01-02T12:00:00.000Z'),
        },
      ];
      const cardEvents = [
        {
          id: 'y1',
          matchId: 'qf-leg1',
          competitionId: 'cup-1',
          stageId: 'stage-ko',
          roundNumber: 1,
          clubId: 'club-a',
          playerId: 'p1',
          type: 'yellow' as const,
          confirmedAt: new Date('2027-01-01T12:00:00.000Z'),
        },
        {
          id: 'y2',
          matchId: 'qf-leg2',
          competitionId: 'cup-1',
          stageId: 'stage-ko',
          roundNumber: 2,
          clubId: 'club-a',
          playerId: 'p1',
          type: 'yellow' as const,
          confirmedAt: new Date('2027-01-02T12:00:00.000Z'),
        },
      ];

      // Entre Ida e Volta do mesmo KnockoutRound ('kr-qf'), os 2 amarelos acumulam (pendurado!)
      const afterQf = computeYellowCardAccumulationState({
        policy: koPolicy,
        clubId: 'club-a',
        competitionId: 'cup-1',
        confirmedMatchesInScope: confirmedMatches,
        cardEventsInScope: cardEvents,
      });
      expect(afterQf.get('p1')?.yellowCardsAccumulated).toBe(2);
      expect(afterQf.get('p1')?.isAtCardRisk).toBe(true);

      // Ao entrar na Semifinal ('kr-sf'), os amarelos abaixo do limiar zeram
      const afterSfLeg1 = computeYellowCardAccumulationState({
        policy: koPolicy,
        clubId: 'club-a',
        competitionId: 'cup-1',
        confirmedMatchesInScope: [
          ...confirmedMatches,
          {
            id: 'sf-leg1',
            competitionId: 'cup-1',
            stageId: 'stage-ko',
            stageType: 'KNOCKOUT' as const,
            roundNumber: 3,
            knockoutRoundId: 'kr-sf',
            homeClubId: 'club-a',
            awayClubId: 'club-c',
            outcomeKind: 'normal' as const,
            confirmedAt: new Date('2027-01-05T12:00:00.000Z'),
          },
        ],
        cardEventsInScope: cardEvents,
      });
      expect(afterSfLeg1.get('p1')?.yellowCardsAccumulated ?? 0).toBe(0);
    });
  });
});
