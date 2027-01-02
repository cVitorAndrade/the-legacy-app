import {
  extractFullMatchPolicy,
  isStrictUtcIsoDateTime,
  type MatchConflictEvidenceTargetSide,
  type MatchProofMimeType,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  MatchConflictAttachment,
  MatchConflictEvidenceRequest,
} from '../../../domain/entities/match-conflict.entity';
import {
  MatchConflictRepository,
  MatchRepository,
} from '../../../domain/repositories/match.repository';
import {
  evaluateConflictArbitrationEligibility,
  isActorParticipantInMatch,
} from '../../../domain/services/match-permissions.policy';
import {
  MatchActionForbiddenError,
  MatchAttachmentInvalidError,
  MatchConflictNotFoundError,
  MatchConflictOfInterestError,
  MatchFederationNotFoundError,
  MatchNotFoundError,
  MatchReportValidationFailedError,
  MatchSeasonReadOnlyError,
  MatchStatusInvalidError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import { countNeutralArbitratorsForMatch } from '../../services/match-context-helper';

export interface RequestConflictEvidenceInput {
  readonly federationId: string;
  readonly matchId: string;
  readonly conflictId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly targetSide: MatchConflictEvidenceTargetSide;
  readonly message: string;
  readonly dueAtIso?: string | null;
  readonly ipAddress?: string | null;
}

export interface AddConflictAttachmentInput {
  readonly federationId: string;
  readonly matchId: string;
  readonly conflictId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly evidenceRequestId?: string | null;
  readonly storageKey: string;
  readonly mimeType: MatchProofMimeType;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly originalFileName?: string | null;
  readonly note?: string | null;
  readonly ipAddress?: string | null;
}

/**
 * Regra: MAT-RPT-01, MAT-AUT-01 (D2d, ADR 0005)
 * Solicitação formal de provas adicionais pelo árbitro e registro persistente de
 * evidências complementares em conflitos abertos.
 */
@Injectable()
export class ManageConflictEvidenceUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async requestEvidence(input: RequestConflictEvidenceInput): Promise<{
    readonly evidenceRequestId: string;
    readonly conflictId: string;
    readonly targetSide: MatchConflictEvidenceTargetSide;
    readonly targetClubId: string | null;
    readonly status: 'pending';
    readonly dueAt: string | null;
  }> {
    const fedMeta = await this.federationReadPort.findFederationMeta(
      input.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    let dueAt: Date | null = null;
    if (input.dueAtIso) {
      if (!isStrictUtcIsoDateTime(input.dueAtIso)) {
        throw new MatchReportValidationFailedError(
          'Data limite (dueAt) deve estar em ISO-8601 UTC com sufixo Z.',
        );
      }
      dueAt = new Date(input.dueAtIso);
    }

    return this.transactionManager.execute(async () => {
      const [match, conflict] = await Promise.all([
        this.matchRepository.findById(input.federationId, input.matchId),
        this.conflictRepository.findById(input.federationId, input.conflictId),
      ]);
      if (!match) throw new MatchNotFoundError(input.matchId);
      if (!conflict || conflict.matchId !== match.id) {
        throw new MatchConflictNotFoundError(input.conflictId);
      }
      if (conflict.status !== 'open') {
        throw new MatchStatusInvalidError(
          'Só é possível solicitar provas enquanto o conflito estiver aberto.',
        );
      }

      const [seasons, staffMembers] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(input.federationId),
        this.federationReadPort.listFederationStaffMembers(input.federationId),
      ]);
      const season = seasons.find((s) => s.id === match.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      const neutralCount = countNeutralArbitratorsForMatch({
        staffMembers,
        policy,
        match,
        excludeUserId: input.actorUserId,
      });
      const eligibility = evaluateConflictArbitrationEligibility({
        policy,
        actor: {
          userId: input.actorUserId,
          role: input.actorRole,
          clubId: input.actorClubId,
        },
        match,
        conflictScope: conflict.scope,
        neutralArbitratorsCount: neutralCount,
      });
      if (!eligibility.allowed) {
        if (eligibility.reasonCode === 'CONFLICT_OF_INTEREST') {
          throw new MatchConflictOfInterestError(eligibility.reasonMessage);
        }
        throw new MatchActionForbiddenError(eligibility.reasonMessage);
      }

      const targetClubId =
        input.targetSide === 'home'
          ? match.homeClubId
          : input.targetSide === 'away'
            ? match.awayClubId
            : null;
      const now = this.clock.now();

      const evidenceRequest = new MatchConflictEvidenceRequest(
        {
          federationId: input.federationId,
          seasonId: season.id,
          matchId: match.id,
          conflictId: conflict.id,
          requestedByUserId: input.actorUserId,
          targetClubId,
          targetSide: input.targetSide,
          message: input.message,
          status: 'pending',
          dueAt,
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );
      await this.conflictRepository.createEvidenceRequest(evidenceRequest);

      await this.recordAuditLogUseCase.execute({
        federationId: input.federationId,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action: 'MATCH_CONFLICT_EVIDENCE_REQUESTED',
        entityType: 'MatchConflict',
        entityId: conflict.id,
        after: {
          evidenceRequestId: evidenceRequest.id,
          targetSide: evidenceRequest.targetSide,
          targetClubId,
          dueAt: dueAt?.toISOString() ?? null,
        },
        ipAddress: input.ipAddress ?? null,
      });

      return {
        evidenceRequestId: evidenceRequest.id,
        conflictId: conflict.id,
        targetSide: evidenceRequest.targetSide,
        targetClubId: evidenceRequest.targetClubId,
        status: 'pending',
        dueAt: evidenceRequest.dueAt?.toISOString() ?? null,
      };
    });
  }

  async addAttachment(input: AddConflictAttachmentInput): Promise<{
    readonly attachmentId: string;
    readonly conflictId: string;
    readonly evidenceRequestId: string | null;
    readonly createdAt: string;
  }> {
    const fedMeta = await this.federationReadPort.findFederationMeta(
      input.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    return this.transactionManager.execute(async () => {
      const [match, conflict] = await Promise.all([
        this.matchRepository.findById(input.federationId, input.matchId),
        this.conflictRepository.findById(input.federationId, input.conflictId),
      ]);
      if (!match) throw new MatchNotFoundError(input.matchId);
      if (!conflict || conflict.matchId !== match.id) {
        throw new MatchConflictNotFoundError(input.conflictId);
      }
      if (conflict.status !== 'open') {
        throw new MatchStatusInvalidError(
          'Só é possível anexar evidências enquanto o conflito estiver aberto.',
        );
      }

      const [seasons, staffMembers] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(input.federationId),
        this.federationReadPort.listFederationStaffMembers(input.federationId),
      ]);
      const season = seasons.find((s) => s.id === match.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }

      const actor = {
        userId: input.actorUserId,
        role: input.actorRole,
        clubId: input.actorClubId,
      };
      const playsInMatch = isActorParticipantInMatch(actor, match);

      if (!playsInMatch) {
        const policy = extractFullMatchPolicy(
          season.operationsConfig,
          season.financesConfig,
          { economyModel: fedMeta.economyModel },
        );
        const neutralCount = countNeutralArbitratorsForMatch({
          staffMembers,
          policy,
          match,
          excludeUserId: input.actorUserId,
        });
        const eligibility = evaluateConflictArbitrationEligibility({
          policy,
          actor,
          match,
          conflictScope: conflict.scope,
          neutralArbitratorsCount: neutralCount,
        });
        if (!eligibility.allowed) {
          throw new MatchActionForbiddenError(
            'Apenas os clubes envolvidos ou a comissão de arbitragem podem anexar provas ao conflito.',
          );
        }
      }

      // Regra: seguranca-de-aplicacao, PLT-TEN-01 — bloqueia path traversal e chaves fora do escopo (federationId, matchId)
      const normalizedStorageKey = input.storageKey.trim();
      const requiredPrefix = `proofs/${input.federationId}/${match.id}/`;
      if (
        !normalizedStorageKey.startsWith(requiredPrefix) ||
        normalizedStorageKey.includes('..') ||
        normalizedStorageKey.includes('\\') ||
        normalizedStorageKey.includes('\0') ||
        normalizedStorageKey.length <= requiredPrefix.length
      ) {
        throw new MatchAttachmentInvalidError(
          'Chave de armazenamento inválida ou fora do escopo desta partida.',
        );
      }

      let resolvedEvidenceRequestId: string | null = null;
      let targetEvidenceRequest: Awaited<
        ReturnType<MatchConflictRepository['findEvidenceRequestById']>
      > = null;
      if (input.evidenceRequestId) {
        const evReq = await this.conflictRepository.findEvidenceRequestById(
          input.federationId,
          input.evidenceRequestId,
        );
        if (!evReq || evReq.conflictId !== conflict.id) {
          throw new MatchAttachmentInvalidError(
            'Solicitação de prova não encontrada para este conflito.',
          );
        }
        if (evReq.status !== 'pending') {
          throw new MatchStatusInvalidError(
            'Esta solicitação de prova não está mais pendente.',
          );
        }
        if (
          evReq.targetClubId !== null &&
          playsInMatch &&
          evReq.targetClubId !== actor.clubId
        ) {
          throw new MatchActionForbiddenError(
            'Esta solicitação de prova foi endereçada apenas ao clube adversário.',
          );
        }
        resolvedEvidenceRequestId = evReq.id;
        targetEvidenceRequest = evReq;
      }

      const now = this.clock.now();
      const attachment = new MatchConflictAttachment(
        {
          federationId: input.federationId,
          seasonId: season.id,
          matchId: match.id,
          conflictId: conflict.id,
          evidenceRequestId: resolvedEvidenceRequestId,
          uploadedByUserId: input.actorUserId,
          uploadedByClubId: playsInMatch ? actor.clubId : null,
          storageKey: normalizedStorageKey,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          sha256: input.sha256,
          originalFileName: input.originalFileName ?? null,
          note: input.note ?? null,
          createdAt: now,
        },
        this.random.uuid(),
      );
      await this.conflictRepository.createAttachment(attachment);

      if (resolvedEvidenceRequestId && targetEvidenceRequest) {
        let shouldMarkFulfilled = true;
        if (targetEvidenceRequest.targetSide === 'both' && playsInMatch) {
          const allConflictAtts =
            await this.conflictRepository.listAttachmentsByConflict(
              input.federationId,
              conflict.id,
            );
          const clubsSubmittedForReq = new Set(
            allConflictAtts
              .filter((a) => a.evidenceRequestId === resolvedEvidenceRequestId)
              .map((a) => a.uploadedByClubId)
              .filter((id): id is string => id !== null),
          );
          if (actor.clubId) {
            clubsSubmittedForReq.add(actor.clubId);
          }
          shouldMarkFulfilled =
            clubsSubmittedForReq.has(match.homeClubId) &&
            clubsSubmittedForReq.has(match.awayClubId);
        }
        if (shouldMarkFulfilled) {
          await this.conflictRepository.markEvidenceRequestFulfilled({
            federationId: input.federationId,
            evidenceRequestId: resolvedEvidenceRequestId,
            fulfilledAt: now,
          });
        }
      }

      return {
        attachmentId: attachment.id,
        conflictId: conflict.id,
        evidenceRequestId: resolvedEvidenceRequestId,
        createdAt: attachment.createdAt.toISOString(),
      };
    });
  }
}
