import {
  Pes6DefenseMentality,
  Pes6GamePlanId,
  Pes6TeamSettingLevel,
} from 'src/shared/domain/pes6/pes6-tactics.constants';

export interface SquadTacticalSlot364B {
  slotIndex: number;
  roleCode: number;
  pesX: number | null;
  pesY: number | null;
  attackArrows: number;
  defenseMentality: Pes6DefenseMentality;
}

export interface SquadTeamSettings364B {
  backLine: Pes6TeamSettingLevel;
  pressure: Pes6TeamSettingLevel;
  offsideTrap: Pes6TeamSettingLevel;
  counterAttack: Pes6TeamSettingLevel;
}

export interface SquadTacticalPlan364B {
  planId: Pes6GamePlanId;
  formationId: string;
  slots: SquadTacticalSlot364B[];
  teamSettings: SquadTeamSettings364B;
}

export interface SquadSetPieces364B {
  longFreeKick: string;
  shortFreeKick: string;
  leftCorner: string;
  rightCorner: string;
  penalty: string;
  captain: string;
}

export type SquadGamePlanPlansMap = Record<
  Pes6GamePlanId,
  SquadTacticalPlan364B
>;

export interface SquadGamePlanSnapshotData {
  activePlanId: Pes6GamePlanId;
  starterPlayerIds: string[];
  setPieces: SquadSetPieces364B;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  strategyAuto: boolean;
  plans: SquadGamePlanPlansMap;
}
