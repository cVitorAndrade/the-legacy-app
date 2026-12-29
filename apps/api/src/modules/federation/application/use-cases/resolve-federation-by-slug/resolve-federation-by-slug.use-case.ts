import { Injectable } from '@nestjs/common';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  FEDERATION_SLUG_PATTERN,
  MAX_FEDERATION_SLUG_LENGTH,
  MIN_FEDERATION_SLUG_LENGTH,
} from 'src/modules/federation/domain/entities/federation.entity';
import type {
  FederationStatus,
  FederationVisibility,
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';

export interface ResolveFederationBySlugRequest {
  slug: string;
  userId: string;
}

export interface ResolveFederationBySlugResponse {
  federationId: string;
  slug: string;
  name: string;
  visibility: FederationVisibility;
  status: FederationStatus;
  isMember: boolean;
  targetPath: string;
}

/**
 * Regra: FED-CAD-01, PLT-TEN-01, PLT-TEN-02 (A11-15)
 * Resolve uma federação pelo seu slug único para redirecionamento da rota fina `/f/[slug]`
 * ao destino canônico por UUID, retornando 404 FEDERATION_NOT_FOUND para slugs inválidos,
 * inexistentes ou federações privadas onde o usuário autenticado não é membro.
 */
@Injectable()
export class ResolveFederationBySlugUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
  ) {}

  async execute(
    request: ResolveFederationBySlugRequest,
  ): Promise<ResolveFederationBySlugResponse> {
    const normalizedSlug = request.slug.trim().toLowerCase();
    if (
      normalizedSlug.length < MIN_FEDERATION_SLUG_LENGTH ||
      normalizedSlug.length > MAX_FEDERATION_SLUG_LENGTH ||
      !FEDERATION_SLUG_PATTERN.test(normalizedSlug)
    ) {
      throw new FederationNotFoundError();
    }

    const federation =
      await this.federationRepository.findBySlug(normalizedSlug);
    if (!federation) {
      throw new FederationNotFoundError();
    }

    const membership =
      await this.federationMemberRepository.findByUserAndFederation(
        request.userId,
        federation.id,
      );

    // Regra: PLT-TEN-01, PLT-TEN-02 (OWASP A01) — federação privada não vaza existência para não-membros (404 anti-enumeração)
    if (!membership && federation.visibility === 'private') {
      throw new FederationNotFoundError();
    }

    const isMember = Boolean(membership);
    const hasCompletedOnboarding =
      membership !== null &&
      (membership.status === 'bound' ||
        membership.status === 'staff' ||
        membership.status === 'spectator');

    const targetPath = hasCompletedOnboarding
      ? '/app'
      : `/app/federations/${federation.id}/onboarding`;

    return {
      federationId: federation.id,
      slug: federation.slug,
      name: federation.name,
      visibility: federation.visibility,
      status: federation.status,
      isMember,
      targetPath,
    };
  }
}
