import {
  MAX_SQUAD_PLAYERS,
  MIN_SQUAD_PLAYERS,
  type DraftMode,
} from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { SharedClubAssignmentMode } from 'src/shared/domain/federation/federation-visibility.policy';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { DraftSession } from '../../domain/entities/draft-session.entity';
import {
  DraftExistingClubPlayerContext,
  DraftFederationClubContext,
  DraftFederationContext,
} from '../ports/draft-federation-context.port';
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
  overallRules?: Array<{
    id?: string;
    range: { min: number; max: number };
    quantity: number;
  }>;
  draftMode?: DraftMode;
  executionTiming?: 'pre_deploy' | 'post_deploy';
  seasonStatus?: 'draft' | 'active' | 'finished';
  clubAssignmentMode?: SharedClubAssignmentMode;
  hidePreDrawnRoster?: boolean;
  windowRegime?: 'always_open' | 'fixed_windows' | 'closed';
  clubs?: DraftFederationClubContext[];
  existingClubPlayers?: DraftExistingClubPlayerContext[];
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
      clubAssignmentMode: overrides?.clubAssignmentMode ?? 'self_pick',
      hidePreDrawnRoster: overrides?.hidePreDrawnRoster ?? false,
    },
    season: {
      id: 'season-1',
      number: 1,
      name: 'Temporada 1',
      status: overrides?.seasonStatus ?? 'draft',
      setupConfig: {
        positionCounts: overrides?.positionCounts ?? {
          goalkeepers: 1,
          defenders: 4,
          midfielders: 4,
          forwards: 2,
        },
        overallRules: overrides?.overallRules ?? [],
      },
      draftConfig: {
        draftMode: overrides?.draftMode ?? 'opening_auction',
        executionTiming: overrides?.executionTiming ?? 'post_deploy',
        clubOrderMode: 'manual',
        manualClubOrder: ['club-1', 'club-2'],
        seed: 'SEED-1',
      },
      financesConfig: {
        balanceVisibility: overrides?.balanceVisibility ?? 'public',
      },
      operationsConfig: {
        windowRegime: overrides?.windowRegime ?? 'always_open',
      },
      createdAt: NOW,
      updatedAt: NOW,
    },
    clubs: overrides?.clubs ?? [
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
        managerMemberId: 'member-1',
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
        managerMemberId: 'member-2',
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
      {
        id: 'p-2',
        optPlayerId: 102,
        name: 'Drogba',
        registeredPosition: 'CF',
        playablePositions: ['CF'],
        overall: 90,
        nationality: 'Ivory Coast',
        originalClubName: 'Chelsea',
        attributes99: makeAttrs(),
      },
    ],
    existingClubPlayers: overrides?.existingClubPlayers ?? [],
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

    // A14-08 / FIN-AUT-01: commissioner NÃO contorna balanceVisibility = club_and_admins fora de opening_auction
    const commissionerWire = assembler.buildWireResponse({
      context: ctx,
      session: null,
      roomState: coreState,
      viewerUserId: 'comm-1',
      viewerRole: FederationMemberRole.COMMISSIONER,
      viewerClubId: 'club-1',
      serverNowMs: NOW.getTime(),
    });
    expect(
      commissionerWire.roomState.clubs.find((c) => c.id === 'club-1'),
    ).toMatchObject({
      remainingBudget: 40_000_000,
      availableBalance: 40_000_000,
      escrowReserved: 10_000_000,
    });
    expect(
      commissionerWire.roomState.clubs.find((c) => c.id === 'club-2'),
    ).toMatchObject({
      initialBudget: 0,
      remainingBudget: 0,
      availableBalance: 0,
      escrowReserved: 0,
    });

    // A14-08 / FIN-AUT-01: em opening_auction, caixa Livre e Em Escrow ficam visíveis na mesa para todos
    const auctionCtx = makeContext({
      draftMode: 'opening_auction',
      balanceVisibility: 'club_and_admins',
    });
    const auctionCore = assembler.assembleCoreState({
      context: auctionCtx,
      session: null,
      picks: [],
      openLot: null,
      openLotBids: [],
      shortlists: [],
      events: [],
      viewerClubId: 'club-2',
      includeAllShortlists: false,
    });
    const auctionMemberWire = assembler.buildWireResponse({
      context: auctionCtx,
      session: null,
      roomState: auctionCore,
      viewerUserId: 'user-2',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-2',
      serverNowMs: NOW.getTime(),
    });
    expect(
      auctionMemberWire.roomState.clubs.find((c) => c.id === 'club-1'),
    ).toMatchObject({
      availableBalance: 40_000_000,
      escrowReserved: 10_000_000,
    });
  });

  it('DRF-QUO-01 / DRF-OVR-01 / SQD-OVR-01 (A14-04, T01-03): aceita 1..29 por setor, impõe soma 11..32, overallRules em 1..99 e sum(overallRules.quantity) <= total', () => {
    // Valores válidos antes corrompidos (defenders=1, defenders=13, goalkeepers=6, forwards=11) são preservados fielmente
    const customCtx = makeContext({
      positionCounts: {
        goalkeepers: 6,
        defenders: 13,
        midfielders: 1,
        forwards: 11,
      },
      overallRules: [
        { id: 'low-band', range: { min: 1, max: 65 }, quantity: 3 },
        { id: 'overlap-band', range: { min: 60, max: 75 }, quantity: 2 }, // sobreposição descartada
        { id: 'zero-qty', range: { min: 76, max: 82 }, quantity: 0 }, // quantity inválida descartada
        { id: 'invalid-inverted', range: { min: 85, max: 70 }, quantity: 2 },
        { id: 'low-band', range: { min: 90, max: 99 }, quantity: 2 }, // id duplicado
      ],
    });
    const parsedCustom = assembler.parseSeasonDraftSetup(customCtx);
    expect(parsedCustom.positionCounts).toEqual({
      goalkeepers: 6,
      defenders: 13,
      midfielders: 1,
      forwards: 11,
    });
    expect(parsedCustom.overallRules).toEqual([
      { id: 'low-band', range: { min: 1, max: 65 }, quantity: 3 },
    ]);

    // Trim > 32 mantém >= 1 em todos os 4 setores (inclusive permitindo defenders/midfielders = 1)
    const trimCtx = makeContext({
      positionCounts: {
        goalkeepers: 1,
        defenders: 1,
        midfielders: 20,
        forwards: 20,
      },
    });
    const parsedTrim = assembler.parseSeasonDraftSetup(trimCtx);
    expect(
      parsedTrim.positionCounts.goalkeepers +
        parsedTrim.positionCounts.defenders +
        parsedTrim.positionCounts.midfielders +
        parsedTrim.positionCounts.forwards,
    ).toBe(MAX_SQUAD_PLAYERS);
    expect(parsedTrim.positionCounts.goalkeepers).toBeGreaterThanOrEqual(1);
    expect(parsedTrim.positionCounts.defenders).toBeGreaterThanOrEqual(1);
    expect(parsedTrim.positionCounts.midfielders).toBeGreaterThanOrEqual(1);
    expect(parsedTrim.positionCounts.forwards).toBeGreaterThanOrEqual(1);

    // FIN-VAL-01 / DRF-FIN-01: limites canônicos (até 1T), minReservePerRemainingSlot alinhado a fixedOpeningBid e ovr_reference_pct
    const pricingCtx = makeContext({ draftMode: 'opening_auction' });
    pricingCtx.season.draftConfig = {
      ...pricingCtx.season.draftConfig,
      openingBidMode: 'ovr_reference_pct',
      fixedOpeningBid: 250_000_000,
      openingBidOvrPercent: 60,
      minBidIncrement: 150_000_000,
    };
    pricingCtx.season.financesConfig = {
      ...pricingCtx.season.financesConfig,
      ovrReferenceValueEnabled: true,
      ovrReferenceValueTiers: [
        {
          id: 't-all',
          minOverall: 1,
          maxOverall: 99,
          referenceValue: 10_000_000,
        },
      ],
    };
    const parsedPricing = assembler.parseSeasonDraftSetup(pricingCtx);
    expect(parsedPricing.openingBidMode).toBe('ovr_reference_pct');
    expect(parsedPricing.openingBidByOvrReference).toBe(true);
    expect(parsedPricing.fixedOpeningBid).toBe(250_000_000);
    expect(parsedPricing.minReservePerRemainingSlot).toBe(250_000_000);
    expect(parsedPricing.minBidIncrement).toBe(150_000_000);
    expect(parsedPricing.openingBidOvrPercent).toBe(60);
    expect(parsedPricing.ovrReferenceValueTiers).toHaveLength(1);

    // Piso mínimo >= 11 (T01-03): soma 6 é elevada a 11 mantendo >= 1 por setor e sum(overallRules) <= 11
    const smallCtx = makeContext({
      positionCounts: {
        goalkeepers: 1,
        defenders: 2,
        midfielders: 2,
        forwards: 1,
      },
      overallRules: [
        { id: 'r1', range: { min: 80, max: 99 }, quantity: 8 },
        { id: 'r2', range: { min: 1, max: 79 }, quantity: 10 },
      ],
    });
    const parsedSmall = assembler.parseSeasonDraftSetup(smallCtx);
    const smallTotal =
      parsedSmall.positionCounts.goalkeepers +
      parsedSmall.positionCounts.defenders +
      parsedSmall.positionCounts.midfielders +
      parsedSmall.positionCounts.forwards;
    expect(smallTotal).toBe(MIN_SQUAD_PLAYERS);
    const rulesSum = parsedSmall.overallRules.reduce(
      (acc, r) => acc + r.quantity,
      0,
    );
    expect(rulesSum).toBeLessThanOrEqual(smallTotal);
    expect(parsedSmall.overallRules).toEqual([
      { id: 'r1', range: { min: 80, max: 99 }, quantity: 8 },
      { id: 'r2', range: { min: 1, max: 79 }, quantity: 3 },
    ]);
  });

  it('MKT-TRF-02 / CMP-DIV-01 / T01-05 / T01-06 / T02-04 / T03-07 / T05-08: propaga windowRegime, preserva divisionId/clubIds, omite órfãs sem CF/75 e padroniza managerId = memberId', () => {
    const ctx = makeContext({
      windowRegime: 'fixed_windows',
      clubs: [
        {
          clubId: 'club-b',
          optClubIndex: 1,
          name: 'Série B FC',
          abbreviation: 'SBF',
          logoUrl: null,
          divisionId: 'div-2',
          divisionName: 'Série B',
          divisionLevel: 2,
          initialBudget: 30_000_000n,
          availableBalance: 30_000_000n,
          escrowReserved: 0n,
          managerMemberId: 'member-b',
          managerUserId: 'user-b',
          managerName: 'Tec B',
          managerUsername: 'tecb',
        },
        {
          clubId: 'club-a',
          optClubIndex: 0,
          name: 'Série A FC',
          abbreviation: 'SAF',
          logoUrl: null,
          divisionId: 'div-1',
          divisionName: 'Série A',
          divisionLevel: 1,
          initialBudget: 50_000_000n,
          availableBalance: 50_000_000n,
          escrowReserved: 0n,
          managerMemberId: 'member-a',
          managerUserId: 'user-a',
          managerName: 'Tec A',
          managerUsername: 'teca',
        },
      ],
      existingClubPlayers: [
        {
          id: 'cp-valid',
          clubId: 'club-a',
          playerId: 'p-1',
          optSlotIndex: 0,
          shirtNumber: 14,
          acquiredPrice: 0n,
          salary: 100_000n,
          isPreAllocated: true,
          createdAt: NOW,
        },
        {
          id: 'cp-retired-missing',
          clubId: 'club-b',
          playerId: 'p-retired-absent',
          optSlotIndex: 0,
          shirtNumber: 9,
          acquiredPrice: 0n,
          salary: 100_000n,
          isPreAllocated: true,
          createdAt: NOW,
        },
      ],
    });

    const parsed = assembler.parseSeasonDraftSetup(ctx);
    expect(parsed.marketWindowRegime).toBe('fixed_windows');

    const { setup, divisions, preAllocations } =
      assembler.buildSetupContextForCore({
        context: ctx,
        parsed,
        orderedClubIds: ['club-b', 'club-a'],
      });
    expect(setup.marketWindowRegime).toBe('fixed_windows');
    expect(divisions.map((d) => ({ id: d.id, clubIds: d.clubIds }))).toEqual([
      { id: 'div-1', clubIds: ['club-a'] },
      { id: 'div-2', clubIds: ['club-b'] },
    ]);
    // T01-06: p-retired-absent é omitido (zero síntese de CF/75)
    expect(preAllocations).toHaveLength(1);
    expect(preAllocations[0]?.playerId).toBe('p-1');

    const blueprint = assembler.buildInitialBlueprint({ context: ctx });
    expect(blueprint.configSnapshot.marketWindowRegime).toBe('fixed_windows');
    // T05-08: managerId usa FederationMember.id (não userId)
    expect(
      blueprint.orderedRoomClubs.find((c) => c.id === 'club-a')?.managerId,
    ).toBe('member-a');
    expect(
      blueprint.orderedRoomClubs.find((c) => c.id === 'club-b')?.managerId,
    ).toBe('member-b');
  });

  it('AUC-RT-01 (A14-09): activeAuction.bids ordena lances líder-primeiro (amount DESC, createdAt DESC)', () => {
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
        serverNonce: null,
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
      'sess-bids',
    );

    const core = assembler.assembleCoreState({
      context: ctx,
      session,
      picks: [],
      openLot: {
        id: 'lot-1',
        federationId: 'fed-1',
        sessionId: 'sess-bids',
        slotIndex: 0,
        overallPickNumber: 1,
        roundNumber: 1,
        nominatedByClubId: 'club-1',
        playerId: 'p-1',
        status: 'open',
        openingBid: 10_000_000n,
        currentBid: 12_000_000n,
        minIncrement: 500_000n,
        leaderClubId: 'club-2',
        endsAt: new Date(NOW.getTime() + 45_000),
        antiSnipingCount: 0,
        version: 2,
        settledAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
      // Mesmo se recebidos em ordem crescente, líder aparece em índice 0
      openLotBids: [
        {
          id: 'bid-1',
          federationId: 'fed-1',
          sessionId: 'sess-bids',
          lotId: 'lot-1',
          clubId: 'club-1',
          actorUserId: 'user-1',
          bidderName: 'Tec 1',
          amount: 10_000_000n,
          isInitialNomination: true,
          idempotencyKey: 'k1',
          createdAt: NOW,
        },
        {
          id: 'bid-2',
          federationId: 'fed-1',
          sessionId: 'sess-bids',
          lotId: 'lot-1',
          clubId: 'club-2',
          actorUserId: 'user-2',
          bidderName: 'Tec 2',
          amount: 12_000_000n,
          isInitialNomination: false,
          idempotencyKey: 'k2',
          createdAt: new Date(NOW.getTime() + 5_000),
        },
      ],
      shortlists: [],
      events: [],
      viewerClubId: 'club-1',
      includeAllShortlists: false,
    });

    expect(core.activeAuction?.bids.map((b) => b.id)).toEqual([
      'bid-2',
      'bid-1',
    ]);
    expect(core.activeAuction?.bids[0]?.amount).toBe(12_000_000);
  });

  it('FED-MEM-02 (T05-02): mascara picks, pré-alocações e OVR de clubes vagos em balanced_auto + pre_deploy (self_pick + hidePreDrawnRoster), revelando ocupados, admins e temporadas finished', () => {
    const preDeployClubs: DraftFederationClubContext[] = [
      {
        clubId: 'club-occupied',
        optClubIndex: 0,
        name: 'Arsenal',
        abbreviation: 'ARS',
        logoUrl: null,
        divisionId: 'div-1',
        divisionName: 'Série A',
        divisionLevel: 1,
        initialBudget: 50_000_000n,
        availableBalance: 50_000_000n,
        escrowReserved: 0n,
        managerMemberId: 'member-1',
        managerUserId: 'user-1',
        managerName: 'Técnico 1',
        managerUsername: 'tec1',
      },
      {
        clubId: 'club-vacant',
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
        managerMemberId: null,
        managerUserId: null,
        managerName: null,
        managerUsername: null,
      },
    ];
    const existingClubPlayers: DraftExistingClubPlayerContext[] = [
      {
        id: 'cp-1',
        clubId: 'club-occupied',
        playerId: 'p-1',
        optSlotIndex: 0,
        shirtNumber: 14,
        acquiredPrice: 0n,
        salary: 100_000n,
        isPreAllocated: false,
        createdAt: NOW,
      },
      {
        id: 'cp-2',
        clubId: 'club-vacant',
        playerId: 'p-2',
        optSlotIndex: 0,
        shirtNumber: 11,
        acquiredPrice: 0n,
        salary: 100_000n,
        isPreAllocated: true,
        createdAt: NOW,
      },
    ];

    const ctx = makeContext({
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
      seasonStatus: 'active',
      clubAssignmentMode: 'self_pick',
      hidePreDrawnRoster: true,
      clubs: preDeployClubs,
      existingClubPlayers,
    });
    const core = assembler.assembleCoreState({
      context: ctx,
      session: null,
      picks: [],
      openLot: null,
      openLotBids: [],
      shortlists: [],
      events: [],
      viewerClubId: 'club-occupied',
      includeAllShortlists: false,
    });

    // MEMBER e COMMISSIONER não podem ver picks, pré-alocações, seed determinística nem balancedSimulation do clube vago
    const coreWithSim = {
      ...core,
      balancedSimulation: {
        engineVersion: '1.0.0',
        configVersion: 1,
        isDryRun: true as const,
        snapshotFingerprint: 'fp-secret',
        seed: 'SECRET-SEED-2026',
        orderedClubIds: ['club-occupied', 'club-vacant'],
        clubResults: [],
        surplusPlayers: [],
        metrics: {
          overallAverageOvr: 91.5,
          highestClubAvgOvr: 93,
          lowestClubAvgOvr: 90,
          ovrSpread: 3,
          totalAssignedPlayers: 2,
          totalPreAllocatedUsed: 1,
          totalDrawnPlayers: 1,
          surplusCount: 0,
          duplicatePlayersCount: 0,
          swapsPerformed: 0,
          clubsMeetingAllRules: 2,
          totalClubs: 2,
        },
        ruleAudits: [],
        isFullyCompliant: true,
        hasHardRuleFailures: false,
      },
    };
    for (const role of [
      FederationMemberRole.MEMBER,
      FederationMemberRole.COMMISSIONER,
    ]) {
      const wire = assembler.buildWireResponse({
        context: ctx,
        session: null,
        roomState: coreWithSim,
        viewerUserId: 'user-non-admin',
        viewerRole: role,
        viewerClubId: 'club-occupied',
        serverNowMs: NOW.getTime(),
      });
      expect(wire.roomState.picks.map((p) => p.clubId)).toEqual([
        'club-occupied',
      ]);
      expect(wire.roomState.preAllocations).toEqual([]);
      expect(wire.roomState.config.seed).toBe('');
      expect(wire.roomState.config.snapshotFingerprint).toBe('');
      expect(wire.roomState.balancedSimulation).toBeNull();
      expect(
        wire.roomState.clubs.find((c) => c.id === 'club-vacant')
          ?.isRosterMasked,
      ).toBe(true);
      expect(
        wire.roomState.clubs.find((c) => c.id === 'club-occupied')
          ?.isRosterMasked,
      ).toBe(false);
    }

    // OWNER e ADMIN veem todos os picks, seed e balancedSimulation sem mascaramento
    for (const adminRole of [
      FederationMemberRole.OWNER,
      FederationMemberRole.ADMIN,
    ]) {
      const adminWire = assembler.buildWireResponse({
        context: ctx,
        session: null,
        roomState: coreWithSim,
        viewerUserId: 'staff-admin',
        viewerRole: adminRole,
        viewerClubId: null,
        serverNowMs: NOW.getTime(),
      });
      expect(adminWire.roomState.picks).toHaveLength(2);
      expect(adminWire.roomState.preAllocations).toHaveLength(1);
      expect(adminWire.roomState.config.seed).toBe('SEED-1');
      expect(adminWire.roomState.balancedSimulation).not.toBeNull();
      expect(
        adminWire.roomState.clubs.every((c) => c.isRosterMasked === false),
      ).toBe(true);
    }

    // club_draw, admin_assign e post_deploy NUNCA mascaram picks
    for (const unmaskedCase of [
      {
        clubAssignmentMode: 'club_draw' as const,
        executionTiming: 'pre_deploy' as const,
      },
      {
        clubAssignmentMode: 'admin_assign' as const,
        executionTiming: 'pre_deploy' as const,
      },
      {
        clubAssignmentMode: 'self_pick' as const,
        executionTiming: 'post_deploy' as const,
      },
    ]) {
      const unmaskedCtx = makeContext({
        draftMode: 'balanced_auto',
        executionTiming: unmaskedCase.executionTiming,
        seasonStatus: 'active',
        clubAssignmentMode: unmaskedCase.clubAssignmentMode,
        hidePreDrawnRoster: true,
        clubs: preDeployClubs,
        existingClubPlayers,
      });
      const unmaskedCore = assembler.assembleCoreState({
        context: unmaskedCtx,
        session: null,
        picks: [],
        openLot: null,
        openLotBids: [],
        shortlists: [],
        events: [],
        viewerClubId: null,
        includeAllShortlists: false,
      });
      const unmaskedWire = assembler.buildWireResponse({
        context: unmaskedCtx,
        session: null,
        roomState: unmaskedCore,
        viewerUserId: 'user-other',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: null,
        serverNowMs: NOW.getTime(),
      });
      expect(unmaskedWire.roomState.config.seed).toBe('SEED-1');
      expect(
        unmaskedWire.roomState.clubs.every((c) => c.isRosterMasked === false),
      ).toBe(true);
    }

    // Temporada finished nunca mascara (histórico público)
    const finishedCtx = makeContext({
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
      seasonStatus: 'finished',
      clubAssignmentMode: 'self_pick',
      hidePreDrawnRoster: true,
      clubs: preDeployClubs,
      existingClubPlayers,
    });
    const finishedCore = assembler.assembleCoreState({
      context: finishedCtx,
      session: null,
      picks: [],
      openLot: null,
      openLotBids: [],
      shortlists: [],
      events: [],
      viewerClubId: null,
      includeAllShortlists: false,
    });
    const finishedMemberWire = assembler.buildWireResponse({
      context: finishedCtx,
      session: null,
      roomState: finishedCore,
      viewerUserId: 'user-other',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: null,
      serverNowMs: NOW.getTime(),
    });
    expect(finishedMemberWire.roomState.picks).toHaveLength(2);
    expect(
      finishedMemberWire.roomState.clubs.every(
        (c) => c.isRosterMasked === false,
      ),
    ).toBe(true);
  });

  it('FIN-CAP-01 / DRF-FIN-01 / A13-12 (A14-02, A14-11): propaga salaryCap/ovrSalaryTiers no configSnapshot, clubDrawPending e openingAuctionFeasibility no wire', () => {
    const ctx = makeContext({
      draftMode: 'opening_auction',
      clubAssignmentMode: 'club_draw',
      seasonStatus: 'draft',
    });
    ctx.hasLockedClubDrawSession = false;
    ctx.season.financesConfig = {
      ...ctx.season.financesConfig,
      salariesEnabled: true,
      salaryCapEnabled: true,
      salaryCapAmount: 1_500_000,
      salaryCapExceedAction: 'block_signings',
      ovrReferenceValueEnabled: false,
      ovrReferenceValueTiers: [],
    };
    ctx.season.draftConfig = {
      ...ctx.season.draftConfig,
      fixedOpeningBid: 10_000_000,
      minReservePerRemainingSlot: 10_000_000,
    };

    const parsed = assembler.parseSeasonDraftSetup(ctx);
    expect(parsed.salaryCapEnabled).toBe(true);
    expect(parsed.salaryCapAmount).toBe(1_500_000);
    expect(parsed.salaryCapExceedAction).toBe('block_signings');
    expect(parsed.ovrSalaryTiers.length).toBeGreaterThan(0);

    const core = assembler.assembleCoreState({
      context: ctx,
      session: null,
      picks: [],
      openLot: null,
      openLotBids: [],
      shortlists: [],
      events: [],
      viewerClubId: null,
      includeAllShortlists: false,
    });
    const wire = assembler.buildWireResponse({
      context: ctx,
      session: null,
      roomState: core,
      viewerUserId: 'owner-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
      serverNowMs: NOW.getTime(),
    });

    expect(wire.clubAssignmentMode).toBe('club_draw');
    expect(wire.clubDrawPending).toBe(true);
    expect(wire.timezone).toBe('America/Sao_Paulo');
    expect(wire.openingAuctionFeasibility).not.toBeNull();
    expect(wire.openingAuctionFeasibility?.feasible).toBe(false);
    expect(wire.roomState.config.salaryCapEnabled).toBe(true);
    expect(wire.roomState.config.salaryCapAmount).toBe(1_500_000);
    expect(wire.roomState.config.salaryCapExceedAction).toBe('block_signings');
  });

  it('PLT-TIM-01 / TRN-AGE-01 (A14-17): propaga Federation.timezone customizado no wire e growthType de cada atleta na pool', () => {
    const ctx = makeContext({ draftMode: 'snake' });
    ctx.federation.timezone = 'Europe/Lisbon';
    ctx.players[0] = { ...ctx.players[0], growthType: 51 };
    ctx.players[1] = { ...ctx.players[1], growthType: null };

    const core = assembler.assembleCoreState({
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
    const wire = assembler.buildWireResponse({
      context: ctx,
      session: null,
      roomState: core,
      viewerUserId: 'user-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      serverNowMs: NOW.getTime(),
    });

    expect(wire.timezone).toBe('Europe/Lisbon');
    expect(wire.roomState.pool.find((p) => p.id === 'p-1')?.growthType).toBe(
      51,
    );
    expect(wire.roomState.pool.find((p) => p.id === 'p-2')?.growthType).toBe(
      null,
    );
  });

  it('FIN-AUT-01 [regressão 6C]: após encerramento de opening_auction (completed), volta a mascarar saldos rivais sob club_and_admins para member e commissioner', () => {
    const ctx = makeContext({
      draftMode: 'opening_auction',
      balanceVisibility: 'club_and_admins',
      seasonStatus: 'active',
    });
    const blueprint = assembler.buildInitialBlueprint({ context: ctx });
    const completedSession = new DraftSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        kind: 'initial',
        mode: 'opening_auction',
        status: 'completed',
        allowVacantClubs: false,
        configVersion: 1,
        configSnapshot: blueprint.configSnapshot,
        snapshotFingerprint: blueprint.snapshotFingerprint,
        clubOrder: ['club-1', 'club-2'],
        schedule: [],
        currentSlotIndex: 0,
        turnStartedAt: null,
        turnEndsAt: null,
        pausedRemainingMs: null,
        rerollCount: 0,
        balancedPreview: null,
        sequence: 10,
        version: 10,
        startedAt: NOW,
        completedAt: NOW,
        createdAt: NOW,
        updatedAt: NOW,
      },
      'sess-completed',
    );
    const core = assembler.assembleCoreState({
      context: ctx,
      session: completedSession,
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
      session: completedSession,
      roomState: core,
      viewerUserId: 'user-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      serverNowMs: NOW.getTime(),
    });
    const commissionerWire = assembler.buildWireResponse({
      context: ctx,
      session: completedSession,
      roomState: core,
      viewerUserId: 'user-comm',
      viewerRole: FederationMemberRole.COMMISSIONER,
      viewerClubId: 'club-1',
      serverNowMs: NOW.getTime(),
    });
    const ownerWire = assembler.buildWireResponse({
      context: ctx,
      session: completedSession,
      roomState: core,
      viewerUserId: 'user-owner',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
      serverNowMs: NOW.getTime(),
    });

    // Próprio clube visível; clube rival mascarado em 0 para member e commissioner pós-draft
    expect(memberWire.roomState.clubs[0]?.availableBalance).toBe(40_000_000);
    expect(memberWire.roomState.clubs[1]?.availableBalance).toBe(0);
    expect(memberWire.roomState.clubs[1]?.remainingBudget).toBe(0);
    expect(memberWire.roomState.clubs[1]?.escrowReserved).toBe(0);

    expect(commissionerWire.roomState.clubs[0]?.availableBalance).toBe(
      40_000_000,
    );
    expect(commissionerWire.roomState.clubs[1]?.availableBalance).toBe(0);
    expect(commissionerWire.roomState.clubs[1]?.remainingBudget).toBe(0);

    // Owner continua vendo todos os saldos
    expect(ownerWire.roomState.clubs[1]?.availableBalance).toBe(50_000_000);
  });
});
