import { MAX_SQUAD_PLAYERS } from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { DraftSession } from '../../domain/entities/draft-session.entity';
import { DraftFederationContext } from '../ports/draft-federation-context.port';
import { DraftStateAssemblerService } from './draft-state-assembler.service';

const NOW = new Date('2026-12-15T16:00:00.000Z');

function makeAttrs(): Pes6Attributes99 {
  const attrs = {} as Pes6Attributes99;
  for (const k of PES6_ATTRIBUTE_99_KEYS) attrs[k] = 75;
  return attrs;
}

function makeContext(overrides?: {
  balanceVisibility?: 'public' | 'club_and_admins';
  positionCounts?: {
    goalkeepers: number;
    defenders: number;
    midfielders: number;
    forwards: number;
  };
  draftMode?: 'snake' | 'opening_auction';
}): DraftFederationContext {
  return {
    federation: {
      id: 'fed-1',
      name: 'Liga PES 6',
      slug: 'liga-pes-6',
      patchUsed: 'PES 6 Vanilla',
      currencySymbol: '€',
      optSnapshotId: null,
      ownerName: 'Dono',
    },
    season: {
      id: 'season-1',
      number: 1,
      name: 'Temporada 1',
      status: 'draft',
      setupConfig: {
        positionCounts: overrides?.positionCounts ?? {
          goalkeepers: 1,
          defenders: 4,
          midfielders: 4,
          forwards: 2,
        },
        overallRules: [],
      },
      draftConfig: {
        draftMode: overrides?.draftMode ?? 'opening_auction',
        executionTiming: 'post_deploy',
        clubOrderMode: 'manual',
        manualClubOrder: ['club-1', 'club-2'],
        seed: 'SEED-1',
      },
      financesConfig: {
        balanceVisibility: overrides?.balanceVisibility ?? 'public',
      },
      createdAt: NOW,
      updatedAt: NOW,
    },
    clubs: [
      {
        clubId: 'club-1',
        optClubIndex: 0,
        name: 'Arsenal',
        abbreviation: 'ARS',
        logoUrl: null,
        divisionId: 'div-1',
        divisionName: 'Série A',
        divisionLevel: 1,
        initialBudget: 50_000_000n,
        availableBalance: 40_000_000n, // 10M retidos em escrow no lote aberto
        escrowReserved: 10_000_000n,
        managerUserId: 'user-1',
        managerName: 'Técnico 1',
        managerUsername: 'tec1',
      },
      {
        clubId: 'club-2',
        optClubIndex: 1,
        name: 'Chelsea',
        abbreviation: 'CHE',
        logoUrl: null,
        divisionId: 'div-1',
        divisionName: 'Série A',
        divisionLevel: 1,
        initialBudget: 50_000_000n,
        availableBalance: 50_000_000n,
        escrowReserved: 0n,
        managerUserId: 'user-2',
        managerName: 'Técnico 2',
        managerUsername: 'tec2',
      },
    ],
    players: [
      {
        id: 'p-1',
        optPlayerId: 101,
        name: 'Henry',
        registeredPosition: 'CF',
        playablePositions: ['CF'],
        overall: 93,
        nationality: 'France',
        originalClubName: 'Arsenal',
        attributes99: makeAttrs(),
      },
    ],
    existingClubPlayers: [],
    optFormationsByClubIndex: new Map(),
  };
}

describe('DraftStateAssemblerService (DRF-FIN-01, SQD-ELE-01, FIN-AUT-01)', () => {
  const assembler = new DraftStateAssemblerService();

  it('SQD-ELE-01: limita soma total das cotas posicionais a no máximo 32 atletas', () => {
    const ctx = makeContext({
      positionCounts: {
        goalkeepers: 5,
        defenders: 12,
        midfielders: 12,
        forwards: 10,
      },
    });
    const parsed = assembler.parseSeasonDraftSetup(ctx);
    const total =
      parsed.positionCounts.goalkeepers +
      parsed.positionCounts.defenders +
      parsed.positionCounts.midfielders +
      parsed.positionCounts.forwards;
    expect(total).toBeLessThanOrEqual(MAX_SQUAD_PLAYERS);
  });

  it('DRF-FIN-01 / FIN-ESC-01: recompõe availableBalance + openLot.currentBid para o líder do lote aberto ao montar estado de validação', () => {
    const ctx = makeContext({ draftMode: 'opening_auction' });
    const blueprint = assembler.buildInitialBlueprint({ context: ctx });
    const session = new DraftSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        kind: 'initial',
        mode: 'opening_auction',
        status: 'live',
        allowVacantClubs: false,
        configVersion: 1,
        configSnapshot: blueprint.configSnapshot,
        snapshotFingerprint: blueprint.snapshotFingerprint,
        clubOrder: ['club-1', 'club-2'],
        schedule: blueprint.schedule,
        currentSlotIndex: 0,
        turnStartedAt: NOW,
        turnEndsAt: new Date(NOW.getTime() + 60_000),
        pausedRemainingMs: null,
        rerollCount: 0,
        balancedPreview: null,
        sequence: 2,
        version: 2,
        startedAt: NOW,
        completedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
      'sess-1',
    );

    const coreState = assembler.assembleCoreState({
      context: ctx,
      session,
      picks: [],
      openLot: {
        id: 'lot-1',
        federationId: 'fed-1',
        sessionId: 'sess-1',
        slotIndex: 0,
        overallPickNumber: 1,
        roundNumber: 1,
        nominatedByClubId: 'club-1',
        playerId: 'p-1',
        status: 'open',
        openingBid: 10_000_000n,
        currentBid: 10_000_000n,
        minIncrement: 500_000n,
        leaderClubId: 'club-1',
        endsAt: new Date(NOW.getTime() + 45_000),
        antiSnipingCount: 0,
        version: 1,
        settledAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
      openLotBids: [],
      shortlists: [],
      events: [],
      viewerClubId: 'club-2',
      includeAllShortlists: true,
    });

    const club1 = coreState.clubs.find((c) => c.id === 'club-1')!;
    const club2 = coreState.clubs.find((c) => c.id === 'club-2')!;
    // Líder recebe recomposição do escrow retido (40M + 10M = 50M) para validação global exata
    expect(club1.remainingBudget).toBe(50_000_000);
    expect(club2.remainingBudget).toBe(50_000_000);
  });

  it('FIN-AUT-01: mascara saldos de clubes rivais em modos não-leilão quando balanceVisibility = club_and_admins para membros comuns', () => {
    const ctx = makeContext({
      draftMode: 'snake',
      balanceVisibility: 'club_and_admins',
    });
    const coreState = assembler.assembleCoreState({
      context: ctx,
      session: null,
      picks: [],
      openLot: null,
      openLotBids: [],
      shortlists: [],
      events: [],
      viewerClubId: 'club-1',
      includeAllShortlists: false,
    });

    const memberWire = assembler.buildWireResponse({
      context: ctx,
      session: null,
      roomState: coreState,
      viewerUserId: 'user-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      serverNowMs: NOW.getTime(),
    });
    expect(
      memberWire.roomState.clubs.find((c) => c.id === 'club-1')
        ?.remainingBudget,
    ).toBe(40_000_000);
    expect(
      memberWire.roomState.clubs.find((c) => c.id === 'club-2')
        ?.remainingBudget,
    ).toBe(0);

    const ownerWire = assembler.buildWireResponse({
      context: ctx,
      session: null,
      roomState: coreState,
      viewerUserId: 'owner-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
      serverNowMs: NOW.getTime(),
    });
    expect(
      ownerWire.roomState.clubs.find((c) => c.id === 'club-2')?.remainingBudget,
    ).toBe(50_000_000);
  });
});
