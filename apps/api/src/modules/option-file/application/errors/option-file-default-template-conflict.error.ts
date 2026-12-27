import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class OptionFileDefaultTemplateConflictError extends ApplicationError {
  constructor() {
    super(
      'Conflito de concorrência ao promover o template padrão de Option File. Tente novamente.',
      {
        code: 'CONCURRENCY_CONFLICT',
        kind: 'CONFLICT',
      },
    );
  }
}
