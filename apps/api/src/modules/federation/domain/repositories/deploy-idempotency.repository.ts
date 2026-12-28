import { JsonObject } from 'src/shared/domain/types/json.type';

export interface DeployIdempotencyRecord {
  ownerUserId: string;
  idempotencyKey: string;
  federationId: string;
  requestPayloadHash: string;
  responseJson: JsonObject;
  createdAt: Date;
}

/**
 * Regra: A11-06, consistencia-e-concorrencia — Porta de persistência idempotente de POST /federations/deploy
 * escopada por (ownerUserId, idempotencyKey).
 */
export abstract class DeployIdempotencyRepository {
  abstract findByOwnerAndKey(
    ownerUserId: string,
    idempotencyKey: string,
  ): Promise<DeployIdempotencyRecord | null>;

  abstract create(record: DeployIdempotencyRecord): Promise<void>;
}
