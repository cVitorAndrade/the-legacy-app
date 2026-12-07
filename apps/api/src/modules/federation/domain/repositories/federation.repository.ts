import { Federation } from '../entities/federation.entity';

export interface PublicFederationCatalogRecord {
  federation: Federation;
  ownerName: string;
}

export abstract class FederationRepository {
  abstract create(federation: Federation): Promise<void>;
  abstract findById(id: string): Promise<Federation | null>;
  abstract findByIdWithOwner(
    id: string,
  ): Promise<PublicFederationCatalogRecord | null>;
  abstract findBySlug(slug: string): Promise<Federation | null>;
  abstract findPublicFederations(): Promise<PublicFederationCatalogRecord[]>;
}
