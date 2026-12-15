import { DomainError } from 'src/shared/domain/errors/domain.error';
import { SquadGamePlan } from './squad-game-plan.entity';
import { buildPresetPlan364B } from '../services/pes6-tactics.service';
import { SquadGamePlanSnapshotData } from '../types/squad-game-plan.types';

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

  it('SQD-TAC-01: cria agregado válido com version=1, atualiza táticas e alterna plano ativo incrementando versão', () => {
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
      'sgp-1',
    );

    expect(plan.id).toBe('sgp-1');
    expect(plan.version).toBe(1);
    expect(plan.activePlanId).toBe('plan_a');

    // Troca plano ativo mantendo CB Overlap válido (slot 1 também é CB em 4-3-3 A)
    plan.switchActivePlan('plan_b', t1);
    expect(plan.activePlanId).toBe('plan_b');
    expect(plan.cbOverlapStarterIndex).toBe(1);
    expect(plan.version).toBe(2);

    // Atualiza táticas com novo plano
    const updatedData = makeValidData();
    updatedData.activePlanId = 'plan_c';
    updatedData.strategyAuto = true;
    plan.updateTactics({
      data: updatedData,
      rosterPlayerIds: new Set(updatedData.starterPlayerIds),
      updatedAt: t1,
    });
    expect(plan.activePlanId).toBe('plan_c');
    expect(plan.strategyAuto).toBe(true);
    expect(plan.version).toBe(3);
  });

  it('SQD-TAC-01: zera cbOverlapStarterIndex ao alternar para plano onde o slot não é zagueiro', () => {
    const data = makeValidData();
    // Em 4-4-2 A slot 2 = CB(1). No plan_b vamos fazer slot 2 ser RB(9) e slot 3 ser CB(1)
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
      'sgp-2',
    );
    expect(plan.cbOverlapStarterIndex).toBe(2);

    plan.switchActivePlan('plan_b', t1);
    expect(plan.activePlanId).toBe('plan_b');
    expect(plan.cbOverlapStarterIndex).toBe(0);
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
