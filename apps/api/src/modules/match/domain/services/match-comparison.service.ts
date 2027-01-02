import { type FullMatchPolicy, type MatchConflictScope } from '@repo/contracts';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { type ConflictDiscrepancyItem } from '../entities/match-conflict.entity';
import {
  type MatchReport,
  type ProposedMatchEventInput,
  type ProposedPlayerAppearanceInput,
} from '../entities/match-report.entity';

export type MatchComparisonVerdict =
  | 'exact_match'
  | 'layer2_one_sided_pending'
  | 'conflict_layer1'
  | 'conflict_layer2';

export interface MatchComparisonResult {
  readonly verdict: MatchComparisonVerdict;
  readonly conflictScope: MatchConflictScope | null;
  readonly discrepancies: ConflictDiscrepancyItem[];
  /** Quando `exact_match` ou `layer2_one_sided_pending`, indica qual lado preencheu os campos opcionais de Layer 2. */
  readonly mergedMotmPlayerId: string | null;
  readonly mergedTechnicalStats: JsonObject | null;
  readonly mergedEvents: readonly ProposedMatchEventInput[];
  readonly mergedAppearances: readonly ProposedPlayerAppearanceInput[] | null;
}

function multisetFromKeys(keys: readonly string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const k of keys) {
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}

function areMultisetsEqual(
  a: ReadonlyMap<string, number>,
  b: ReadonlyMap<string, number>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a.entries()) {
    if (b.get(k) !== v) return false;
  }
  return true;
}

function canonicalizeTechnicalStats(stats: JsonObject | null): string | null {
  if (!stats) return null;
  const entries = Object.entries(stats)
    .filter(([, v]) => v !== null && v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (entries.length === 0) return null;
  return JSON.stringify(entries);
}

function canonicalizeAppearances(
  appearances: readonly ProposedPlayerAppearanceInput[] | null,
): string | null {
  if (!appearances || appearances.length === 0) return null;
  const normalized = appearances
    .map((a) => ({
      clubId: a.clubId,
      playerId: a.playerId,
      isStarter: a.isStarter,
      participated: a.participated,
      isGoalkeeperAppearance: a.isGoalkeeperAppearance === true,
      rating: a.rating ?? null,
      isMotm: a.isMotm === true,
    }))
    .sort((x, y) =>
      x.playerId < y.playerId ? -1 : x.playerId > y.playerId ? 1 : 0,
    );
  return JSON.stringify(normalized);
}

/**
 * Regra: MAT-RPT-01 (A09 Decisão #1, A18-03)
 * Comparação formal de duas súmulas em 3 camadas:
 * - **Layer 1 (Oficiais conforme `resultDetailLevel`)**: placar, pênaltis, pedido de W.O.,
 *   autores de `goal`, contagem de `own_goal` por clube beneficiado, cartões por `(clubId, playerId, type)`
 *   (nunca contagem bruta!), e notas/participação quando `playerRatingsMode === 'required'`.
 * - **Layer 2 (Opcionais ranqueáveis)**: assistências (`relatedPlayerId`), `motmPlayerId`,
 *   autor nominal (`playerId`) de `own_goal`, `technicalStatsJson`, e notas/participação quando
 *   `playerRatingsMode === 'optional'`.
 *   - Iguais ou ambos vazios → `exact_match`.
 *   - Apenas 1 lado preencheu (outro vazio) → `layer2_one_sided_pending` (mantém pendente em `autoApprovalHours`).
 *   - Ambos preencheram com divergência → `conflict_layer2`.
 * - **Layer 3 (Cosméticos)**: minutos, `goalStyle`, `note` → ignorados na comparação (prevalece a 1ª súmula).
 */
export function compareMatchReportsThreeLayers(params: {
  readonly policy: FullMatchPolicy;
  readonly primary: MatchReport;
  readonly secondary: MatchReport;
}): MatchComparisonResult {
  const { policy, primary, secondary } = params;
  const discrepancies: ConflictDiscrepancyItem[] = [];

  // =========================================================================
  // LAYER 1 — Dados Oficiais
  // =========================================================================
  if (
    primary.isWalkoverRequest !== secondary.isWalkoverRequest ||
    primary.walkoverWinnerSide !== secondary.walkoverWinnerSide
  ) {
    discrepancies.push({
      layer: 'layer1',
      field: 'walkover',
      summary: 'Divergência sobre solicitação de W.O. entre as duas súmulas.',
    });
  }

  if (
    primary.homeScore !== secondary.homeScore ||
    primary.awayScore !== secondary.awayScore
  ) {
    discrepancies.push({
      layer: 'layer1',
      field: 'score',
      summary: `Placar divergente: ${primary.homeScore}×${primary.awayScore} vs ${secondary.homeScore}×${secondary.awayScore}.`,
    });
  }

  if (
    primary.penaltiesHome !== secondary.penaltiesHome ||
    primary.penaltiesAway !== secondary.penaltiesAway
  ) {
    discrepancies.push({
      layer: 'layer1',
      field: 'penalties',
      summary: 'Placar da disputa de pênaltis divergente.',
    });
  }

  const collectScorers =
    policy.resultDetailLevel === 'full_with_cards' ||
    policy.resultDetailLevel === 'score_and_scorers';
  const collectCards = policy.resultDetailLevel === 'full_with_cards';

  if (collectScorers) {
    const pGoals = multisetFromKeys(
      primary.proposedEvents
        .filter((e) => e.type === 'goal')
        .map((e) => `${e.clubId}:${e.playerId ?? ''}`),
    );
    const sGoals = multisetFromKeys(
      secondary.proposedEvents
        .filter((e) => e.type === 'goal')
        .map((e) => `${e.clubId}:${e.playerId ?? ''}`),
    );
    if (!areMultisetsEqual(pGoals, sGoals)) {
      discrepancies.push({
        layer: 'layer1',
        field: 'goalScorers',
        summary: 'Autores dos gols divergentes entre as súmulas.',
      });
    }

    // Em Layer 1, compara contagem de gols contra por clube beneficiado; o autor nominal fica na Layer 2
    const pOgCount = multisetFromKeys(
      primary.proposedEvents
        .filter((e) => e.type === 'own_goal')
        .map((e) => e.clubId),
    );
    const sOgCount = multisetFromKeys(
      secondary.proposedEvents
        .filter((e) => e.type === 'own_goal')
        .map((e) => e.clubId),
    );
    if (!areMultisetsEqual(pOgCount, sOgCount)) {
      discrepancies.push({
        layer: 'layer1',
        field: 'ownGoalsCount',
        summary: 'Quantidade de gols contra divergente entre as súmulas.',
      });
    }
  }

  if (collectCards) {
    // Regra: A18-03 — cartões comparados estritamente por (clubId, playerId, type), nunca contagem bruta
    const pCards = multisetFromKeys(
      primary.proposedEvents
        .filter(
          (e) =>
            e.type === 'yellow' ||
            e.type === 'second_yellow' ||
            e.type === 'red',
        )
        .map((e) => `${e.clubId}:${e.playerId ?? ''}:${e.type}`),
    );
    const sCards = multisetFromKeys(
      secondary.proposedEvents
        .filter(
          (e) =>
            e.type === 'yellow' ||
            e.type === 'second_yellow' ||
            e.type === 'red',
        )
        .map((e) => `${e.clubId}:${e.playerId ?? ''}:${e.type}`),
    );
    if (!areMultisetsEqual(pCards, sCards)) {
      discrepancies.push({
        layer: 'layer1',
        field: 'cards',
        summary:
          'Cartões disciplinares (atleta ou tipo de cartão) divergentes entre as súmulas.',
      });
    }
  }

  if (policy.playerRatingsMode === 'required') {
    const pApp = canonicalizeAppearances(primary.proposedAppearances);
    const sApp = canonicalizeAppearances(secondary.proposedAppearances);
    if (pApp !== sApp) {
      discrepancies.push({
        layer: 'layer1',
        field: 'appearances',
        summary: 'Notas individuais / participação obrigatórias divergentes.',
      });
    }
  }

  if (discrepancies.length > 0) {
    return {
      verdict: 'conflict_layer1',
      conflictScope: 'layer1',
      discrepancies,
      mergedMotmPlayerId: primary.motmPlayerId,
      mergedTechnicalStats: primary.technicalStatsJson,
      mergedEvents: primary.proposedEvents,
      mergedAppearances: primary.proposedAppearances,
    };
  }

  // =========================================================================
  // LAYER 2 — Opcionais Ranqueáveis
  // =========================================================================
  let hasOneSidedLayer2 = false;
  let mergedMotmPlayerId = primary.motmPlayerId;
  let mergedTechnicalStats = primary.technicalStatsJson;
  let mergedAppearances = primary.proposedAppearances;
  let mergedEvents: ProposedMatchEventInput[] = [...primary.proposedEvents];

  // 2a. Assistências (apenas em full_with_cards)
  if (collectCards) {
    const pAssists = multisetFromKeys(
      primary.proposedEvents
        .filter((e) => e.type === 'goal' && e.relatedPlayerId)
        .map((e) => `${e.clubId}:${e.playerId ?? ''}:${e.relatedPlayerId}`),
    );
    const sAssists = multisetFromKeys(
      secondary.proposedEvents
        .filter((e) => e.type === 'goal' && e.relatedPlayerId)
        .map((e) => `${e.clubId}:${e.playerId ?? ''}:${e.relatedPlayerId}`),
    );
    if (pAssists.size === 0 && sAssists.size > 0) {
      hasOneSidedLayer2 = true;
      // Adota as assistências da súmula secundária preservando eventos base da primária
      mergedEvents = mergeOneSidedAssists(
        mergedEvents,
        secondary.proposedEvents,
      );
    } else if (pAssists.size > 0 && sAssists.size === 0) {
      hasOneSidedLayer2 = true;
    } else if (!areMultisetsEqual(pAssists, sAssists)) {
      discrepancies.push({
        layer: 'layer2',
        field: 'assists',
        summary: 'Assistências informadas divergem entre as duas súmulas.',
      });
    }
  }

  // 2b. Autor nominal de gol contra (`own_goal.playerId`)
  if (collectScorers) {
    const pOgNamed = multisetFromKeys(
      primary.proposedEvents
        .filter((e) => e.type === 'own_goal' && e.playerId !== null)
        .map((e) => `${e.clubId}:${e.playerId}`),
    );
    const sOgNamed = multisetFromKeys(
      secondary.proposedEvents
        .filter((e) => e.type === 'own_goal' && e.playerId !== null)
        .map((e) => `${e.clubId}:${e.playerId}`),
    );
    if (pOgNamed.size === 0 && sOgNamed.size > 0) {
      hasOneSidedLayer2 = true;
      mergedEvents = mergeOneSidedOwnGoalAuthors(
        mergedEvents,
        secondary.proposedEvents,
      );
    } else if (pOgNamed.size > 0 && sOgNamed.size === 0) {
      hasOneSidedLayer2 = true;
    } else if (!areMultisetsEqual(pOgNamed, sOgNamed)) {
      discrepancies.push({
        layer: 'layer2',
        field: 'ownGoalAuthor',
        summary: 'Autor nominal do gol contra diverge entre as duas súmulas.',
      });
    }
  }

  // 2c. MOTM (`motmPlayerId`)
  if (collectCards) {
    if (primary.motmPlayerId === null && secondary.motmPlayerId !== null) {
      hasOneSidedLayer2 = true;
      mergedMotmPlayerId = secondary.motmPlayerId;
    } else if (
      primary.motmPlayerId !== null &&
      secondary.motmPlayerId === null
    ) {
      hasOneSidedLayer2 = true;
    } else if (primary.motmPlayerId !== secondary.motmPlayerId) {
      discrepancies.push({
        layer: 'layer2',
        field: 'motmPlayerId',
        summary: 'Jogador escolhido como Melhor em Campo (MOTM) diverge.',
      });
    }
  }

  // 2d. Estatísticas técnicas (`technicalStatsJson`)
  if (policy.technicalStatsEnabled) {
    const pStats = canonicalizeTechnicalStats(primary.technicalStatsJson);
    const sStats = canonicalizeTechnicalStats(secondary.technicalStatsJson);
    if (pStats === null && sStats !== null) {
      hasOneSidedLayer2 = true;
      mergedTechnicalStats = secondary.technicalStatsJson;
    } else if (pStats !== null && sStats === null) {
      hasOneSidedLayer2 = true;
    } else if (pStats !== sStats) {
      discrepancies.push({
        layer: 'layer2',
        field: 'technicalStats',
        summary: 'Estatísticas técnicas opcionais divergem entre as súmulas.',
      });
    }
  }

  // 2e. Notas/participação quando opcionais (`playerRatingsMode === 'optional'`)
  if (policy.playerRatingsMode === 'optional') {
    const pApp = canonicalizeAppearances(primary.proposedAppearances);
    const sApp = canonicalizeAppearances(secondary.proposedAppearances);
    if (pApp === null && sApp !== null) {
      hasOneSidedLayer2 = true;
      mergedAppearances = secondary.proposedAppearances;
    } else if (pApp !== null && sApp === null) {
      hasOneSidedLayer2 = true;
    } else if (pApp !== sApp) {
      discrepancies.push({
        layer: 'layer2',
        field: 'appearances',
        summary:
          'Notas individuais e participação opcionais divergem entre as súmulas.',
      });
    }
  }

  if (discrepancies.length > 0) {
    return {
      verdict: 'conflict_layer2',
      conflictScope: 'layer2',
      discrepancies,
      mergedMotmPlayerId: primary.motmPlayerId,
      mergedTechnicalStats: primary.technicalStatsJson,
      mergedEvents: primary.proposedEvents,
      mergedAppearances: primary.proposedAppearances,
    };
  }

  if (hasOneSidedLayer2) {
    return {
      verdict: 'layer2_one_sided_pending',
      conflictScope: null,
      discrepancies: [],
      mergedMotmPlayerId,
      mergedTechnicalStats,
      mergedEvents,
      mergedAppearances,
    };
  }

  return {
    verdict: 'exact_match',
    conflictScope: null,
    discrepancies: [],
    mergedMotmPlayerId,
    mergedTechnicalStats,
    mergedEvents,
    mergedAppearances,
  };
}

function mergeOneSidedAssists(
  baseEvents: readonly ProposedMatchEventInput[],
  donorEvents: readonly ProposedMatchEventInput[],
): ProposedMatchEventInput[] {
  const donorAssistsByKey = new Map<string, string[]>();
  for (const ev of donorEvents) {
    if (ev.type === 'goal' && ev.relatedPlayerId) {
      const key = `${ev.clubId}:${ev.playerId ?? ''}`;
      const queue = donorAssistsByKey.get(key) ?? [];
      queue.push(ev.relatedPlayerId);
      donorAssistsByKey.set(key, queue);
    }
  }
  return baseEvents.map((ev) => {
    if (ev.type !== 'goal' || ev.relatedPlayerId) return ev;
    const key = `${ev.clubId}:${ev.playerId ?? ''}`;
    const queue = donorAssistsByKey.get(key);
    if (!queue || queue.length === 0) return ev;
    const assistId = queue.shift() ?? null;
    if (assistId === ev.playerId || ev.goalStyle === 'penalty') return ev;
    return { ...ev, relatedPlayerId: assistId };
  });
}

function mergeOneSidedOwnGoalAuthors(
  baseEvents: readonly ProposedMatchEventInput[],
  donorEvents: readonly ProposedMatchEventInput[],
): ProposedMatchEventInput[] {
  const donorAuthorsByClub = new Map<string, string[]>();
  for (const ev of donorEvents) {
    if (ev.type === 'own_goal' && ev.playerId) {
      const queue = donorAuthorsByClub.get(ev.clubId) ?? [];
      queue.push(ev.playerId);
      donorAuthorsByClub.set(ev.clubId, queue);
    }
  }
  return baseEvents.map((ev) => {
    if (ev.type !== 'own_goal' || ev.playerId !== null) return ev;
    const queue = donorAuthorsByClub.get(ev.clubId);
    if (!queue || queue.length === 0) return ev;
    return { ...ev, playerId: queue.shift() ?? null };
  });
}

/**
 * Regra: MAT-RPT-01 — Valida se um complemento submetido por Técnico B no fluxo
 * "Confirmar e complementar" (1x) alterou algum campo oficial (Layer 1) ou apenas
 * complementou campos opcionais (Layer 2) que estavam vazios na súmula primária.
 */
export function applyLayer2ComplementToPrimaryReport(params: {
  readonly policy: FullMatchPolicy;
  readonly primary: MatchReport;
  readonly complement: {
    readonly events?: readonly ProposedMatchEventInput[];
    readonly appearances?: readonly ProposedPlayerAppearanceInput[] | null;
    readonly motmPlayerId?: string | null;
    readonly technicalStatsJson?: JsonObject | null;
  };
}): {
  readonly ok: boolean;
  readonly errorMessage?: string;
  readonly complementedFields: string[];
  readonly mergedEvents: ProposedMatchEventInput[];
  readonly mergedAppearances: readonly ProposedPlayerAppearanceInput[] | null;
  readonly mergedMotmPlayerId: string | null;
  readonly mergedTechnicalStats: JsonObject | null;
} {
  const { policy, primary, complement } = params;
  const complementedFields: string[] = [];
  let mergedEvents: ProposedMatchEventInput[] = [...primary.proposedEvents];
  let mergedAppearances = primary.proposedAppearances;
  let mergedMotmPlayerId = primary.motmPlayerId;
  let mergedTechnicalStats = primary.technicalStatsJson;

  // Assistências e autor nominal de gol contra (somente preenchendo vazios, preservando Layer 1)
  if (complement.events && complement.events.length > 0) {
    const hasPrimaryAssists = primary.proposedEvents.some(
      (e) => e.type === 'goal' && Boolean(e.relatedPlayerId),
    );
    const hasComplementAssists = complement.events.some(
      (e) => e.type === 'goal' && Boolean(e.relatedPlayerId),
    );
    if (hasComplementAssists) {
      if (policy.resultDetailLevel !== 'full_with_cards') {
        return {
          ok: false,
          errorMessage: 'Assistências não são coletadas neste nível de súmula.',
          complementedFields,
          mergedEvents,
          mergedAppearances,
          mergedMotmPlayerId,
          mergedTechnicalStats,
        };
      }
      if (hasPrimaryAssists) {
        return {
          ok: false,
          errorMessage:
            'Assistências já foram informadas na súmula original. Para divergir, abra conflito.',
          complementedFields,
          mergedEvents,
          mergedAppearances,
          mergedMotmPlayerId,
          mergedTechnicalStats,
        };
      }
      const nextEvents = mergeOneSidedAssists(mergedEvents, complement.events);
      const addedAssistCount = nextEvents.filter(
        (e, i) => e.relatedPlayerId !== mergedEvents[i]?.relatedPlayerId,
      ).length;
      if (addedAssistCount === 0) {
        return {
          ok: false,
          errorMessage:
            'Nenhuma assistência válida e elegível (gols normais/falta sem auto-assistência) foi aplicada no complemento.',
          complementedFields,
          mergedEvents,
          mergedAppearances,
          mergedMotmPlayerId,
          mergedTechnicalStats,
        };
      }
      mergedEvents = nextEvents;
      complementedFields.push('assists');
    }

    const hasUnidentifiedOwnGoal = primary.proposedEvents.some(
      (e) => e.type === 'own_goal' && e.playerId === null,
    );
    const hasComplementOwnGoalAuthors = complement.events.some(
      (e) => e.type === 'own_goal' && e.playerId !== null,
    );
    if (hasComplementOwnGoalAuthors) {
      if (!hasUnidentifiedOwnGoal) {
        return {
          ok: false,
          errorMessage:
            'Não há gol contra sem autor identificado para complementar.',
          complementedFields,
          mergedEvents,
          mergedAppearances,
          mergedMotmPlayerId,
          mergedTechnicalStats,
        };
      }
      const nextEvents = mergeOneSidedOwnGoalAuthors(
        mergedEvents,
        complement.events,
      );
      const addedOwnGoalAuthorCount = nextEvents.filter(
        (e, i) =>
          e.type === 'own_goal' && e.playerId !== mergedEvents[i]?.playerId,
      ).length;
      if (addedOwnGoalAuthorCount === 0) {
        return {
          ok: false,
          errorMessage:
            'Nenhum autor nominal de gol contra válido foi aplicado no complemento.',
          complementedFields,
          mergedEvents,
          mergedAppearances,
          mergedMotmPlayerId,
          mergedTechnicalStats,
        };
      }
      mergedEvents = nextEvents;
      complementedFields.push('ownGoalAuthor');
    }
  }

  // MOTM
  if (complement.motmPlayerId) {
    if (policy.resultDetailLevel !== 'full_with_cards') {
      return {
        ok: false,
        errorMessage: 'MOTM não é coletado neste nível de súmula.',
        complementedFields,
        mergedEvents,
        mergedAppearances,
        mergedMotmPlayerId,
        mergedTechnicalStats,
      };
    }
    if (primary.motmPlayerId !== null) {
      return {
        ok: false,
        errorMessage:
          'O MOTM já foi preenchido na súmula original. Para divergir, abra conflito.',
        complementedFields,
        mergedEvents,
        mergedAppearances,
        mergedMotmPlayerId,
        mergedTechnicalStats,
      };
    }
    mergedMotmPlayerId = complement.motmPlayerId;
    complementedFields.push('motmPlayerId');
  }

  // Estatísticas técnicas
  if (
    complement.technicalStatsJson &&
    canonicalizeTechnicalStats(complement.technicalStatsJson) !== null
  ) {
    if (!policy.technicalStatsEnabled) {
      return {
        ok: false,
        errorMessage:
          'Estatísticas técnicas extras estão desativadas nesta federação.',
        complementedFields,
        mergedEvents,
        mergedAppearances,
        mergedMotmPlayerId,
        mergedTechnicalStats,
      };
    }
    if (canonicalizeTechnicalStats(primary.technicalStatsJson) !== null) {
      return {
        ok: false,
        errorMessage:
          'Estatísticas técnicas já foram informadas na súmula original. Para divergir, abra conflito.',
        complementedFields,
        mergedEvents,
        mergedAppearances,
        mergedMotmPlayerId,
        mergedTechnicalStats,
      };
    }
    mergedTechnicalStats = complement.technicalStatsJson;
    complementedFields.push('technicalStats');
  }

  // Notas / participação opcionais
  if (complement.appearances && complement.appearances.length > 0) {
    if (policy.playerRatingsMode !== 'optional') {
      return {
        ok: false,
        errorMessage:
          'Notas e participação só podem ser complementadas quando configuradas como opcionais.',
        complementedFields,
        mergedEvents,
        mergedAppearances,
        mergedMotmPlayerId,
        mergedTechnicalStats,
      };
    }
    if (canonicalizeAppearances(primary.proposedAppearances) !== null) {
      return {
        ok: false,
        errorMessage:
          'Notas individuais já foram preenchidas na súmula original. Para divergir, abra conflito.',
        complementedFields,
        mergedEvents,
        mergedAppearances,
        mergedMotmPlayerId,
        mergedTechnicalStats,
      };
    }
    mergedAppearances = complement.appearances;
    complementedFields.push('appearances');
  }

  if (complementedFields.length === 0) {
    return {
      ok: false,
      errorMessage: 'Nenhum campo opcional novo foi informado no complemento.',
      complementedFields,
      mergedEvents,
      mergedAppearances,
      mergedMotmPlayerId,
      mergedTechnicalStats,
    };
  }

  return {
    ok: true,
    complementedFields,
    mergedEvents,
    mergedAppearances,
    mergedMotmPlayerId,
    mergedTechnicalStats,
  };
}
