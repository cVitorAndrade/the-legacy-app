import { ApplicationError } from 'src/shared/domain/errors/application.error';

// Regra: FED-MEM-03
export class ClubVersionConflictError extends ApplicationError {
  constructor(clubName?: string) {
    super(
      clubName
        ? `O estado de ${clubName} foi atualizado por outro técnico neste instante. Recarregue e escolha outro clube.`
        : 'O estado deste clube foi alterado simultaneamente por outra operação. Atualize a tela e tente novamente.',
      {
        code: 'VERSION_CONFLICT',
        kind: 'CONFLICT',
      },
    );
  }
}
