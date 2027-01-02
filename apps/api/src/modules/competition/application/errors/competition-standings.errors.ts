import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class CompetitionFederationNotFoundError extends ApplicationError {
  constructor() {
    super('Federação não encontrada.', {
      code: 'FEDERATION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class CompetitionSeasonNotFoundError extends ApplicationError {
  constructor() {
    super('Temporada não encontrada nesta federação.', {
      code: 'SEASON_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class CompetitionNotFoundError extends ApplicationError {
  constructor() {
    super('Competição não encontrada nesta federação.', {
      code: 'COMPETITION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class CompetitionManagementForbiddenError extends ApplicationError {
  constructor(
    message = 'Apenas o dono ou administradores da federação podem gerir participantes e iniciar competições.',
  ) {
    super(message, {
      code: 'COMPETITION_MANAGEMENT_FORBIDDEN',
      kind: 'FORBIDDEN',
    });
  }
}

export class CompetitionSkippedError extends ApplicationError {
  constructor(competitionName: string) {
    super(
      `A competição "${competitionName}" foi pulada ("SKIP") nesta temporada e não pode ser iniciada ou editada.`,
      {
        code: 'COMPETITION_SKIPPED',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class CompetitionAlreadyStartedError extends ApplicationError {
  constructor(competitionName: string, status: string) {
    super(
      `A competição "${competitionName}" já está com status "${status}" e não aceita esta alteração.`,
      {
        code: 'COMPETITION_ALREADY_STARTED',
        kind: 'CONFLICT',
      },
    );
  }
}

export class CompetitionSeasonNotActiveError extends ApplicationError {
  constructor(
    message = 'A temporada precisa estar ativa para iniciar competições ou avançar fases.',
  ) {
    super(message, {
      code: 'SEASON_NOT_ACTIVE',
      kind: 'DOMAIN_RULE',
    });
  }
}

export class CompetitionParticipantsIncompleteError extends ApplicationError {
  constructor(
    competitionName: string,
    missingCount: number,
    details?: Record<string, unknown>,
  ) {
    super(
      `A competição "${competitionName}" ainda possui ${missingCount} vaga(s) sem participante definido.`,
      {
        code: 'COMPETITION_PARTICIPANTS_INCOMPLETE',
        kind: 'DOMAIN_RULE',
        details,
      },
    );
  }
}

export class CompetitionInvalidParticipantsError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'INVALID_COMPETITION_PARTICIPANTS',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class CompetitionDrawNotAvailableError extends ApplicationError {
  constructor(message: string) {
    super(message, {
      code: 'COMPETITION_DRAW_NOT_AVAILABLE',
      kind: 'DOMAIN_RULE',
    });
  }
}

export class CompetitionStageNotReadyError extends ApplicationError {
  constructor(message: string) {
    super(message, {
      code: 'COMPETITION_STAGE_NOT_READY',
      kind: 'DOMAIN_RULE',
    });
  }
}

export class InvalidRankingSlugError extends ApplicationError {
  constructor(slug: string) {
    super(
      `Ranking "${slug}" inválido. Use scorers, assists, goalkeepers, mvp ou discipline.`,
      {
        code: 'INVALID_RANKING_SLUG',
        kind: 'BAD_INPUT',
      },
    );
  }
}

export class CompetitionConflictError extends ApplicationError {
  constructor(
    message = 'Conflito concorrente ao atualizar dados da competição. Recarregue e tente novamente.',
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: 'COMPETITION_CONFLICT',
      kind: 'CONFLICT',
      details,
    });
  }
}
