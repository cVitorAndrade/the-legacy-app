import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_GAME_PLAN_IDS,
  Pes6GamePlanId,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import { Replace } from 'src/utils/replace';
import {
  SquadSeedPlayerCandidate,
  reconcileSquadGamePlanWithRoster,
  swapPlanWithPrimary,
  validateSquadTactics364B,
} from '../services/pes6-tactics.service';
import {
  SquadGamePlanPlansMap,
  SquadGamePlanSnapshotData,
  SquadSetPieces364B,
} from '../types/squad-game-plan.types';

const VALID_PLAN_IDS: ReadonlySet<string> = new Set(PES6_GAME_PLAN_IDS);

export interface SquadGamePlanProps extends SquadGamePlanSnapshotData {
  federationId: string;
  seasonId: string;
  clubId: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Raiz de agregado da prancheta tática de um clube na temporada (espelho 1:1 dos 364 bytes do PES 6).
 * Regra: SQD-TAC-01.
 */
export class SquadGamePlan {
  private readonly _id: string;
  private props: SquadGamePlanProps;

  constructor(
    props: Replace<
      SquadGamePlanProps,
      {
        version?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.clubId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId e clubId são obrigatórios no SquadGamePlan.',
        { code: 'INVALID_SQUAD_GAME_PLAN' },
      );
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError(
        'A versão do plano tático deve ser um inteiro positivo.',
        { code: 'INVALID_SQUAD_GAME_PLAN' },
      );
    }

    const validation = validateSquadTactics364B(props);
    if (!validation.valid) {
      throw new DomainError(
        validation.violations[0]?.message ??
          'Configuração tática PES 6 (364B) inválida.',
        {
          code: 'INVALID_SQUAD_TACTICS_364B',
          details: { violations: validation.violations },
        },
      );
    }

    const snapshotData: SquadGamePlanSnapshotData = {
      activePlanId: props.activePlanId,
      starterPlayerIds: [...props.starterPlayerIds],
      setPieces: { ...props.setPieces },
      quickStrategies: [...props.quickStrategies] as [
        number,
        number,
        number,
        number,
      ],
      cbOverlapStarterIndex: props.cbOverlapStarterIndex,
      strategyAuto: props.strategyAuto,
      plans: clonePlansMap(props.plans),
    };

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      clubId: props.clubId.trim(),
      ...snapshotData,
      version,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get seasonId(): string {
    return this.props.seasonId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get activePlanId(): Pes6GamePlanId {
    return this.props.activePlanId;
  }
  get starterPlayerIds(): readonly string[] {
    return [...this.props.starterPlayerIds];
  }
  get setPieces(): SquadSetPieces364B {
    return { ...this.props.setPieces };
  }
  get quickStrategies(): [number, number, number, number] {
    return [...this.props.quickStrategies] as [number, number, number, number];
  }
  get cbOverlapStarterIndex(): number {
    return this.props.cbOverlapStarterIndex;
  }
  get strategyAuto(): boolean {
    return this.props.strategyAuto;
  }
  get plans(): SquadGamePlanPlansMap {
    return clonePlansMap(this.props.plans);
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toSnapshotData(): SquadGamePlanSnapshotData {
    return {
      activePlanId: this.props.activePlanId,
      starterPlayerIds: [...this.props.starterPlayerIds],
      setPieces: { ...this.props.setPieces },
      quickStrategies: [...this.props.quickStrategies] as [
        number,
        number,
        number,
        number,
      ],
      cbOverlapStarterIndex: this.props.cbOverlapStarterIndex,
      strategyAuto: this.props.strategyAuto,
      plans: clonePlansMap(this.props.plans),
    };
  }

  /**
   * Atualiza o bloco tático completo validando invariantes PES 6 contra o elenco real do clube.
   */
  updateTactics(params: {
    data: SquadGamePlanSnapshotData;
    rosterPlayerIds: ReadonlySet<string>;
    updatedAt: Date;
  }): void {
    const validation = validateSquadTactics364B(
      params.data,
      params.rosterPlayerIds,
    );
    if (!validation.valid) {
      throw new DomainError(
        validation.violations[0]?.message ??
          'Configuração tática PES 6 (364B) inválida.',
        {
          code: 'INVALID_SQUAD_TACTICS_364B',
          details: { violations: validation.violations },
        },
      );
    }

    this.props = {
      ...this.props,
      activePlanId: params.data.activePlanId,
      starterPlayerIds: [...params.data.starterPlayerIds],
      setPieces: { ...params.data.setPieces },
      quickStrategies: [...params.data.quickStrategies] as [
        number,
        number,
        number,
        number,
      ],
      cbOverlapStarterIndex: params.data.cbOverlapStarterIndex,
      strategyAuto: params.data.strategyAuto,
      plans: clonePlansMap(params.data.plans),
      version: this.props.version + 1,
      updatedAt: params.updatedAt,
    };
  }

  /**
   * Regra: SQD-TAC-01 (A16-05, D2) — alterna o marcador `activePlanId` sem destruir `cbOverlapStarterIndex`,
   * que permanece sempre vinculado ao Plano A (Normal / Slot 0 do bloco 364B).
   */
  switchActivePlan(targetPlanId: Pes6GamePlanId, updatedAt: Date): void {
    if (!VALID_PLAN_IDS.has(targetPlanId)) {
      throw new DomainError(
        `Plano tático inválido: "${String(targetPlanId)}".`,
        { code: 'INVALID_SQUAD_TACTICS_364B' },
      );
    }

    this.props = {
      ...this.props,
      activePlanId: targetPlanId,
      version: this.props.version + 1,
      updatedAt,
    };
  }

  /**
   * Regra: SQD-TAC-01, OPT-EXP-01 (A16-05, D1) — promove `plan_b` ou `plan_c` para `plan_a` (Normal / Slot 0),
   * realizando o swap completo entre os dois planos e validando `cbOverlapStarterIndex` contra o novo `plan_a`.
   */
  promotePlanToPrimary(
    sourcePlanId: 'plan_b' | 'plan_c',
    updatedAt: Date,
  ): void {
    if (sourcePlanId !== 'plan_b' && sourcePlanId !== 'plan_c') {
      throw new DomainError(
        `Apenas plan_b ou plan_c podem ser promovidos para o Plano A (Normal).`,
        { code: 'INVALID_SQUAD_TACTICS_364B' },
      );
    }

    const swapped = swapPlanWithPrimary(this.toSnapshotData(), sourcePlanId);
    const validation = validateSquadTactics364B(swapped);
    if (!validation.valid) {
      throw new DomainError(
        validation.violations[0]?.message ??
          'Configuração tática PES 6 (364B) inválida ao promover plano principal.',
        {
          code: 'INVALID_SQUAD_TACTICS_364B',
          details: { violations: validation.violations },
        },
      );
    }

    this.props = {
      ...this.props,
      activePlanId: 'plan_a',
      cbOverlapStarterIndex: swapped.cbOverlapStarterIndex,
      plans: clonePlansMap(swapped.plans),
      version: this.props.version + 1,
      updatedAt,
    };
  }

  /**
   * Regra: SQD-TAC-01, SQD-ELE-03 (A16-06) — substitui automaticamente titulares removidos do elenco.
   */
  reconcileWithRoster(params: {
    roster: readonly SquadSeedPlayerCandidate[];
    updatedAt: Date;
  }): { changed: boolean; replacedPlayerIds: string[] } {
    const result = reconcileSquadGamePlanWithRoster({
      existing: this.toSnapshotData(),
      roster: params.roster,
    });
    if (!result) {
      throw new DomainError(
        `Elenco insuficiente (${params.roster.length}) para reconciliar os 11 titulares.`,
        { code: 'SQUAD_INSUFFICIENT_PLAYERS' },
      );
    }
    if (!result.changed) {
      return { changed: false, replacedPlayerIds: [] };
    }

    const rosterIds = new Set(params.roster.map((p) => p.playerId));
    this.updateTactics({
      data: result.data,
      rosterPlayerIds: rosterIds,
      updatedAt: params.updatedAt,
    });
    return {
      changed: true,
      replacedPlayerIds: result.replacedPlayerIds,
    };
  }
}

function clonePlansMap(plans: SquadGamePlanPlansMap): SquadGamePlanPlansMap {
  return {
    plan_a: {
      planId: plans.plan_a.planId,
      formationId: plans.plan_a.formationId.trim(),
      slots: [...plans.plan_a.slots]
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((slot) => ({ ...slot })),
      teamSettings: { ...plans.plan_a.teamSettings },
    },
    plan_b: {
      planId: plans.plan_b.planId,
      formationId: plans.plan_b.formationId.trim(),
      slots: [...plans.plan_b.slots]
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((slot) => ({ ...slot })),
      teamSettings: { ...plans.plan_b.teamSettings },
    },
    plan_c: {
      planId: plans.plan_c.planId,
      formationId: plans.plan_c.formationId.trim(),
      slots: [...plans.plan_c.slots]
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((slot) => ({ ...slot })),
      teamSettings: { ...plans.plan_c.teamSettings },
    },
  };
}
