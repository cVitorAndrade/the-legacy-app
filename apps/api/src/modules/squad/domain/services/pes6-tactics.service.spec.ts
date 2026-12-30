import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  PES6_FORMATION_PRESETS,
  ParsedOptFormation,
  Pes6GamePlanId,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import {
  SquadSeedPlayerCandidate,
  buildInitialSquadGamePlan364B,
  buildPresetPlan364B,
  canUserEditClubSquad,
  detectFormationPresetId,
  findFirstUnusedShirtNumber,
  reconcileSquadGamePlanWithRoster,
  swapPlanWithPrimary,
  validateSquadTactics364B,
} from './pes6-tactics.service';
import { SquadGamePlanSnapshotData } from '../types/squad-game-plan.types';

function makeAttrs99(overrides?: Partial<Pes6Attributes99>): Pes6Attributes99 {
  const base = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    base[key] = 75;
  }
  return { ...base, ...overrides };
}

function makeRoster(count = 16): SquadSeedPlayerCandidate[] {
  const positions: Pes6Position[] = [
    'GK',
    'CB',
    'CB',
    'SB',
    'SB',
    'DM',
    'SM',
    'SM',
    'AM',
    'CF',
    'CF',
    'GK',
    'CB',
    'CM',
    'WF',
    'CF',
  ];
  return Array.from({ length: count }, (_, idx) => {
    const pos = positions[idx % positions.length];
    return {
      playerId: `p-${idx + 1}`,
      optSlotIndex: idx,
      registeredPosition: pos,
      playablePositions: [pos],
      overall: 85 - idx,
      attributes99: makeAttrs99({
        freeKickAccuracy: idx === 8 ? 92 : 70,
        curling: idx === 8 ? 90 : 70,
        longPassAccuracy: idx === 6 ? 91 : 70,
        shotAccuracy: idx === 9 ? 94 : 70,
        mentality: idx === 1 ? 95 : 75,
      }),
    };
  });
}

function makeValidSnapshot(formationId = '4-4-2 A'): SquadGamePlanSnapshotData {
  const starters = Array.from({ length: 11 }, (_, idx) => `p-${idx + 1}`);
  return {
    activePlanId: 'plan_a',
    starterPlayerIds: starters,
    setPieces: {
      longFreeKick: starters[8],
      shortFreeKick: starters[8],
      leftCorner: starters[6],
      rightCorner: starters[7],
      penalty: starters[9],
      captain: starters[1],
    },
    quickStrategies: [6, 7, 8, 10],
    cbOverlapStarterIndex: 1,
    strategyAuto: false,
    plans: {
      plan_a: buildPresetPlan364B('plan_a', formationId),
      plan_b: buildPresetPlan364B('plan_b', '4-3-3 A'),
      plan_c: buildPresetPlan364B('plan_c', '5-3-2 A'),
    },
  };
}

describe('pes6-tactics.service (SQD-TAC-01, SQD-AUT-01, SQD-ELE-02)', () => {
  it('SQD-TAC-01: valida com sucesso todos os 21 presets oficiais do PES 6', () => {
    const presetNames = Object.keys(PES6_FORMATION_PRESETS);
    expect(presetNames).toHaveLength(21);

    for (const presetName of presetNames) {
      const snapshot = makeValidSnapshot(presetName);
      const rosterSet = new Set(snapshot.starterPlayerIds);
      const result = validateSquadTactics364B(snapshot, rosterSet);
      expect(result).toEqual({ valid: true, violations: [] });
      expect(detectFormationPresetId(snapshot.plans.plan_a.slots)).toBe(
        presetName,
      );
    }
  });

  it('SQD-TAC-01: rejeita violações de escalação, cobradores, estratégias rápidas e CB Overlap', () => {
    const base = makeValidSnapshot();
    const rosterSet = new Set(base.starterPlayerIds);

    // Titular fora do elenco
    const foreignStarter = {
      ...base,
      starterPlayerIds: ['foreign-id', ...base.starterPlayerIds.slice(1)],
    };
    expect(validateSquadTactics364B(foreignStarter, rosterSet).valid).toBe(
      false,
    );

    // Titulares duplicados
    const dupStarters = {
      ...base,
      starterPlayerIds: ['p-1', 'p-1', ...base.starterPlayerIds.slice(2)],
    };
    expect(validateSquadTactics364B(dupStarters, rosterSet).valid).toBe(false);

    // Cobrador fora dos 11 titulares
    const benchCaptain = {
      ...base,
      setPieces: { ...base.setPieces, captain: 'p-12' },
    };
    expect(validateSquadTactics364B(benchCaptain, rosterSet).valid).toBe(false);

    // Quick strategy fora de 0..11
    const badQuick = {
      ...base,
      quickStrategies: [0, 12, 0, 0] as [number, number, number, number],
    };
    expect(validateSquadTactics364B(badQuick, rosterSet).valid).toBe(false);

    // CB Overlap apontando para atacante (slot 9 = CF roleCode 40)
    const badCbOverlap = {
      ...base,
      cbOverlapStarterIndex: 9,
    };
    expect(validateSquadTactics364B(badCbOverlap, rosterSet).valid).toBe(false);

    // Regra D2 (A16-05, A16-11): CB Overlap > 0 sem código 6 em quickStrategies é rejeitado
    const cbWithoutCode6 = {
      ...base,
      quickStrategies: [0, 7, 8, 10] as [number, number, number, number],
      cbOverlapStarterIndex: 1,
    };
    expect(validateSquadTactics364B(cbWithoutCode6, rosterSet).valid).toBe(
      false,
    );

    // Regra D2: CB Overlap validado contra plan_a mesmo quando activePlanId = plan_b
    const cbActivePlanB = makeValidSnapshot();
    const customB = buildPresetPlan364B('plan_b', '4-3-3 A');
    const s1 = { ...customB.slots[1] };
    const s3 = { ...customB.slots[3] };
    customB.slots[1] = { ...s3, slotIndex: 1 };
    customB.slots[3] = { ...s1, slotIndex: 3 };
    cbActivePlanB.plans.plan_b = customB;
    cbActivePlanB.activePlanId = 'plan_b';
    cbActivePlanB.cbOverlapStarterIndex = 1; // Slot 1 continua CB no plan_a!
    expect(validateSquadTactics364B(cbActivePlanB, rosterSet).valid).toBe(true);
  });

  it('SQD-TAC-01: rejeita violações rígidas de slot GK, role duplicado, exclusividade LWB/RWB, limites DEF/MID/ATT, clamping X/Y e setas > 2', () => {
    const rosterSet = new Set(makeValidSnapshot().starterPlayerIds);

    // GK com coordenadas não nulas
    const gkCoords = makeValidSnapshot();
    gkCoords.plans.plan_a.slots[0].pesX = 5;
    expect(validateSquadTactics364B(gkCoords, rosterSet).valid).toBe(false);

    // GK com seta diagonal (bit 1 = 0x02, fora de 0x11)
    const gkBadArrow = makeValidSnapshot();
    gkBadArrow.plans.plan_a.slots[0].attackArrows = 0x02;
    expect(validateSquadTactics364B(gkBadArrow, rosterSet).valid).toBe(false);

    // GK com setas horizontais permitidas (← e → = 0x11)
    const gkOkArrow = makeValidSnapshot();
    gkOkArrow.plans.plan_a.slots[0].attackArrows = 0x11;
    expect(validateSquadTactics364B(gkOkArrow, rosterSet).valid).toBe(true);

    // Jogador de linha com 3 setas ativas (máximo PES 6 = 2)
    const threeArrows = makeValidSnapshot();
    threeArrows.plans.plan_a.slots[5].attackArrows = 0b0000_0111;
    expect(validateSquadTactics364B(threeArrows, rosterSet).valid).toBe(false);

    // RoleCode duplicado
    const dupRole = makeValidSnapshot();
    dupRole.plans.plan_a.slots[2].roleCode =
      dupRole.plans.plan_a.slots[1].roleCode;
    expect(validateSquadTactics364B(dupRole, rosterSet).valid).toBe(false);

    // Exclusividade lateral: LWB (15) + LB (8)
    const lwbConflict = makeValidSnapshot();
    // Em 4-4-2 A: slot 4 = LB(8), slot 7 = LM(22). Troca slot 7 para LWB(15) mantendo LB(8)
    lwbConflict.plans.plan_a.slots[7] = {
      ...lwbConflict.plans.plan_a.slots[7],
      roleCode: 15,
      pesX: 22,
      pesY: 25,
    };
    expect(validateSquadTactics364B(lwbConflict, rosterSet).valid).toBe(false);

    // Exclusividade lateral: RWB (16) + RM (23)
    const rwbConflict = makeValidSnapshot();
    // Troca slot 3 (RB=9) para CB(3) e slot 5 (DM=12) para RWB(16) mantendo RM(23) no slot 6
    rwbConflict.plans.plan_a.slots[3] = {
      ...rwbConflict.plans.plan_a.slots[3],
      roleCode: 3,
      pesX: 9,
      pesY: 52,
    };
    rwbConflict.plans.plan_a.slots[5] = {
      ...rwbConflict.plans.plan_a.slots[5],
      roleCode: 16,
      pesX: 22,
      pesY: 75,
    };
    expect(validateSquadTactics364B(rwbConflict, rosterSet).valid).toBe(false);

    // Limite DEF < 2 (apenas 1 defensor)
    const tooFewDef = makeValidSnapshot('3-5-2 A');
    // Em 3-5-2 A, slots 1,2,3 são DEF. Troca slots 2 e 3 para DM(10) e CM(17) -> DEF=1, MID=7
    tooFewDef.plans.plan_a.slots[2] = {
      ...tooFewDef.plans.plan_a.slots[2],
      roleCode: 10,
      pesX: 20,
      pesY: 40,
    };
    tooFewDef.plans.plan_a.slots[3] = {
      ...tooFewDef.plans.plan_a.slots[3],
      roleCode: 17,
      pesX: 25,
      pesY: 60,
    };
    expect(validateSquadTactics364B(tooFewDef, rosterSet).valid).toBe(false);

    // Coordenada X fora do setor (DEF max = 15)
    const badDefX = makeValidSnapshot();
    badDefX.plans.plan_a.slots[1].pesX = 16;
    expect(validateSquadTactics364B(badDefX, rosterSet).valid).toBe(false);

    // Coordenada Y fora do flanco esquerdo (LB max = 50)
    const badLeftFlank = makeValidSnapshot();
    badLeftFlank.plans.plan_a.slots[4].pesY = 51;
    expect(validateSquadTactics364B(badLeftFlank, rosterSet).valid).toBe(false);

    // Coordenada Y fora do flanco direito (RB min = 54)
    const badRightFlank = makeValidSnapshot();
    badRightFlank.plans.plan_a.slots[3].pesY = 53;
    expect(validateSquadTactics364B(badRightFlank, rosterSet).valid).toBe(
      false,
    );

    // Slot nulo dentro do array -> rejeitado com violação em vez de TypeError
    const nullSlot = makeValidSnapshot();
    nullSlot.plans.plan_a.slots[2] =
      null as unknown as (typeof nullSlot.plans.plan_a.slots)[number];
    const nullSlotRes = validateSquadTactics364B(nullSlot, rosterSet);
    expect(nullSlotRes.valid).toBe(false);
    expect(
      nullSlotRes.violations.some((v) => v.field.includes('slots[2]')),
    ).toBe(true);

    // formationId vazio ou acima de 40 caracteres -> rejeitado
    const emptyFormationId = makeValidSnapshot();
    emptyFormationId.plans.plan_a.formationId = '   ';
    expect(validateSquadTactics364B(emptyFormationId, rosterSet).valid).toBe(
      false,
    );

    const longFormationId = makeValidSnapshot();
    longFormationId.plans.plan_a.formationId = 'A'.repeat(41);
    expect(validateSquadTactics364B(longFormationId, rosterSet).valid).toBe(
      false,
    );

    // Regra A16-11: CWP(4) e ASW(5) simultâneos são rejeitados no mesmo plano
    const dualSweeper = makeValidSnapshot();
    dualSweeper.plans.plan_a.slots[1] = {
      ...dualSweeper.plans.plan_a.slots[1],
      roleCode: 4,
      pesX: 5,
      pesY: 50,
    };
    dualSweeper.plans.plan_a.slots[2] = {
      ...dualSweeper.plans.plan_a.slots[2],
      roleCode: 5,
      pesX: 5,
      pesY: 54,
    };
    expect(validateSquadTactics364B(dualSweeper, rosterSet).valid).toBe(false);
  });

  it('SQD-TAC-01 (A16-05, A16-06): swapPlanWithPrimary e reconcileSquadGamePlanWithRoster preservam invariantes 364B', () => {
    const base = makeValidSnapshot('4-4-2 A');
    const swapped = swapPlanWithPrimary(base, 'plan_c');
    expect(swapped.activePlanId).toBe('plan_a');
    expect(swapped.plans.plan_a.formationId).toBe('5-3-2 A');
    expect(swapped.plans.plan_c.formationId).toBe('4-4-2 A');
    expect(
      validateSquadTactics364B(swapped, new Set(swapped.starterPlayerIds))
        .valid,
    ).toBe(true);

    const roster = makeRoster(14);
    const reducedRoster = roster.filter(
      (p) => p.playerId !== 'p-1' && p.playerId !== 'p-10',
    );
    const reconciled = reconcileSquadGamePlanWithRoster({
      existing: base,
      roster: reducedRoster,
    });
    expect(reconciled).not.toBeNull();
    expect(reconciled!.changed).toBe(true);
    expect(reconciled!.replacedPlayerIds).toEqual(['p-1', 'p-10']);
    // Slot 0 (GK) recebe o goleiro reserva p-12!
    expect(reconciled!.data.starterPlayerIds[0]).toBe('p-12');
    expect(
      validateSquadTactics364B(
        reconciled!.data,
        new Set(reducedRoster.map((p) => p.playerId)),
      ).valid,
    ).toBe(true);
  });

  it('SQD-TAC-01: buildInitialSquadGamePlan364B herda layout .opt com XI ótimo por padrão (nunca põe linha no gol) e só preserva slots crus com preserveOptStarterSlots=true + GK no slot 0', () => {
    const roster = makeRoster(16);
    const rosterSet = new Set(roster.map((r) => r.playerId));

    // Sem formação .opt -> gera 4-4-2 A ótimo e válido
    const generated = buildInitialSquadGamePlan364B({ roster });
    expect(generated.activePlanId).toBe('plan_a');
    expect(generated.plans.plan_a.formationId).toBe('4-4-2 A');
    expect(generated.starterPlayerIds[0]).toBe('p-1'); // GK no slot 0
    expect(validateSquadTactics364B(generated, rosterSet).valid).toBe(true);

    // Com formação .opt válida -> preserva planos e estratégias rápidas do binário
    const planA = buildPresetPlan364B('plan_a', '4-3-3 A');
    const planB = buildPresetPlan364B('plan_b', '3-5-2 A');
    const planC = buildPresetPlan364B('plan_c', '5-4-1 A');
    const optFormation: ParsedOptFormation = {
      optClubIndex: 10,
      quickStrategies: [2, 6, 7, 8],
      cbOverlapStarterIndex: 1,
      strategyAuto: true,
      setPieces: {
        longFreeKick: 8,
        shortFreeKick: 8,
        leftCorner: 6,
        rightCorner: 7,
        penalty: 9,
        captain: 1,
      },
      plans: {
        plan_a: {
          planId: 'plan_a' as Pes6GamePlanId,
          slots: planA.slots,
          teamSettings: {
            backLine: 'A',
            pressure: 'A',
            offsideTrap: 'B',
            counterAttack: 'C',
          },
        },
        plan_b: {
          planId: 'plan_b' as Pes6GamePlanId,
          slots: planB.slots,
          teamSettings: planB.teamSettings,
        },
        plan_c: {
          planId: 'plan_c' as Pes6GamePlanId,
          slots: planC.slots,
          teamSettings: planC.teamSettings,
        },
      },
    };

    // Caso crítico de elenco sorteado (pre_deploy): optSlotIndex=0 é um CF e o GK está em optSlotIndex=5.
    // Com preserveOptStarterSlots=false (padrão) OU mesmo true (pois slot 0 não é GK), o GK DEVE ocupar o slot 0.
    const shuffledRoster = roster.map((p) => {
      if (p.playerId === 'p-1') return { ...p, optSlotIndex: 5 }; // GK
      if (p.playerId === 'p-6') return { ...p, optSlotIndex: 0 }; // DM
      return p;
    });

    const inheritedDrafted = buildInitialSquadGamePlan364B({
      roster: shuffledRoster,
      optFormation,
      preserveOptStarterSlots: false,
    });
    expect(inheritedDrafted.plans.plan_a.formationId).toBe('4-3-3 A');
    expect(inheritedDrafted.quickStrategies).toEqual([2, 6, 7, 8]);
    expect(inheritedDrafted.cbOverlapStarterIndex).toBe(1);
    expect(inheritedDrafted.strategyAuto).toBe(true);
    expect(inheritedDrafted.plans.plan_a.teamSettings.backLine).toBe('A');
    expect(inheritedDrafted.starterPlayerIds[0]).toBe('p-1'); // GK garantido no gol!
    expect(validateSquadTactics364B(inheritedDrafted, rosterSet).valid).toBe(
      true,
    );

    // Mesmo com preserveOptStarterSlots=true, se optSlotIndex=0 não for GK, cai para XI ótimo com GK no gol
    const guardOutfielderInGoal = buildInitialSquadGamePlan364B({
      roster: shuffledRoster,
      optFormation,
      preserveOptStarterSlots: true,
    });
    expect(guardOutfielderInGoal.starterPlayerIds[0]).toBe('p-1');

    // Com elenco original .opt (GK em optSlotIndex=0) e preserveOptStarterSlots=true, preserva ordem exata 0..10
    const preservedOpt = buildInitialSquadGamePlan364B({
      roster,
      optFormation,
      preserveOptStarterSlots: true,
    });
    expect(preservedOpt.starterPlayerIds).toEqual(
      roster.slice(0, 11).map((p) => p.playerId),
    );
    expect(preservedOpt.setPieces.penalty).toBe('p-10');
    expect(validateSquadTactics364B(preservedOpt, rosterSet).valid).toBe(true);
  });

  it('SQD-AUT-01: matriz de autorização restringe escrita a técnico do clube e owner/admin (comissário somente leitura)', () => {
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
        targetClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.ADMIN,
        viewerClubId: 'club-2',
        targetClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: 'club-2',
        targetClubId: 'club-1',
      }),
    ).toBe(false);
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: 'club-1',
        targetClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        targetClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-2',
        targetClubId: 'club-1',
      }),
    ).toBe(false);
    expect(
      canUserEditClubSquad({
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: null,
        targetClubId: 'club-1',
      }),
    ).toBe(false);
  });

  it('SQD-ELE-02: findFirstUnusedShirtNumber respeita limites 1..99', () => {
    expect(findFirstUnusedShirtNumber(new Set())).toBe(99);
    expect(findFirstUnusedShirtNumber(new Set([99]))).toBe(98);
    const allUsed = new Set(Array.from({ length: 99 }, (_, i) => i + 1));
    expect(findFirstUnusedShirtNumber(allUsed)).toBeNull();
  });
});
