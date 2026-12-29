// Regra: FED-MEM-03, FED-MEM-05, FED-MEM-10 (A12-04, A13-05, A13-12)
// Contrato read-only desacoplado para o módulo federation verificar se existe DraftSession ativa (live/paused)
// sem criar dependência circular com DraftModule.
export abstract class ActiveDraftSessionCheckerPort {
  abstract hasActiveDraftSession(
    federationId: string,
    seasonId: string,
  ): Promise<boolean>;
}
