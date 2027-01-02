import { Injectable } from '@nestjs/common';
import {
  DEFAULT_CLASSIFICATION_TIEBREAKERS,
  MAX_CLUBS,
  MAX_CUPS,
  MAX_DIVISIONS,
  MAX_ROUND_DURATION_DAYS,
  MIN_CLUBS,
  MIN_ROUND_DURATION_DAYS,
  MISSING_ORIGIN_CONTINGENCIES,
  ROUND_DATE_MODELS,
  START_TRIGGERS,
  WEEKDAYS,
  calculateCupStage1TotalRounds,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  calculateLeagueTotalRounds,
  evaluateCupMissingOrigins,
  isSingleCycleCompetition,
  isStrictUtcIsoDateTime,
  validateCompetitionsDag,
  type CupFormat,
  type CupMissingOriginsEvaluation,
  type CupSeedingMode,
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
  type LeagueFormat,
  type LeagueMatchFormat,
  type MissingOriginContingency,
  type RoundDateModel,
  type StartTrigger,
  type Weekday,
} from '@repo/contracts';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  CupCategory,
  QualificationEntryStage,
  QualificationSourceType,
} from 'src/modules/competition/domain/enums/competition.enum';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  compileCupStages,
  compileLeagueStages,
  resolveQualificationTargetStageOrder,
} from 'src/modules/competition/domain/services/competition-stage-compiler';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';

const VALID_START_TRIGGERS = new Set<string>(START_TRIGGERS);
const VALID_ROUND_DATE_MODELS = new Set<string>(ROUND_DATE_MODELS);
const VALID_WEEKDAYS = new Set<string>(WEEKDAYS);
const VALID_MISSING_ORIGIN_CONTINGENCIES = new Set<string>(
  MISSING_ORIGIN_CONTINGENCIES,
);

export interface ProvisionScheduleConfigInput {
  startTrigger?: StartTrigger;
  startDateTime?: string | null;
  startReferenceCompetitionId?: string | null;
  startReferenceCompetitionIds?: readonly string[];
  startAfterRound?: number | null;
  roundDateModel?: RoundDateModel;
  roundDurationDays?: number | null;
  roundOpeningWeekdays?: readonly Weekday[];
  autoOpenNextRound?: boolean;
}

export interface ProvisionLeagueInput {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  clubIds?: readonly string[];
  color: string;
  leagueFormat: LeagueFormat;
  format: LeagueMatchFormat;
  alternateHomeAway?: boolean;
  knockoutQualifiers?: number;
  knockoutLegs?: KnockoutLegsFormat;
  knockoutFinalLegs?: KnockoutLegsFormat;
  knockoutTiebreak?: KnockoutTiebreakMode;
  knockoutAwayGoalsRule?: boolean;
  knockoutThirdPlaceMatch?: boolean;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  tiebreakers?: readonly string[];
  promotionSlots?: number;
  promotionDestinationId?: string;
  relegationSlots?: number;
  relegationDestinationId?: string;
  scheduleConfig?: ProvisionScheduleConfigInput;
}

export interface ProvisionCupQualificationInput {
  sourceType: QualificationSourceType;
  sourceCompetitionId?: string | null;
  positionFrom: number;
  slotsCount: number;
  entryStage: QualificationEntryStage;
  priority?: number;
}

export interface ProvisionCupInput {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  color: string;
  totalSlots: number;
  cupFormat: CupFormat;
  groupsCount?: number;
  advancePerGroup?: number;
  groupStageMatchFormat?: LeagueMatchFormat;
  leagueStageQualifiers?: number;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  knockoutLegs?: KnockoutLegsFormat;
  finalLegs?: KnockoutLegsFormat;
  knockoutTiebreak?: KnockoutTiebreakMode;
  awayGoalsRule?: boolean;
  seedingMode?: CupSeedingMode;
  thirdPlaceMatch?: boolean;
  tiebreakers?: readonly string[];
  missingOriginContingency?: MissingOriginContingency | null;
  qualificationRules?: ProvisionCupQualificationInput[];
  scheduleConfig?: ProvisionScheduleConfigInput;
}

export interface ProvisionedDivisionRef {
  id: string;
  tempId: string;
  divisionLevel: number;
  clubsCount: number;
}

export interface ProvisionSeasonCompetitionsResult {
  leaguesCount: number;
  cupsCount: number;
  divisions: ProvisionedDivisionRef[];
  competitionIdByTempId: Map<string, string>;
  seriesIdByTempId: Map<string, string>;
}

interface CompetitionMeta {
  tempId: string;
  kind: 'league' | 'cup';
  name: string;
  stage1TotalRounds: number | null;
}

function isEmptyRef(value: string | null | undefined): boolean {
  return !value || value === 'none' || value.trim().length === 0;
}

function validateAndNormalizeScheduleConfig(params: {
  competitionTempId: string;
  competitionName: string;
  totalCycles: number;
  raw?: ProvisionScheduleConfigInput;
  referenceNow: Date;
  metaByTempId: Map<string, CompetitionMeta>;
  competitionIdByTempId: Map<string, string>;
  seriesIdByTempId: Map<string, string>;
}): { normalized: JsonObject; scheduleDependencies: string[] } {
  const {
    competitionTempId,
    competitionName,
    totalCycles,
    raw,
    referenceNow,
    metaByTempId,
    competitionIdByTempId,
    seriesIdByTempId,
  } = params;

  const hasRaw = raw != null && Object.keys(raw).length > 0;
  const startTrigger: string = hasRaw
    ? (raw.startTrigger ?? 'manual')
    : 'manual';
  const roundDateModel: string = hasRaw
    ? (raw.roundDateModel ?? 'none')
    : 'none';
  const autoOpenNextRound = hasRaw ? (raw.autoOpenNextRound ?? false) : false;

  if (!VALID_START_TRIGGERS.has(startTrigger)) {
    throw new DomainError(
      `Gatilho de início inválido "${startTrigger}" em "${competitionName}".`,
      { code: 'INVALID_COMPETITION_SCHEDULE' },
    );
  }

  if (!VALID_ROUND_DATE_MODELS.has(roundDateModel)) {
    throw new DomainError(
      `Modelo de datas de rodadas inválido "${roundDateModel}" em "${competitionName}".`,
      { code: 'INVALID_COMPETITION_SCHEDULE' },
    );
  }

  const normalized: JsonObject = {
    startTrigger,
    roundDateModel,
    autoOpenNextRound: false,
  };
  const scheduleDependencies: string[] = [];

  // Regra: CMP-CAL-02, PLT-TIM-01 (A07-01, A07-02, A07-03, A07-06, A07-07)
  if (startTrigger === 'date') {
    const startDateTime = raw?.startDateTime?.trim() ?? '';
    if (!isStrictUtcIsoDateTime(startDateTime)) {
      throw new DomainError(
        `startDateTime deve ser uma data/hora ISO-8601 UTC ("Z") válida em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    if (Date.parse(startDateTime) < referenceNow.getTime()) {
      throw new DomainError(
        `A data de início (${startDateTime}) em "${competitionName}" não pode estar no passado.`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    normalized['startDateTime'] = startDateTime;
  } else if (startTrigger === 'after_round') {
    const refTempId = raw?.startReferenceCompetitionId?.trim() ?? '';
    if (isEmptyRef(refTempId)) {
      throw new DomainError(
        `startReferenceCompetitionId é obrigatório para startTrigger "after_round" em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_REFERENCE' },
      );
    }
    if (refTempId === competitionTempId) {
      throw new DomainError(
        `A competição "${competitionName}" não pode aguardar uma rodada de si mesma.`,
        { code: 'COMPETITION_DEPENDENCY_CYCLE' },
      );
    }
    const refMeta = metaByTempId.get(refTempId);
    const resolvedCompId = competitionIdByTempId.get(refTempId);
    const resolvedSeriesId = seriesIdByTempId.get(refTempId);
    if (!refMeta || !resolvedCompId || !resolvedSeriesId) {
      throw new DomainError(
        `Competição de referência "${refTempId}" inexistente no calendário de "${competitionName}".`,
        { code: 'INVALID_COMPETITION_REFERENCE' },
      );
    }
    if (refMeta.stage1TotalRounds === null) {
      throw new DomainError(
        `A competição "${refMeta.name}" não possui fase por rodadas e não pode ser usada em startTrigger "after_round" de "${competitionName}".`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    const maxAllowedRound = refMeta.stage1TotalRounds - 1;
    if (maxAllowedRound < 1) {
      throw new DomainError(
        `A competição "${refMeta.name}" possui apenas 1 rodada e não suporta startTrigger "after_round" em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    const startAfterRound = raw?.startAfterRound;
    if (
      typeof startAfterRound !== 'number' ||
      !Number.isInteger(startAfterRound) ||
      startAfterRound < 1 ||
      startAfterRound > maxAllowedRound
    ) {
      throw new DomainError(
        `startAfterRound em "${competitionName}" deve ser inteiro entre 1 e ${maxAllowedRound} (total de rodadas da referência "${refMeta.name}": ${refMeta.stage1TotalRounds}).`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    normalized['startReferenceCompetitionId'] = resolvedCompId;
    normalized['startReferenceSeriesId'] = resolvedSeriesId;
    normalized['startAfterRound'] = startAfterRound;
    scheduleDependencies.push(refTempId);
  } else if (startTrigger === 'after_competition') {
    const rawRefs: readonly string[] = raw?.startReferenceCompetitionIds ?? [];
    if (rawRefs.length === 0) {
      throw new DomainError(
        `startReferenceCompetitionIds deve conter ao menos 1 competição de referência em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_REFERENCE' },
      );
    }
    const seen = new Set<string>();
    const resolvedCompIds: string[] = [];
    const resolvedSeriesIds: string[] = [];
    for (const rawRef of rawRefs) {
      const refTempId = rawRef.trim();
      if (isEmptyRef(refTempId)) {
        throw new DomainError(
          `Referência vazia em startReferenceCompetitionIds de "${competitionName}".`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }
      if (refTempId === competitionTempId) {
        throw new DomainError(
          `A competição "${competitionName}" não pode aguardar o término de si mesma.`,
          { code: 'COMPETITION_DEPENDENCY_CYCLE' },
        );
      }
      if (seen.has(refTempId)) {
        throw new DomainError(
          `Competição de referência duplicada "${refTempId}" em startReferenceCompetitionIds de "${competitionName}".`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }
      const resolvedCompId = competitionIdByTempId.get(refTempId);
      const resolvedSeriesId = seriesIdByTempId.get(refTempId);
      if (!resolvedCompId || !resolvedSeriesId) {
        throw new DomainError(
          `Competição de referência "${refTempId}" inexistente em startReferenceCompetitionIds de "${competitionName}".`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }
      seen.add(refTempId);
      resolvedCompIds.push(resolvedCompId);
      resolvedSeriesIds.push(resolvedSeriesId);
      scheduleDependencies.push(refTempId);
    }
    normalized['startReferenceCompetitionIds'] = resolvedCompIds;
    normalized['startReferenceSeriesIds'] = resolvedSeriesIds;
  }

  // Regra: CMP-CAL-02 (7C-2) — competição de jogo/ciclo único proíbe recurrent e autoOpenNextRound = true
  const isSingleCycle = isSingleCycleCompetition(totalCycles);
  if (isSingleCycle && roundDateModel === 'recurrent') {
    throw new DomainError(
      `Competições de jogo/ciclo único ("${competitionName}") não suportam roundDateModel "recurrent" (use "fixed", "manual" ou "none").`,
      { code: 'INVALID_COMPETITION_SCHEDULE' },
    );
  }
  if (isSingleCycle && autoOpenNextRound === true) {
    throw new DomainError(
      `autoOpenNextRound não pode ser habilitado em competições de jogo/ciclo único ("${competitionName}").`,
      { code: 'INVALID_COMPETITION_SCHEDULE' },
    );
  }

  if (roundDateModel === 'fixed') {
    const duration = raw?.roundDurationDays;
    if (
      typeof duration !== 'number' ||
      !Number.isInteger(duration) ||
      duration < MIN_ROUND_DURATION_DAYS ||
      duration > MAX_ROUND_DURATION_DAYS
    ) {
      throw new DomainError(
        `roundDurationDays deve ser inteiro entre ${MIN_ROUND_DURATION_DAYS} e ${MAX_ROUND_DURATION_DAYS} em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    normalized['roundDurationDays'] = duration;
    normalized['autoOpenNextRound'] = isSingleCycle
      ? false
      : Boolean(autoOpenNextRound);
  } else if (roundDateModel === 'recurrent') {
    const weekdays: readonly Weekday[] = raw?.roundOpeningWeekdays ?? [];
    if (weekdays.length === 0) {
      throw new DomainError(
        `roundOpeningWeekdays deve conter ao menos 1 dia da semana válido ("mon".."sun") em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    const uniqueDays = new Set<string>();
    for (const day of weekdays) {
      if (!VALID_WEEKDAYS.has(day) || uniqueDays.has(day)) {
        throw new DomainError(
          `Dia da semana inválido ou duplicado "${day}" em roundOpeningWeekdays de "${competitionName}".`,
          { code: 'INVALID_COMPETITION_SCHEDULE' },
        );
      }
      uniqueDays.add(day);
    }
    normalized['roundOpeningWeekdays'] = [...weekdays];
    normalized['autoOpenNextRound'] = Boolean(autoOpenNextRound);
  } else {
    // Regra: CMP-CAL-02 (A07-06) — manual e none travam autoOpenNextRound = false
    if (autoOpenNextRound === true) {
      throw new DomainError(
        `autoOpenNextRound não pode ser habilitado quando roundDateModel for "${roundDateModel}" em "${competitionName}".`,
        { code: 'INVALID_COMPETITION_SCHEDULE' },
      );
    }
    normalized['autoOpenNextRound'] = false;
  }

  return { normalized, scheduleDependencies };
}

@Injectable()
export class ProvisionSeasonCompetitionsUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly random: Random,
  ) {}

  async execute(params: {
    federationId: string;
    seasonId: string;
    leagues: ProvisionLeagueInput[];
    cups: ProvisionCupInput[];
    createdAt: Date;
  }): Promise<ProvisionSeasonCompetitionsResult> {
    // Regra: CMP-DIV-01, CMP-FMT-01 (A05-13/16, A06-16)
    if (params.leagues.length < 1 || params.leagues.length > MAX_DIVISIONS) {
      throw new DomainError(
        `A temporada deve possuir entre 1 e ${MAX_DIVISIONS} divisões/ligas.`,
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (params.cups.length > MAX_CUPS) {
      throw new DomainError(
        `A temporada suporta no máximo ${MAX_CUPS} copas.`,
        { code: 'INVALID_COMPETITION' },
      );
    }

    const competitionIdByTempId = new Map<string, string>();
    const seriesIdByTempId = new Map<string, string>();
    const leagueByTempId = new Map<string, ProvisionLeagueInput>();
    const cupByTempId = new Map<string, ProvisionCupInput>();
    const seenNames = new Set<string>();
    const seenAcronyms = new Set<string>();

    const registerCompetitionIdentity = (comp: {
      id: string;
      name: string;
      acronym: string;
    }) => {
      const tempId = comp.id.trim();
      if (!tempId || competitionIdByTempId.has(tempId)) {
        throw new DomainError(
          `Identificador temporário de competição ausente ou duplicado: "${comp.id}".`,
          { code: 'INVALID_COMPETITION' },
        );
      }
      const normName = comp.name.trim().toLowerCase();
      if (seenNames.has(normName)) {
        throw new DomainError(
          `Nome de competição duplicado na temporada: "${comp.name.trim()}".`,
          { code: 'INVALID_COMPETITION' },
        );
      }
      const normAcronym = comp.acronym.trim().toUpperCase();
      if (seenAcronyms.has(normAcronym)) {
        throw new DomainError(
          `Sigla de competição duplicada na temporada: "${normAcronym}".`,
          { code: 'INVALID_COMPETITION' },
        );
      }
      seenNames.add(normName);
      seenAcronyms.add(normAcronym);
      competitionIdByTempId.set(tempId, this.random.uuid());
      seriesIdByTempId.set(tempId, this.random.uuid());
    };

    // Valida divisionLevel único e contíguo 1..D + consistência de clubIds (todas ou nenhuma) + soma de clubes 2..140 (A05-09, CMP-DIV-01)
    const seenDivisionLevels = new Set<number>();
    const seenDivisionClubIds = new Set<string>();
    const hasAnyLeagueWithClubIds = params.leagues.some(
      (league) => league.clubIds !== undefined,
    );
    const hasAnyLeagueWithoutClubIds = params.leagues.some(
      (league) => league.clubIds === undefined,
    );
    if (hasAnyLeagueWithClubIds && hasAnyLeagueWithoutClubIds) {
      throw new DomainError(
        'A alocação explícita clubIds deve ser fornecida para todas as divisões ou omitida em todas.',
        { code: 'INVALID_COMPETITION' },
      );
    }
    let totalFederationClubs = 0;

    for (const league of params.leagues) {
      registerCompetitionIdentity(league);
      leagueByTempId.set(league.id.trim(), league);

      if (
        !Number.isInteger(league.divisionLevel) ||
        league.divisionLevel < 1 ||
        league.divisionLevel > MAX_DIVISIONS ||
        seenDivisionLevels.has(league.divisionLevel)
      ) {
        throw new DomainError(
          `divisionLevel inválido ou duplicado (${league.divisionLevel}) na liga "${league.name}".`,
          { code: 'INVALID_COMPETITION' },
        );
      }
      seenDivisionLevels.add(league.divisionLevel);

      if (league.clubIds !== undefined) {
        if (league.clubIds.length !== league.clubsCount) {
          throw new DomainError(
            `A lista clubIds (${league.clubIds.length}) da liga "${league.name}" deve corresponder exatamente a clubsCount (${league.clubsCount}).`,
            { code: 'INVALID_COMPETITION' },
          );
        }
        for (const rawClubId of league.clubIds) {
          const clubId = rawClubId.trim();
          if (!clubId || seenDivisionClubIds.has(clubId)) {
            throw new DomainError(
              `Clube "${rawClubId}" duplicado ou inválido na alocação de divisões.`,
              { code: 'INVALID_COMPETITION' },
            );
          }
          seenDivisionClubIds.add(clubId);
        }
      }

      totalFederationClubs += league.clubsCount;
    }

    const maxDivisionLevel = params.leagues.length;
    for (let level = 1; level <= maxDivisionLevel; level++) {
      if (!seenDivisionLevels.has(level)) {
        throw new DomainError(
          `Os níveis das divisões devem ser contíguos de 1 até ${maxDivisionLevel} (nível ${level} ausente).`,
          { code: 'INVALID_COMPETITION' },
        );
      }
    }

    if (totalFederationClubs < MIN_CLUBS || totalFederationClubs > MAX_CLUBS) {
      throw new DomainError(
        `O total de clubes distribuídos nas divisões (${totalFederationClubs}) deve estar entre ${MIN_CLUBS} e ${MAX_CLUBS}.`,
        { code: 'INVALID_COMPETITION' },
      );
    }

    for (const cup of params.cups) {
      registerCompetitionIdentity(cup);
      cupByTempId.set(cup.id.trim(), cup);
    }

    // Pré-valida regras de qualificação das copas para conhecer initialStageSlots/byeStageSlots e Stage 1 rounds
    const cupSlotBreakdown = new Map<
      string,
      { initialStageSlots: number; byeStageSlots: number; deps: string[] }
    >();
    const metaByTempId = new Map<string, CompetitionMeta>();

    for (const league of params.leagues) {
      const tempId = league.id.trim();
      metaByTempId.set(tempId, {
        tempId,
        kind: 'league',
        name: league.name.trim(),
        stage1TotalRounds: calculateLeagueTotalRounds(
          league.clubsCount,
          league.format,
        ),
      });
    }

    for (const cup of params.cups) {
      const cupTempId = cup.id.trim();

      // Regra: CMP-FMT-01, CMP-QLF-01 (A06-03/04/06/07/08)
      if (cup.totalSlots < MIN_CLUBS || cup.totalSlots > totalFederationClubs) {
        throw new DomainError(
          `A copa "${cup.name}" exige entre ${MIN_CLUBS} e ${totalFederationClubs} vagas (recebido: ${cup.totalSlots}).`,
          { code: 'INVALID_QUALIFICATION_RULE' },
        );
      }

      const rules = cup.qualificationRules ?? [];
      if (rules.length === 0) {
        throw new DomainError(
          `A copa "${cup.name}" deve possuir ao menos uma regra de classificação.`,
          { code: 'INVALID_QUALIFICATION_RULE' },
        );
      }

      const hasAllFederation = rules.some(
        (rule) => rule.sourceType === 'all_federation',
      );
      if (hasAllFederation && rules.length > 1) {
        throw new DomainError(
          `A origem "all_federation" não pode ser combinada com outras regras na copa "${cup.name}".`,
          { code: 'INVALID_QUALIFICATION_RULE' },
        );
      }

      let initialStageSlots = 0;
      let byeStageSlots = 0;
      const qualDeps: string[] = [];
      const leagueAllSources = new Set<string>();
      const leaguePositionsUsed = new Map<string, Set<number>>();
      const cupChampionSlotsUsed = new Map<string, Set<number>>();

      for (const rule of rules) {
        if (
          cup.cupFormat === 'knockout' &&
          rule.entryStage === 'knockout_bye'
        ) {
          throw new DomainError(
            `Entrada "knockout_bye" só é permitida em copas de 2 fases (inválida na copa "${cup.name}").`,
            { code: 'INVALID_QUALIFICATION_RULE' },
          );
        }

        if (rule.entryStage === 'knockout_bye') {
          byeStageSlots += rule.slotsCount;
        } else {
          initialStageSlots += rule.slotsCount;
        }

        if (rule.sourceType === 'all_federation') {
          if (!isEmptyRef(rule.sourceCompetitionId)) {
            throw new DomainError(
              `A regra "all_federation" na copa "${cup.name}" não deve informar sourceCompetitionId.`,
              { code: 'INVALID_QUALIFICATION_RULE' },
            );
          }
          if (
            rule.positionFrom !== 1 ||
            rule.slotsCount !== totalFederationClubs
          ) {
            throw new DomainError(
              `A regra "all_federation" na copa "${cup.name}" deve usar positionFrom = 1 e slotsCount igual ao total de clubes da federação (${totalFederationClubs}).`,
              { code: 'INVALID_QUALIFICATION_RULE' },
            );
          }
          continue;
        }

        if (rule.sourceType === 'manual_invite') {
          if (!isEmptyRef(rule.sourceCompetitionId)) {
            throw new DomainError(
              `A regra "manual_invite" na copa "${cup.name}" não deve informar sourceCompetitionId.`,
              { code: 'INVALID_QUALIFICATION_RULE' },
            );
          }
          if (
            rule.positionFrom !== 1 ||
            rule.slotsCount < 1 ||
            rule.slotsCount > totalFederationClubs
          ) {
            throw new DomainError(
              `A regra "manual_invite" na copa "${cup.name}" deve usar positionFrom = 1 e slotsCount entre 1 e ${totalFederationClubs}.`,
              { code: 'INVALID_QUALIFICATION_RULE' },
            );
          }
          continue;
        }

        const sourceTempId = rule.sourceCompetitionId?.trim() ?? '';
        if (isEmptyRef(sourceTempId)) {
          throw new DomainError(
            `Competição de origem obrigatória para "${rule.sourceType}" na copa "${cup.name}".`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        if (sourceTempId === cupTempId) {
          throw new DomainError(
            `A copa "${cup.name}" não pode se auto-referenciar em regra de classificação.`,
            { code: 'COMPETITION_DEPENDENCY_CYCLE' },
          );
        }

        if (
          rule.sourceType === 'league_all' ||
          rule.sourceType === 'league_positions'
        ) {
          const sourceLeague = leagueByTempId.get(sourceTempId);
          if (!sourceLeague) {
            throw new DomainError(
              `A regra "${rule.sourceType}" na copa "${cup.name}" deve apontar para uma liga válida (recebido: "${sourceTempId}").`,
              { code: 'INVALID_COMPETITION_REFERENCE' },
            );
          }

          if (rule.sourceType === 'league_all') {
            if (
              rule.positionFrom !== 1 ||
              rule.slotsCount !== sourceLeague.clubsCount
            ) {
              throw new DomainError(
                `A regra "league_all" na copa "${cup.name}" deve usar positionFrom = 1 e slotsCount igual ao total de clubes de "${sourceLeague.name}" (${sourceLeague.clubsCount}).`,
                { code: 'INVALID_QUALIFICATION_RULE' },
              );
            }
            if (
              leagueAllSources.has(sourceTempId) ||
              (leaguePositionsUsed.get(sourceTempId)?.size ?? 0) > 0
            ) {
              throw new DomainError(
                `Sobreposição estática detectada para a liga "${sourceLeague.name}" na copa "${cup.name}".`,
                { code: 'INVALID_QUALIFICATION_RULE' },
              );
            }
            leagueAllSources.add(sourceTempId);
          } else {
            const positionTo = rule.positionFrom + rule.slotsCount - 1;
            if (
              rule.positionFrom < 1 ||
              rule.slotsCount < 1 ||
              positionTo > sourceLeague.clubsCount
            ) {
              throw new DomainError(
                `Faixa de posições ${rule.positionFrom}..${positionTo} excede o total de clubes (${sourceLeague.clubsCount}) da liga "${sourceLeague.name}" na copa "${cup.name}".`,
                { code: 'INVALID_QUALIFICATION_RULE' },
              );
            }
            if (leagueAllSources.has(sourceTempId)) {
              throw new DomainError(
                `Sobreposição estática: a liga "${sourceLeague.name}" já está incluída por completo ("league_all") na copa "${cup.name}".`,
                { code: 'INVALID_QUALIFICATION_RULE' },
              );
            }
            const usedPositions =
              leaguePositionsUsed.get(sourceTempId) ?? new Set<number>();
            for (let pos = rule.positionFrom; pos <= positionTo; pos++) {
              if (usedPositions.has(pos)) {
                throw new DomainError(
                  `Sobreposição estática na posição ${pos}º da liga "${sourceLeague.name}" na copa "${cup.name}".`,
                  { code: 'INVALID_QUALIFICATION_RULE' },
                );
              }
              usedPositions.add(pos);
            }
            leaguePositionsUsed.set(sourceTempId, usedPositions);
            // Regra: CMP-QLF-02 (A06-02) — somente league_positions depende do resultado final da liga no DAG (league_all usa apenas composição estática)
            qualDeps.push(sourceTempId);
          }
          continue;
        }

        // cup_champion
        const sourceCup = cupByTempId.get(sourceTempId);
        if (!sourceCup) {
          throw new DomainError(
            `A regra "cup_champion" na copa "${cup.name}" deve apontar para uma copa válida (recebido: "${sourceTempId}").`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        if (
          rule.positionFrom !== 1 ||
          rule.slotsCount < 1 ||
          rule.slotsCount > 2
        ) {
          throw new DomainError(
            `A regra "cup_champion" na copa "${cup.name}" exige positionFrom = 1 e slotsCount 1 ou 2.`,
            { code: 'INVALID_QUALIFICATION_RULE' },
          );
        }
        const usedCupSlots =
          cupChampionSlotsUsed.get(sourceTempId) ?? new Set<number>();
        for (let slot = 1; slot <= rule.slotsCount; slot++) {
          if (usedCupSlots.has(slot)) {
            throw new DomainError(
              `Sobreposição estática de vagas da copa "${sourceCup.name}" na copa "${cup.name}".`,
              { code: 'INVALID_QUALIFICATION_RULE' },
            );
          }
          usedCupSlots.add(slot);
        }
        cupChampionSlotsUsed.set(sourceTempId, usedCupSlots);
        qualDeps.push(sourceTempId);
      }

      const allocatedSlots = initialStageSlots + byeStageSlots;
      if (allocatedSlots !== cup.totalSlots) {
        throw new DomainError(
          `A soma de vagas das regras de classificação (${allocatedSlots}) deve preencher exatamente as ${cup.totalSlots} vagas da copa "${cup.name}".`,
          { code: 'INVALID_QUALIFICATION_RULE' },
        );
      }

      cupSlotBreakdown.set(cupTempId, {
        initialStageSlots,
        byeStageSlots,
        deps: qualDeps,
      });

      const effectiveGroupsCount =
        cup.cupFormat === 'groups_knockout'
          ? (cup.groupsCount ?? 4)
          : cup.groupsCount;

      metaByTempId.set(cupTempId, {
        tempId: cupTempId,
        kind: 'cup',
        name: cup.name.trim(),
        stage1TotalRounds: calculateCupStage1TotalRounds({
          cupFormat: cup.cupFormat,
          initialStageSlots,
          groupsCount: effectiveGroupsCount,
          groupStageMatchFormat: cup.groupStageMatchFormat ?? 'round_trip',
        }),
      });
    }

    // Valida e normaliza scheduleConfig + coleta arestas para o validador DAG unificado
    const normalizedScheduleByTempId = new Map<string, JsonObject>();
    const dagNodes: Array<{ id: string; dependencies: string[] }> = [];

    for (const league of params.leagues) {
      const tempId = league.id.trim();
      const totalCycles = calculateLeagueTotalCycles({
        clubsCount: league.clubsCount,
        format: league.format,
        leagueFormat: league.leagueFormat,
        knockoutQualifiers: league.knockoutQualifiers,
        knockoutLegs: league.knockoutLegs,
        knockoutFinalLegs: league.knockoutFinalLegs,
      });
      const { normalized, scheduleDependencies } =
        validateAndNormalizeScheduleConfig({
          competitionTempId: tempId,
          competitionName: league.name.trim(),
          totalCycles,
          raw: league.scheduleConfig,
          referenceNow: params.createdAt,
          metaByTempId,
          competitionIdByTempId,
          seriesIdByTempId,
        });
      normalizedScheduleByTempId.set(tempId, normalized);
      dagNodes.push({ id: tempId, dependencies: scheduleDependencies });
    }

    for (const cup of params.cups) {
      const tempId = cup.id.trim();
      const breakdown = cupSlotBreakdown.get(tempId)!;
      const effectiveGroupsCount =
        cup.cupFormat === 'groups_knockout'
          ? (cup.groupsCount ?? 4)
          : cup.groupsCount;
      const totalCycles = calculateCupTotalCycles({
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
        initialStageSlots: breakdown.initialStageSlots,
        groupsCount: effectiveGroupsCount,
        advancePerGroup: cup.advancePerGroup,
        groupStageMatchFormat: cup.groupStageMatchFormat ?? 'round_trip',
        leagueStageQualifiers: cup.leagueStageQualifiers,
        byeSlots: breakdown.byeStageSlots,
        knockoutLegs: cup.knockoutLegs ?? 'two_legs',
        finalLegs: cup.finalLegs ?? 'single_leg',
      });
      const { normalized, scheduleDependencies } =
        validateAndNormalizeScheduleConfig({
          competitionTempId: tempId,
          competitionName: cup.name.trim(),
          totalCycles,
          raw: cup.scheduleConfig,
          referenceNow: params.createdAt,
          metaByTempId,
          competitionIdByTempId,
          seriesIdByTempId,
        });
      normalizedScheduleByTempId.set(tempId, normalized);
      const qualDeps = breakdown.deps;
      dagNodes.push({
        id: tempId,
        dependencies: Array.from(
          new Set([...qualDeps, ...scheduleDependencies]),
        ),
      });
    }

    // Regra: CMP-QLF-02 (A06-02) — bloqueia qualquer ciclo unificando qualificationRules + startTrigger
    const dagResult = validateCompetitionsDag(dagNodes);
    if (!dagResult.valid && dagResult.cycle) {
      const cycleLabels = dagResult.cycle.map(
        (id) => metaByTempId.get(id)?.name ?? id,
      );
      throw new DomainError(
        `Dependência cíclica detectada entre competições: ${cycleLabels.join(' → ')}.`,
        {
          code: 'COMPETITION_DEPENDENCY_CYCLE',
          details: { cycle: [...dagResult.cycle] },
        },
      );
    }

    // Regra: CMP-QLF-02 (A06-01, 7C-2) — avaliação de origens pendentes na T1 via função única (@repo/contracts):
    // exige contingência explícita (SKIP | MANUAL | RANDOM) quando há pendência, omite quando não há e
    // persiste Competition.status = 'skipped' quando effectiveSkippedInSeason1 === true (inclusive em cascata).
    const missingOriginsEvalByTempId = new Map<
      string,
      CupMissingOriginsEvaluation
    >();
    for (const cup of params.cups) {
      const tempId = cup.id.trim();
      if (
        cup.missingOriginContingency !== undefined &&
        cup.missingOriginContingency !== null &&
        !VALID_MISSING_ORIGIN_CONTINGENCIES.has(cup.missingOriginContingency)
      ) {
        throw new DomainError(
          `Contingência de origem ausente inválida "${String(cup.missingOriginContingency)}" em "${cup.name.trim()}".`,
          { code: 'INVALID_COMPETITION_SCHEDULE' },
        );
      }

      const missingOriginsEval = evaluateCupMissingOrigins(
        cup,
        params.leagues,
        params.cups,
      );
      missingOriginsEvalByTempId.set(tempId, missingOriginsEval);

      const normalizedSchedule = normalizedScheduleByTempId.get(tempId)!;
      if (missingOriginsEval.hasPendingOrigins) {
        if (
          cup.missingOriginContingency === undefined ||
          cup.missingOriginContingency === null
        ) {
          throw new DomainError(
            `A copa "${cup.name.trim()}" possui origens sem classificação encerrada na Temporada 1 e exige missingOriginContingency explícito ("SKIP", "MANUAL" ou "RANDOM").`,
            { code: 'INVALID_COMPETITION_SCHEDULE' },
          );
        }
        normalizedSchedule['missingOriginContingency'] =
          cup.missingOriginContingency;
      }
    }

    // Regra: CMP-QLF-02 (7C-2) — liga nunca pode aguardar via startTrigger uma copa pulada na T1
    for (const league of params.leagues) {
      const startTrigger = league.scheduleConfig?.startTrigger ?? 'manual';
      const triggerRefs: string[] = [];
      if (startTrigger === 'after_competition') {
        triggerRefs.push(
          ...(league.scheduleConfig?.startReferenceCompetitionIds ?? []),
        );
      } else if (
        startTrigger === 'after_round' &&
        league.scheduleConfig?.startReferenceCompetitionId
      ) {
        triggerRefs.push(league.scheduleConfig.startReferenceCompetitionId);
      }
      for (const rawRef of triggerRefs) {
        const refId = rawRef.trim();
        if (missingOriginsEvalByTempId.get(refId)?.effectiveSkippedInSeason1) {
          const refName = metaByTempId.get(refId)?.name ?? refId;
          throw new DomainError(
            `A liga "${league.name.trim()}" não pode depender no calendário da copa "${refName}", que será pulada ("SKIP") na Temporada 1.`,
            { code: 'INVALID_COMPETITION_SCHEDULE' },
          );
        }
      }
    }

    // Monta agregados e stages
    const seriesList: CompetitionSeries[] = [];
    const competitions: Competition[] = [];
    const stages: CompetitionStage[] = [];
    const qualificationRules: CompetitionQualificationRule[] = [];
    const divisions: ProvisionedDivisionRef[] = [];

    const sortedLeagues = [...params.leagues].sort(
      (a, b) => a.divisionLevel - b.divisionLevel,
    );

    for (const league of sortedLeagues) {
      const tempId = league.id.trim();
      const compId = competitionIdByTempId.get(tempId)!;
      const seriesId = seriesIdByTempId.get(tempId)!;
      const promotionSlots = league.promotionSlots ?? 0;
      const relegationSlots = league.relegationSlots ?? 0;

      // Regra: CMP-ZON-01 (A05-07) — extremos da pirâmide travados em 0 + coerência slots <-> destino hierárquico
      if (
        league.divisionLevel === 1 &&
        (promotionSlots > 0 || !isEmptyRef(league.promotionDestinationId))
      ) {
        throw new DomainError(
          `A 1ª divisão ("${league.name}") não pode possuir vagas ou destino de acesso.`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }

      if (
        league.divisionLevel === maxDivisionLevel &&
        (relegationSlots > 0 || !isEmptyRef(league.relegationDestinationId))
      ) {
        throw new DomainError(
          `A última divisão ("${league.name}") não pode possuir vagas ou destino de rebaixamento.`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }

      let promotionDestinationId: string | null = null;
      if (promotionSlots > 0) {
        if (isEmptyRef(league.promotionDestinationId)) {
          throw new DomainError(
            `Destino de acesso obrigatório na liga "${league.name}" quando promotionSlots > 0.`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        const destTempId = league.promotionDestinationId!.trim();
        const destLeague = leagueByTempId.get(destTempId);
        const resolved = competitionIdByTempId.get(destTempId);
        if (
          !destLeague ||
          !resolved ||
          destTempId === tempId ||
          destLeague.divisionLevel >= league.divisionLevel
        ) {
          throw new DomainError(
            `Destino de acesso hierarquicamente inválido "${league.promotionDestinationId}" na liga "${league.name}".`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        promotionDestinationId = resolved;
      } else if (!isEmptyRef(league.promotionDestinationId)) {
        throw new DomainError(
          `Destino de acesso preenchido com promotionSlots = 0 na liga "${league.name}".`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }

      let relegationDestinationId: string | null = null;
      if (relegationSlots > 0) {
        if (isEmptyRef(league.relegationDestinationId)) {
          throw new DomainError(
            `Destino de rebaixamento obrigatório na liga "${league.name}" quando relegationSlots > 0.`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        const destTempId = league.relegationDestinationId!.trim();
        const destLeague = leagueByTempId.get(destTempId);
        const resolved = competitionIdByTempId.get(destTempId);
        if (
          !destLeague ||
          !resolved ||
          destTempId === tempId ||
          destLeague.divisionLevel <= league.divisionLevel
        ) {
          throw new DomainError(
            `Destino de rebaixamento hierarquicamente inválido "${league.relegationDestinationId}" na liga "${league.name}".`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        relegationDestinationId = resolved;
      } else if (!isEmptyRef(league.relegationDestinationId)) {
        throw new DomainError(
          `Destino de rebaixamento preenchido com relegationSlots = 0 na liga "${league.name}".`,
          { code: 'INVALID_COMPETITION_REFERENCE' },
        );
      }

      // Regra: CMP-SER-01
      seriesList.push(
        new CompetitionSeries(
          {
            federationId: params.federationId,
            kind: 'league',
            name: league.name,
            acronym: league.acronym,
            color: league.color,
            divisionLevel: league.divisionLevel,
            createdAt: params.createdAt,
            updatedAt: params.createdAt,
          },
          seriesId,
        ),
      );

      const entity = new Competition(
        {
          federationId: params.federationId,
          seasonId: params.seasonId,
          seriesId,
          sourceClientId: tempId,
          kind: 'league',
          name: league.name,
          acronym: league.acronym,
          color: league.color,
          divisionLevel: league.divisionLevel,
          clubsCount: league.clubsCount,
          format: league.leagueFormat,
          scheduleConfig: normalizedScheduleByTempId.get(tempId) ?? {},
          promotionSlots,
          relegationSlots,
          promotionDestinationId,
          relegationDestinationId,
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        compId,
      );

      competitions.push(entity);
      divisions.push({
        id: entity.id,
        tempId,
        divisionLevel: league.divisionLevel,
        clubsCount: league.clubsCount,
      });

      const leagueStages = compileLeagueStages({
        federationId: params.federationId,
        competitionId: entity.id,
        clubsCount: league.clubsCount,
        leagueFormat: league.leagueFormat,
        matchFormat: league.format,
        alternateHomeAway: league.alternateHomeAway ?? true,
        pointsWin: league.pointsWin ?? 3,
        pointsDraw: league.pointsDraw ?? 1,
        pointsLoss: league.pointsLoss ?? 0,
        tiebreakers: league.tiebreakers ?? DEFAULT_CLASSIFICATION_TIEBREAKERS,
        knockoutQualifiers: league.knockoutQualifiers,
        knockoutLegs: league.knockoutLegs,
        knockoutFinalLegs: league.knockoutFinalLegs,
        knockoutTiebreak: league.knockoutTiebreak,
        knockoutAwayGoalsRule: league.knockoutAwayGoalsRule,
        knockoutThirdPlaceMatch: league.knockoutThirdPlaceMatch,
        createdAt: params.createdAt,
        generateId: () => this.random.uuid(),
      });
      stages.push(...leagueStages);
    }

    for (const cup of params.cups) {
      const tempId = cup.id.trim();
      const compId = competitionIdByTempId.get(tempId)!;
      const seriesId = seriesIdByTempId.get(tempId)!;
      const breakdown = cupSlotBreakdown.get(tempId)!;

      // Regra: CMP-SER-01
      seriesList.push(
        new CompetitionSeries(
          {
            federationId: params.federationId,
            kind: 'cup',
            category: cup.category,
            name: cup.name,
            acronym: cup.acronym,
            color: cup.color,
            createdAt: params.createdAt,
            updatedAt: params.createdAt,
          },
          seriesId,
        ),
      );

      const missingOriginsEval = missingOriginsEvalByTempId.get(tempId);
      const cupInitialStatus = missingOriginsEval?.effectiveSkippedInSeason1
        ? ('skipped' as const)
        : ('pending' as const);

      const entity = new Competition(
        {
          federationId: params.federationId,
          seasonId: params.seasonId,
          seriesId,
          sourceClientId: tempId,
          kind: 'cup',
          category: cup.category,
          name: cup.name,
          acronym: cup.acronym,
          color: cup.color,
          clubsCount: cup.totalSlots,
          format: cup.cupFormat,
          scheduleConfig: normalizedScheduleByTempId.get(tempId) ?? {},
          // Regra: CMP-QLF-02 (7C-2) — persiste status 'skipped' já no deploy quando pulada na T1
          status: cupInitialStatus,
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        compId,
      );
      competitions.push(entity);

      const cupStages = compileCupStages({
        federationId: params.federationId,
        competitionId: entity.id,
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
        initialStageSlots: breakdown.initialStageSlots,
        byeStageSlots: breakdown.byeStageSlots,
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        groupStageMatchFormat: cup.groupStageMatchFormat,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        pointsWin: cup.pointsWin,
        pointsDraw: cup.pointsDraw,
        pointsLoss: cup.pointsLoss,
        knockoutLegs: cup.knockoutLegs ?? 'two_legs',
        finalLegs: cup.finalLegs ?? 'single_leg',
        knockoutTiebreak: cup.knockoutTiebreak ?? 'extra_time_penalties',
        awayGoalsRule: cup.awayGoalsRule ?? false,
        seedingMode: cup.seedingMode ?? 'seeded_ranking',
        thirdPlaceMatch: cup.thirdPlaceMatch ?? false,
        tiebreakers: cup.tiebreakers,
        initialStatus: cupInitialStatus,
        createdAt: params.createdAt,
        generateId: () => this.random.uuid(),
      });
      stages.push(...cupStages);

      for (const [ruleIndex, rule] of (
        cup.qualificationRules ?? []
      ).entries()) {
        const requiresCompetitionRef =
          rule.sourceType !== 'all_federation' &&
          rule.sourceType !== 'manual_invite';
        const sourceTempId = requiresCompetitionRef
          ? rule.sourceCompetitionId!.trim()
          : null;
        const sourceCompetitionId = sourceTempId
          ? (competitionIdByTempId.get(sourceTempId) ?? null)
          : null;
        const sourceSeriesId = sourceTempId
          ? (seriesIdByTempId.get(sourceTempId) ?? null)
          : null;

        const targetStageOrder = resolveQualificationTargetStageOrder(
          rule.entryStage,
          cupStages.length,
        );

        qualificationRules.push(
          new CompetitionQualificationRule(
            {
              federationId: params.federationId,
              targetCompetitionId: entity.id,
              sourceType: rule.sourceType,
              sourceCompetitionId,
              sourceSeriesId,
              positionFrom: rule.positionFrom,
              slotsCount: rule.slotsCount,
              entryStage: rule.entryStage,
              targetStageOrder,
              priority: rule.priority ?? ruleIndex,
              createdAt: params.createdAt,
            },
            this.random.uuid(),
          ),
        );
      }
    }

    await this.competitionRepository.createManySeries(seriesList);
    await this.competitionRepository.createManyCompetitions(competitions);
    await this.competitionRepository.createManyStages(stages);
    await this.competitionRepository.createManyQualificationRules(
      qualificationRules,
    );

    return {
      leaguesCount: params.leagues.length,
      cupsCount: params.cups.length,
      divisions,
      competitionIdByTempId,
      seriesIdByTempId,
    };
  }
}
