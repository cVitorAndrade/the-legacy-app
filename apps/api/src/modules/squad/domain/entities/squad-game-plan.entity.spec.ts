import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { SquadGamePlan } from './squad-game-plan.entity';
import {
  SquadSeedPlayerCandidate,
  buildPresetPlan364B,
} from '../services/pes6-tactics.service';
import { SquadGamePlanSnapshotData } from '../types/squad-game-plan.types';

function makeAttrs99(): Pes6Attributes99 {
  const base = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    base[key] = 75;
  }
  return base;
}

function makeValidData(): SquadGamePlanSnapshotData {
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
    quickStrategies: [0, 6, 7, 8],
    cbOverlapStarterIndex: 1,
    strategyAuto: false,
    plans: {
      plan_a: buildPresetPlan364B('plan_a', '4-4-2 A'),
      plan_b: buildPresetPlan364B('plan_b', '4-3-3 A'),
      plan_c: buildPresetPlan364B('plan_c', '5-3-2 A'),
    },
  };
}

describe('SquadGamePlan entity (SQD-TAC-01)', () => {
  const t0 = new Date('2026-12-14T10:00:00.000Z');
  const t1 = new Date('2026-12-14T11:00:00.000Z');
  const t2 = new Date('2026-12-14T12:00:00.000Z');

  it('SQD-TAC-01 (D2): cria agregado válido com version=1, preserva cbOverlapStarterIndex no Plano A ao alternar aba de edição e atualiza táticas', () => {
    const data = makeValidData();
    // Em 4-4-2 A slot 2 é CB(1). No plan_b trocamos slot 2 para RB(9) — switchActivePlan NÃO deve zerar cbOverlapStarterIndex (D2: vinculado ao plan_a)
    const customPlanB = buildPresetPlan364B('plan_b', '4-3-3 A');
    const slot2Orig = { ...customPlanB.slots[2] };
    const slot3Orig = { ...customPlanB.slots[3] };
    customPlanB.slots[2] = { ...slot3Orig, slotIndex: 2 };
    customPlanB.slots[3] = { ...slot2Orig, slotIndex: 3 };
    data.plans.plan_b = customPlanB;
    data.cbOverlapStarterIndex = 2;

    const plan = new SquadGamePlan(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        ...data,
        createdAt: t0,
        updatedAt: t0,
      },
      'sgp-1',
    );

    expect(plan.id).toBe('sgp-1');
    expect(plan.version).toBe(1);
    expect(plan.activePlanId).toBe('plan_a');

    // Alternar para plan_b preserva cbOverlapStarterIndex=2 (pois slot 2 continua CB no plan_a)
    plan.switchActivePlan('plan_b', t1);
    expect(plan.activePlanId).toBe('plan_b');
    expect(plan.cbOverlapStarterIndex).toBe(2);
    expect(plan.version).toBe(2);

    // Atualiza táticas com novo plano
    const updatedData = makeValidData();
    updatedData.activePlanId = 'plan_c';
    updatedData.strategyAuto = true;
    plan.updateTactics({
      data: updatedData,
      rosterPlayerIds: new Set(updatedData.starterPlayerIds),
      updatedAt: t2,
    });
    expect(plan.activePlanId).toBe('plan_c');
    expect(plan.strategyAuto).toBe(true);
    expect(plan.version).toBe(3);
  });

  it('SQD-TAC-01 (D1, A16-05): promotePlanToPrimary troca plan_b/plan_c com plan_a e sanitiza cbOverlapStarterIndex contra o novo Plano A', () => {
    const data = makeValidData();
    const customPlanB = buildPresetPlan364B('plan_b', '4-3-3 A');
    // Coloca RB(9) no slot 2 do plan_b para testar sanitização de cbOverlapStarterIndex quando plan_b vira plan_a
    const slot2Orig = { ...customPlanB.slots[2] };
    const slot3Orig = { ...customPlanB.slots[3] };
    customPlanB.slots[2] = { ...slot3Orig, slotIndex: 2 };
    customPlanB.slots[3] = { ...slot2Orig, slotIndex: 3 };
    data.plans.plan_b = customPlanB;
    data.cbOverlapStarterIndex = 2;

    const plan = new SquadGamePlan(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        ...data,
        createdAt: t0,
        updatedAt: t0,
      },
      'sgp-2',
    );

    plan.promotePlanToPrimary('plan_b', t1);
    expect(plan.activePlanId).toBe('plan_a');
    expect(plan.plans.plan_a.formationId).toBe('4-3-3 A');
    expect(plan.plans.plan_a.planId).toBe('plan_a');
    expect(plan.plans.plan_b.formationId).toBe('4-4-2 A');
    expect(plan.plans.plan_b.planId).toBe('plan_b');
    // Slot 2 no novo plan_a agora é RB(9), não CB -> cbOverlapStarterIndex sanitizado para 0
    expect(plan.cbOverlapStarterIndex).toBe(0);
    expect(plan.version).toBe(2);

    // Promover plan_c (5-3-2 A)
    plan.promotePlanToPrimary('plan_c', t2);
    expect(plan.plans.plan_a.formationId).toBe('5-3-2 A');
    expect(plan.plans.plan_c.formationId).toBe('4-3-3 A');
    expect(plan.version).toBe(3);
  });

  it('SQD-TAC-01 (A16-06): reconcileWithRoster substitui titulares removidos pelo melhor reserva e mantém versão se elenco estiver consistente', () => {
    const data = makeValidData();
    const plan = new SquadGamePlan(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        ...data,
        createdAt: t0,
        updatedAt: t0,
      },
      'sgp-3',
    );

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
      'CF',
      'CB',
    ];
    const fullRoster: SquadSeedPlayerCandidate[] = positions.map(
      (pos, idx) => ({
        playerId: `p-${idx + 1}`,
        optSlotIndex: idx,
        registeredPosition: pos,
        playablePositions: [pos],
        overall: 85 - idx,
        attributes99: makeAttrs99(),
      }),
    );

    // Sem saída -> no-op, não incrementa versão
    const unchanged = plan.reconcileWithRoster({
      roster: fullRoster,
      updatedAt: t1,
    });
    expect(unchanged).toEqual({ changed: false, replacedPlayerIds: [] });
    expect(plan.version).toBe(1);

    // Remove p-10 (CF titular e batedor de pênalti) -> deve substituí-lo por p-12 (CF reserva) e corrigir setPieces.penalty
    const rosterAfterSale = fullRoster.filter((p) => p.playerId !== 'p-10');
    const reconciled = plan.reconcileWithRoster({
      roster: rosterAfterSale,
      updatedAt: t2,
    });
    expect(reconciled.changed).toBe(true);
    expect(reconciled.replacedPlayerIds).toEqual(['p-10']);
    expect(plan.starterPlayerIds).not.toContain('p-10');
    expect(plan.starterPlayerIds).toContain('p-12');
    expect(plan.starterPlayerIds).toContain(plan.setPieces.penalty);
    expect(plan.version).toBe(2);
  });

  it('SQD-TAC-01: rejeita construção com IDs vazios, versão <= 0 ou invariante tático violado', () => {
    const data = makeValidData();

    expect(
      () =>
        new SquadGamePlan({
          federationId: '',
          seasonId: 'season-1',
          clubId: 'club-1',
          ...data,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new SquadGamePlan({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          ...data,
          version: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new SquadGamePlan({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          ...data,
          starterPlayerIds: ['p-1'],
        }),
    ).toThrow(DomainError);
  });
});
