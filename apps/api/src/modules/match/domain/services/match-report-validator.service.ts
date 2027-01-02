import {
  MAX_MATCH_EVENT_MINUTE,
  MAX_MATCH_PENALTIES_SCORE,
  MAX_MATCH_SCORE,
  MAX_PLAYER_MATCH_RATING,
  MIN_MATCH_EVENT_MINUTE,
  MIN_MATCH_PENALTIES_SCORE,
  MIN_MATCH_SCORE,
  MIN_PLAYER_MATCH_RATING,
  PES6_POSITIONS,
  type ContractMatchOutcomeKind,
  type FullMatchPolicy,
  type KnockoutTiebreakMode,
} from '@repo/contracts';
import {
  type ProposedMatchEventInput,
  type ProposedPlayerAppearanceInput,
} from '../entities/match-report.entity';

const VALID_POSITIONS = new Set<string>(PES6_POSITIONS);

export interface KnockoutLegContext {
  readonly isKnockoutDecider: boolean;
  readonly legsFormat: 'single_leg' | 'two_legs';
  readonly legNumber: 1 | 2;
  readonly knockoutTiebreak: KnockoutTiebreakMode;
  readonly awayGoalsRule: boolean;
  /** Em legNumber === 2, gols já confirmados no Leg 1 mapeados para os lados da partida atual (homeClubId / awayClubId). */
  readonly leg1GoalsForCurrentHome: number;
  readonly leg1GoalsForCurrentAway: number;
  /** Gols fora marcados pelo mandante atual no Leg 1 (quando foi visitante no Leg 1). */
  readonly leg1AwayGoalsForCurrentHome: number;
  readonly leg1Confirmed: boolean;
}

export interface ValidateMatchReportInput {
  readonly policy: FullMatchPolicy;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly homeScore: number;
  readonly awayScore: number;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly wentToExtraTime?: boolean;
  readonly isWalkoverRequest?: boolean;
  readonly walkoverWinnerSide?: 'home' | 'away' | null;
  readonly proposedEvents: readonly ProposedMatchEventInput[];
  readonly proposedAppearances: readonly ProposedPlayerAppearanceInput[] | null;
  readonly motmPlayerId: string | null;
  readonly hasTechnicalStats: boolean;
  readonly linkedAttachmentScreenTypes: readonly string[];
  readonly requireProofForActor: boolean;
  readonly homeRosterPlayerIds: ReadonlySet<string>;
  readonly awayRosterPlayerIds: ReadonlySet<string>;
  readonly knockoutContext: KnockoutLegContext | null;
}

export interface MatchReportValidationIssue {
  readonly field: string;
  readonly code: string;
  readonly message: string;
}

export interface MatchReportValidationResult {
  readonly valid: boolean;
  readonly issues: MatchReportValidationIssue[];
  readonly derivedOutcomeKind: ContractMatchOutcomeKind;
  readonly normalizedEvents: ProposedMatchEventInput[];
}

/**
 * Regra: MAT-RPT-01, MAT-EVT-01, MAT-WO-01, CMP-FMT-01, T04-06, T04-09 (A18-03, A18-04, A18-08)
 * Validador puro e autoritativo de submissão de súmula no backend.
 */
export function validateMatchReportSubmission(
  input: ValidateMatchReportInput,
): MatchReportValidationResult {
  const issues: MatchReportValidationIssue[] = [];
  const {
    policy,
    homeClubId,
    awayClubId,
    homeScore,
    awayScore,
    penaltiesHome,
    penaltiesAway,
    wentToExtraTime = false,
    isWalkoverRequest = false,
    walkoverWinnerSide = null,
    homeRosterPlayerIds,
    awayRosterPlayerIds,
    knockoutContext,
  } = input;

  if (
    !Number.isInteger(homeScore) ||
    !Number.isInteger(awayScore) ||
    homeScore < MIN_MATCH_SCORE ||
    homeScore > MAX_MATCH_SCORE ||
    awayScore < MIN_MATCH_SCORE ||
    awayScore > MAX_MATCH_SCORE
  ) {
    issues.push({
      field: 'score',
      code: 'INVALID_SCORE_RANGE',
      message: `Placar deve estar entre ${MIN_MATCH_SCORE} e ${MAX_MATCH_SCORE}.`,
    });
  }

  // Pedido de W.O. por técnico (`isWalkoverRequest: true`)
  if (isWalkoverRequest) {
    if (walkoverWinnerSide !== 'home' && walkoverWinnerSide !== 'away') {
      issues.push({
        field: 'walkoverWinnerSide',
        code: 'INVALID_WALKOVER_SIDE',
        message: 'Informe qual clube venceu o W.O. ("home" ou "away").',
      });
    }
    const expectedHome =
      walkoverWinnerSide === 'home' ? policy.woDefaultWinnerGoals : 0;
    const expectedAway =
      walkoverWinnerSide === 'away' ? policy.woDefaultWinnerGoals : 0;
    if (homeScore !== expectedHome || awayScore !== expectedAway) {
      issues.push({
        field: 'score',
        code: 'INVALID_WALKOVER_SCORE',
        message: `O placar oficial de W.O. deve ser ${expectedHome}×${expectedAway}.`,
      });
    }
    if (penaltiesHome !== null || penaltiesAway !== null) {
      issues.push({
        field: 'penalties',
        code: 'PENALTIES_FORBIDDEN_IN_WO',
        message: 'Partidas por W.O. não podem possuir disputa de pênaltis.',
      });
    }
    if (input.proposedEvents.length > 0) {
      issues.push({
        field: 'events',
        code: 'EVENTS_FORBIDDEN_IN_WO',
        message:
          'Partidas por W.O. não registram gols nem cartões individuais.',
      });
    }
    // Regra: MAT-WO-01 (D3) — print obrigatório em pedido de W.O. apenas quando requireScoreScreenshot = true
    if (
      input.requireProofForActor &&
      policy.requireScoreScreenshot &&
      input.linkedAttachmentScreenTypes.length === 0
    ) {
      issues.push({
        field: 'attachmentIds',
        code: 'PROOF_SCREENSHOT_REQUIRED',
        message:
          'Anexe ao menos um print comprobatório (sala/tentativa de contato) para solicitar W.O.',
      });
    }

    return {
      valid: issues.length === 0,
      issues,
      derivedOutcomeKind: walkoverWinnerSide === 'away' ? 'wo_away' : 'wo_home',
      normalizedEvents: [],
    };
  }

  // Pênaltis e prorrogação (estritamente em KNOCKOUT decisivo — A18-08)
  const hasPenalties = penaltiesHome !== null || penaltiesAway !== null;
  if ((penaltiesHome === null) !== (penaltiesAway === null)) {
    issues.push({
      field: 'penalties',
      code: 'INCOMPLETE_PENALTIES',
      message: 'Informe ambos os placares de pênaltis ou deixe ambos vazios.',
    });
  } else if (
    penaltiesHome !== null &&
    penaltiesAway !== null &&
    (!Number.isInteger(penaltiesHome) ||
      !Number.isInteger(penaltiesAway) ||
      penaltiesHome < MIN_MATCH_PENALTIES_SCORE ||
      penaltiesHome > MAX_MATCH_PENALTIES_SCORE ||
      penaltiesAway < MIN_MATCH_PENALTIES_SCORE ||
      penaltiesAway > MAX_MATCH_PENALTIES_SCORE ||
      penaltiesHome === penaltiesAway)
  ) {
    issues.push({
      field: 'penalties',
      code: 'INVALID_PENALTIES_SCORE',
      message:
        'Placar de pênaltis deve estar entre 0 e 50 e precisa ter um vencedor.',
    });
  }

  const isDecider = knockoutContext?.isKnockoutDecider === true;
  if (!isDecider && (hasPenalties || wentToExtraTime)) {
    issues.push({
      field: 'penalties',
      code: 'DECIDER_ONLY_OUTCOME',
      message:
        'Prorrogação e disputa por pênaltis são permitidas apenas em jogos decisivos de mata-mata.',
    });
  }

  if (knockoutContext && isDecider) {
    if (
      wentToExtraTime &&
      knockoutContext.knockoutTiebreak === 'penalties_direct'
    ) {
      issues.push({
        field: 'wentToExtraTime',
        code: 'EXTRA_TIME_DISABLED_FOR_COMPETITION',
        message:
          'Esta competição usa pênaltis diretos (sem prorrogação) em caso de empate.',
      });
    }

    if (knockoutContext.legsFormat === 'single_leg') {
      const tied = homeScore === awayScore;
      if (tied && !hasPenalties) {
        issues.push({
          field: 'penalties',
          code: 'PENALTIES_REQUIRED_ON_TIE',
          message:
            'Jogo único eliminatório empatado exige informar o placar da disputa de pênaltis.',
        });
      }
      if (!tied && hasPenalties) {
        issues.push({
          field: 'penalties',
          code: 'PENALTIES_FORBIDDEN_WITHOUT_TIE',
          message:
            'Disputa por pênaltis só pode ser informada quando o placar termina empatado.',
        });
      }
    } else if (knockoutContext.legNumber === 2) {
      if (!knockoutContext.leg1Confirmed) {
        issues.push({
          field: 'leg',
          code: 'LEG1_NOT_CONFIRMED',
          message:
            'O jogo de ida precisa estar confirmado antes de homologar a volta com placar agregado.',
        });
      } else {
        const aggHome = knockoutContext.leg1GoalsForCurrentHome + homeScore;
        const aggAway = knockoutContext.leg1GoalsForCurrentAway + awayScore;
        const aggTied = aggHome === aggAway;
        const awayGoalsHome = knockoutContext.leg1AwayGoalsForCurrentHome;
        const awayGoalsAway = awayScore;
        const decidedByAwayGoals =
          aggTied &&
          knockoutContext.awayGoalsRule &&
          awayGoalsHome !== awayGoalsAway;

        const requiresPenalties = aggTied && !decidedByAwayGoals;
        if (requiresPenalties && !hasPenalties) {
          issues.push({
            field: 'penalties',
            code: 'PENALTIES_REQUIRED_ON_AGGREGATE_TIE',
            message:
              'Placar agregado empatado exige informar a disputa por pênaltis.',
          });
        }
        if (!requiresPenalties && hasPenalties) {
          issues.push({
            field: 'penalties',
            code: 'PENALTIES_FORBIDDEN_WITHOUT_AGGREGATE_TIE',
            message:
              'Pênaltis não são permitidos quando o agregado (ou gol fora) já definiu o classificado.',
          });
        }
      }
    }
  }

  // Filtragem e validação de eventos conforme `resultDetailLevel` (MAT-RPT-01, MAT-EVT-01)
  const normalizedEvents: ProposedMatchEventInput[] = [];
  const allowScorers =
    policy.resultDetailLevel === 'full_with_cards' ||
    policy.resultDetailLevel === 'score_and_scorers';
  const allowCardsAndAssists = policy.resultDetailLevel === 'full_with_cards';

  let homeGoalsCount = 0;
  let awayGoalsCount = 0;

  for (let idx = 0; idx < input.proposedEvents.length; idx += 1) {
    const ev = input.proposedEvents[idx];
    const isHomeClub = ev.clubId === homeClubId;
    const isAwayClub = ev.clubId === awayClubId;
    if (!isHomeClub && !isAwayClub) {
      issues.push({
        field: `events[${idx}].clubId`,
        code: 'EVENT_CLUB_NOT_IN_MATCH',
        message: 'O clube do evento não participa desta partida.',
      });
      continue;
    }

    if (
      ev.minute !== undefined &&
      ev.minute !== null &&
      (!Number.isInteger(ev.minute) ||
        ev.minute < MIN_MATCH_EVENT_MINUTE ||
        ev.minute > MAX_MATCH_EVENT_MINUTE)
    ) {
      issues.push({
        field: `events[${idx}].minute`,
        code: 'INVALID_EVENT_MINUTE',
        message: `Minuto do evento deve estar entre ${MIN_MATCH_EVENT_MINUTE} e ${MAX_MATCH_EVENT_MINUTE}.`,
      });
    }

    if (
      ev.minute !== undefined &&
      ev.minute !== null &&
      ev.minute > 90 &&
      (!isDecider || knockoutContext?.knockoutTiebreak === 'penalties_direct')
    ) {
      issues.push({
        field: `events[${idx}].minute`,
        code: 'EXTRA_TIME_MINUTE_FORBIDDEN',
        message:
          'Minutos de prorrogação (91..120) são permitidos apenas em jogos com prorrogação habilitada.',
      });
    }

    if (ev.type === 'goal' || ev.type === 'own_goal') {
      if (!allowScorers) {
        issues.push({
          field: `events[${idx}].type`,
          code: 'EVENTS_NOT_COLLECTED_IN_DETAIL_LEVEL',
          message:
            'No modo "Só Placar" (score_only) não são coletados eventos de gols.',
        });
        continue;
      }

      if (isHomeClub) homeGoalsCount += 1;
      else awayGoalsCount += 1;

      if (ev.type === 'goal') {
        const expectedRoster = isHomeClub
          ? homeRosterPlayerIds
          : awayRosterPlayerIds;
        if (!ev.playerId || !expectedRoster.has(ev.playerId)) {
          issues.push({
            field: `events[${idx}].playerId`,
            code: 'EVENT_PLAYER_NOT_IN_CLUB',
            message:
              'O autor do gol deve pertencer ao elenco do clube que marcou.',
          });
        }
        // Regra: MAT-EVT-01 / T04-09 — assistência permitida em `normal` e `free_kick`, nunca em `penalty`, e apenas em `full_with_cards`
        const assistId = ev.relatedPlayerId ?? null;
        if (assistId !== null) {
          if (!allowCardsAndAssists) {
            issues.push({
              field: `events[${idx}].relatedPlayerId`,
              code: 'ASSISTS_NOT_COLLECTED_IN_DETAIL_LEVEL',
              message:
                'Assistências só são coletadas no modo Completo (full_with_cards).',
            });
          } else if (ev.goalStyle === 'penalty') {
            issues.push({
              field: `events[${idx}].relatedPlayerId`,
              code: 'ASSIST_FORBIDDEN_ON_PENALTY',
              message: 'Gols de pênalti não podem conter assistência.',
            });
          } else if (assistId === ev.playerId) {
            issues.push({
              field: `events[${idx}].relatedPlayerId`,
              code: 'SELF_ASSIST_FORBIDDEN',
              message: 'O autor do gol não pode dar assistência para si mesmo.',
            });
          } else if (!expectedRoster.has(assistId)) {
            issues.push({
              field: `events[${idx}].relatedPlayerId`,
              code: 'ASSIST_PLAYER_NOT_IN_CLUB',
              message:
                'O autor da assistência deve pertencer ao elenco do mesmo clube do gol.',
            });
          }
        }
      } else {
        // Regra: MAT-EVT-01 / T04-06 — Em own_goal, `clubId` = clube beneficiado;
        // `playerId: null` é válido; quando não nulo, o atleta pertence obrigatoriamente ao clube ADVERSÁRIO!
        const opposingRoster = isHomeClub
          ? awayRosterPlayerIds
          : homeRosterPlayerIds;
        if (ev.playerId !== null && !opposingRoster.has(ev.playerId)) {
          issues.push({
            field: `events[${idx}].playerId`,
            code: 'OWN_GOAL_PLAYER_MUST_BE_OPPONENT',
            message:
              'Em gol contra (own_goal), clubId identifica o clube beneficiado e o autor (quando informado) deve pertencer ao clube adversário.',
          });
        }
        if (ev.relatedPlayerId) {
          issues.push({
            field: `events[${idx}].relatedPlayerId`,
            code: 'ASSIST_FORBIDDEN_ON_OWN_GOAL',
            message: 'Gol contra não pode registrar assistência.',
          });
        }
      }

      normalizedEvents.push(ev);
      continue;
    }

    if (
      ev.type === 'yellow' ||
      ev.type === 'second_yellow' ||
      ev.type === 'red'
    ) {
      if (!allowCardsAndAssists) {
        issues.push({
          field: `events[${idx}].type`,
          code: 'CARDS_NOT_COLLECTED_IN_DETAIL_LEVEL',
          message:
            'Cartões só são coletados no modo Completo (full_with_cards).',
        });
        continue;
      }
      const expectedRoster = isHomeClub
        ? homeRosterPlayerIds
        : awayRosterPlayerIds;
      if (!ev.playerId || !expectedRoster.has(ev.playerId)) {
        issues.push({
          field: `events[${idx}].playerId`,
          code: 'EVENT_PLAYER_NOT_IN_CLUB',
          message:
            'O atleta punido com cartão deve pertencer ao elenco do clube informado.',
        });
      }
      normalizedEvents.push(ev);
      continue;
    }

    if (ev.type === 'assist') {
      issues.push({
        field: `events[${idx}].type`,
        code: 'STANDALONE_ASSIST_FORBIDDEN',
        message:
          'Assistências devem ser informadas em relatedPlayerId dentro do evento "goal".',
      });
    }
  }

  // Regra: MAT-EVT-01 — soma dos gols (goal + own_goal) deve bater com o placar quando allowScorers = true
  if (allowScorers && homeScore >= 0 && awayScore >= 0) {
    if (homeGoalsCount > homeScore) {
      issues.push({
        field: 'events',
        code: 'HOME_GOALS_EXCEED_SCORE',
        message: `Eventos de gol do mandante (${homeGoalsCount}) excedem o placar informado (${homeScore}).`,
      });
    } else if (homeGoalsCount < homeScore) {
      issues.push({
        field: 'events',
        code: 'HOME_GOALS_BELOW_SCORE',
        message: `Faltam ${homeScore - homeGoalsCount} evento(s) de gol (ou gol contra) para fechar o placar do mandante (${homeScore}).`,
      });
    }

    if (awayGoalsCount > awayScore) {
      issues.push({
        field: 'events',
        code: 'AWAY_GOALS_EXCEED_SCORE',
        message: `Eventos de gol do visitante (${awayGoalsCount}) excedem o placar informado (${awayScore}).`,
      });
    } else if (awayGoalsCount < awayScore) {
      issues.push({
        field: 'events',
        code: 'AWAY_GOALS_BELOW_SCORE',
        message: `Faltam ${awayScore - awayGoalsCount} evento(s) de gol (ou gol contra) para fechar o placar do visitante (${awayScore}).`,
      });
    }
  }

  // Validação de MOTM (`motmPlayerId` — permitido apenas em `full_with_cards`)
  if (input.motmPlayerId !== null) {
    if (!allowCardsAndAssists) {
      issues.push({
        field: 'motmPlayerId',
        code: 'MOTM_NOT_COLLECTED_IN_DETAIL_LEVEL',
        message: 'MOTM só é coletado no modo Completo (full_with_cards).',
      });
    } else if (
      !homeRosterPlayerIds.has(input.motmPlayerId) &&
      !awayRosterPlayerIds.has(input.motmPlayerId)
    ) {
      issues.push({
        field: 'motmPlayerId',
        code: 'MOTM_PLAYER_NOT_IN_MATCH',
        message:
          'O jogador escolhido como MOTM deve pertencer a um dos dois clubes.',
      });
    }
  }

  // Validação de Notas Individuais & Participação (`match_player_appearances`)
  const appearances = input.proposedAppearances;
  if (appearances !== null && appearances.length > 0) {
    if (policy.playerRatingsMode === 'off') {
      issues.push({
        field: 'appearances',
        code: 'PLAYER_RATINGS_DISABLED',
        message:
          'Notas individuais e participação em campo estão desativadas nesta federação.',
      });
    } else {
      const seenPlayers = new Set<string>();
      let motmAppearanceCount = 0;
      let homeParticipated = 0;
      let awayParticipated = 0;

      for (let i = 0; i < appearances.length; i += 1) {
        const app = appearances[i];
        if (seenPlayers.has(app.playerId)) {
          issues.push({
            field: `appearances[${i}].playerId`,
            code: 'DUPLICATE_PLAYER_APPEARANCE',
            message: 'Jogador duplicado na lista de participação/notas.',
          });
          continue;
        }
        seenPlayers.add(app.playerId);

        const isHome = app.clubId === homeClubId;
        const isAway = app.clubId === awayClubId;
        const roster = isHome
          ? homeRosterPlayerIds
          : isAway
            ? awayRosterPlayerIds
            : null;
        if (!roster || !roster.has(app.playerId)) {
          issues.push({
            field: `appearances[${i}].playerId`,
            code: 'APPEARANCE_PLAYER_NOT_IN_CLUB',
            message:
              'Jogador na lista de participação não pertence ao clube indicado.',
          });
        }

        if (app.participated) {
          if (isHome) homeParticipated += 1;
          else if (isAway) awayParticipated += 1;
        }

        if (app.isStarter && !app.participated) {
          issues.push({
            field: `appearances[${i}].participated`,
            code: 'STARTER_MUST_PARTICIPATE',
            message: 'Titular deve ter participated = true.',
          });
        }

        if (
          !app.participated &&
          ((app.rating !== undefined && app.rating !== null) ||
            app.isMotm === true ||
            app.isGoalkeeperAppearance === true)
        ) {
          issues.push({
            field: `appearances[${i}].participated`,
            code: 'NON_PARTICIPANT_INVALID_FIELDS',
            message:
              'Jogador que não participou da partida não pode receber nota, MOTM ou participação como goleiro.',
          });
        }

        if (
          app.isMotm === true &&
          input.motmPlayerId !== null &&
          app.playerId !== input.motmPlayerId
        ) {
          issues.push({
            field: `appearances[${i}].isMotm`,
            code: 'MOTM_MISMATCH_WITH_APPEARANCES',
            message:
              'O jogador marcado como MOTM nas notas diverge do motmPlayerId informado na súmula.',
          });
        }

        if (
          app.rating !== undefined &&
          app.rating !== null &&
          (!Number.isFinite(app.rating) ||
            app.rating < MIN_PLAYER_MATCH_RATING ||
            app.rating > MAX_PLAYER_MATCH_RATING)
        ) {
          issues.push({
            field: `appearances[${i}].rating`,
            code: 'INVALID_PLAYER_RATING',
            message: `Nota deve estar entre ${MIN_PLAYER_MATCH_RATING.toFixed(1)} e ${MAX_PLAYER_MATCH_RATING.toFixed(1)}.`,
          });
        }

        if (
          app.playedPosition !== undefined &&
          app.playedPosition !== null &&
          !VALID_POSITIONS.has(app.playedPosition)
        ) {
          issues.push({
            field: `appearances[${i}].playedPosition`,
            code: 'INVALID_PLAYED_POSITION',
            message: `Posição jogada inválida: "${app.playedPosition}".`,
          });
        }

        if (app.isMotm) {
          motmAppearanceCount += 1;
        }
      }

      if (motmAppearanceCount > 1) {
        issues.push({
          field: 'appearances',
          code: 'MULTIPLE_MOTM_APPEARANCES',
          message: 'Apenas um jogador pode ser marcado como MOTM na partida.',
        });
      }

      if (
        policy.playerRatingsMode === 'required' &&
        (homeParticipated === 0 || awayParticipated === 0)
      ) {
        issues.push({
          field: 'appearances',
          code: 'BOTH_CLUBS_RATINGS_REQUIRED',
          message:
            'Notas e participação são obrigatórias para ambos os clubes (Mandante e Visitante).',
        });
      }
    }
  } else if (policy.playerRatingsMode === 'required') {
    issues.push({
      field: 'appearances',
      code: 'PLAYER_RATINGS_REQUIRED',
      message:
        'Esta federação exige o envio das notas individuais e participação de Mandante e Visitante.',
    });
  }

  // Validação de obrigatoriedade de prints (`requireScoreScreenshot`)
  if (input.requireProofForActor && policy.requireScoreScreenshot) {
    const screens = new Set(input.linkedAttachmentScreenTypes);
    if (!screens.has('match_details')) {
      issues.push({
        field: 'attachmentIds',
        code: 'MATCH_DETAILS_SCREENSHOT_REQUIRED',
        message:
          'Anexe o print da tela principal de Detalhes da Partida (placar/gols/cartões).',
      });
    }
    if (policy.playerRatingsMode === 'required') {
      if (!screens.has('individual_ratings_home')) {
        issues.push({
          field: 'attachmentIds',
          code: 'RATINGS_HOME_SCREENSHOT_REQUIRED',
          message:
            'Anexe o print da Avaliação Individual do Mandante (obrigatório nesta federação).',
        });
      }
      if (!screens.has('individual_ratings_away')) {
        issues.push({
          field: 'attachmentIds',
          code: 'RATINGS_AWAY_SCREENSHOT_REQUIRED',
          message:
            'Anexe o print da Avaliação Individual do Visitante (obrigatório nesta federação).',
        });
      }
    }
  }

  // Layer 2: estatísticas técnicas só aceitas se habilitadas (sempre opcionais)
  if (input.hasTechnicalStats && !policy.technicalStatsEnabled) {
    issues.push({
      field: 'technicalStats',
      code: 'TECHNICAL_STATS_DISABLED',
      message:
        'Estatísticas técnicas extras não estão habilitadas nesta federação.',
    });
  }

  const derivedOutcomeKind: ContractMatchOutcomeKind = hasPenalties
    ? 'penalties'
    : wentToExtraTime
      ? 'extra_time'
      : 'normal';

  return {
    valid: issues.length === 0,
    issues,
    derivedOutcomeKind,
    normalizedEvents,
  };
}
