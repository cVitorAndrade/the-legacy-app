import { ClubDrawCheckin } from '../entities/club-draw-checkin.entity';
import { ClubDrawSession } from '../entities/club-draw-session.entity';

export abstract class ClubDrawSessionRepository {
  abstract lockSeasonForDrawSession(
    federationId: string,
    seasonId: string,
  ): Promise<void>;
  abstract createSession(session: ClubDrawSession): Promise<void>;
  abstract updateSession(session: ClubDrawSession): Promise<boolean>;
  abstract lockSessionForUpdate(
    federationId: string,
    sessionId: string,
  ): Promise<ClubDrawSession | null>;
  abstract findLatestBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubDrawSession | null>;
  abstract listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubDrawSession[]>;
  abstract findLobbyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubDrawSession | null>;
  abstract listCheckins(
    federationId: string,
    sessionId: string,
  ): Promise<ClubDrawCheckin[]>;
  abstract addCheckin(checkin: ClubDrawCheckin): Promise<void>;
  abstract upsertCheckin(checkin: ClubDrawCheckin): Promise<void>;
  abstract updateCheckinPotDivision(
    federationId: string,
    sessionId: string,
    memberId: string,
    potDivisionId: string | null,
  ): Promise<boolean>;
  abstract removeCheckin(
    federationId: string,
    sessionId: string,
    memberId: string,
  ): Promise<boolean>;
  abstract removeCheckinInOpenLobby(
    federationId: string,
    seasonId: string,
    memberId: string,
  ): Promise<boolean>;
}
