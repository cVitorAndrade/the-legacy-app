import { Injectable } from '@nestjs/common';
import {
  FederationAccessChecker,
  FederationAccessContext,
} from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';

/**
 * Implementação fail-closed da Fase 0 até a criação da tabela `federation_members` na Fase 1.
 */
@Injectable()
export class DefaultFederationAccessChecker implements FederationAccessChecker {
  findMembership(): Promise<FederationAccessContext | null> {
    return Promise.resolve(null);
  }
}
