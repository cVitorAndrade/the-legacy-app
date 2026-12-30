import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  DEFAULT_PES6_FORMATION_ID,
  PES6_ATTACK_ARROW_GK_MASK,
  PES6_ATTACK_ARROW_MAX_BITS,
  PES6_CB_OVERLAP_STRATEGY_CODE,
  PES6_COORD_X_BOUNDS,
  PES6_COORD_Y_LEFT_MAX,
  PES6_COORD_Y_MAX,
  PES6_COORD_Y_MIN,
  PES6_COORD_Y_RIGHT_MIN,
  PES6_DEFENSE_MENTALITIES,
  PES6_FORMATION_PRESETS,
  PES6_GAME_PLAN_IDS,
  PES6_LEGACY_ASW_ROLE_CODE,
  PES6_LIBERO_CWP_ROLE_CODE,
  PES6_QUICK_STRATEGY_MAX,
  PES6_QUICK_STRATEGY_MIN,
  PES6_QUICK_STRATEGY_SLOTS_COUNT,
  PES6_ROLE_CODE_MAX,
  PES6_ROLE_CODE_TABLE,
  PES6_SECTOR_COUNT_BOUNDS,
  PES6_TEAM_SETTING_LEVELS,
  ParsedOptFormation,
  Pes6GamePlanId,
  clampPes6CoordsForRole,
  countSetBits8,
  isCenterBackRoleCode,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import {
  SQUAD_ADMIN_WRITER_ROLES,
  SQUAD_FORMATION_ID_MAX_LENGTH,
  SQUAD_SHIRT_MAX,
  SQUAD_SHIRT_MIN,
  SQUAD_STARTERS_COUNT,
} from '../enums/squad.enum';
import {
  SquadGamePlanPlansMap,
  SquadGamePlanSnapshotData,
  SquadSetPieces364B,
  SquadTacticalPlan364B,
  SquadTacticalSlot364B,
  SquadTeamSettings364B,
} from '../types/squad-game-plan.types';

const VALID_PLAN_IDS: ReadonlySet<string> = new Set(PES6_GAME_PLAN_IDS);
const VALID_MENTALITIES: ReadonlySet<string> = new Set(
  PES6_DEFENSE_MENTALITIES,
);
const VALID_SETTING_LEVELS: ReadonlySet<string> = new Set(
  PES6_TEAM_SETTING_LEVELS,
);

const DEFAULT_TEAM_SETTINGS: SquadTeamSettings364B = {
  backLine: 'B',
  pressure: 'B',
  offsideTrap: 'B',
  counterAttack: 'B',
};

export interface SquadTacticsViolation {
  field: string;
  message: string;
}

export interface SquadTacticsValidationResult {
  valid: boolean;
  violations: SquadTacticsViolation[];
}

export interface SquadSeedPlayerCandidate {
  playerId: string;
  optSlotIndex: number | null;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  overall: number;
  attributes99: Pes6Attributes99;
}

/**
 * Regra: SQD-AUT-01 — apenas o técnico titular do clube ou owner/admin podem editar elenco e táticas.
 * Comissário (commissioner) e técnicos rivais têm acesso somente leitura.
 */
export function canUserEditClubSquad(params: {
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  targetClubId: string;
}): boolean {
  if (SQUAD_ADMIN_WRITER_ROLES.has(params.viewerRole)) {
    return true;
  }
  return (
    params.viewerClubId !== null && params.viewerClubId === params.targetClubId
  );
}

/**
 * Regra: SQD-TAC-01 — valida rigorosamente todos os invariantes binários do bloco de 364 bytes do PES 6.
 */
export function validateSquadTactics364B(
  data: SquadGamePlanSnapshotData,
  rosterPlayerIds?: ReadonlySet<string>,
): SquadTacticsValidationResult {
  const violations: SquadTacticsViolation[] = [];

  if (!VALID_PLAN_IDS.has(data.activePlanId)) {
    violations.push({
      field: 'activePlanId',
      message: 'Plano tático ativo inválido. Utilize plan_a, plan_b ou plan_c.',
    });
  }

  if (
    !Array.isArray(data.starterPlayerIds) ||
    data.starterPlayerIds.length !== SQUAD_STARTERS_COUNT
  ) {
    violations.push({
      field: 'starterPlayerIds',
      message: `A escalação titular deve conter exatamente ${SQUAD_STARTERS_COUNT} jogadores.`,
    });
  }

  const starterSet = new Set<string>();
  if (Array.isArray(data.starterPlayerIds)) {
    for (let i = 0; i < data.starterPlayerIds.length; i++) {
      const id = data.starterPlayerIds[i];
      if (typeof id !== 'string' || !id.trim()) {
        violations.push({
          field: `starterPlayerIds[${i}]`,
          message: `Titular na vaga ${i} inválido.`,
        });
        continue;
      }
      if (starterSet.has(id)) {
        violations.push({
          field: `starterPlayerIds[${i}]`,
          message: `Jogador "${id}" aparece duplicado entre os 11 titulares.`,
        });
      }
      starterSet.add(id);
      if (rosterPlayerIds && !rosterPlayerIds.has(id)) {
        violations.push({
          field: `starterPlayerIds[${i}]`,
          message: `Jogador "${id}" não pertence ao elenco atual deste clube.`,
        });
      }
    }
  }

  if (
    !Array.isArray(data.quickStrategies) ||
    data.quickStrategies.length !== PES6_QUICK_STRATEGY_SLOTS_COUNT
  ) {
    violations.push({
      field: 'quickStrategies',
      message: `Configure exatamente ${PES6_QUICK_STRATEGY_SLOTS_COUNT} estratégias rápidas (○, ×, △, □).`,
    });
  } else {
    data.quickStrategies.forEach((code, idx) => {
      if (
        !Number.isInteger(code) ||
        code < PES6_QUICK_STRATEGY_MIN ||
        code > PES6_QUICK_STRATEGY_MAX
      ) {
        violations.push({
          field: `quickStrategies[${idx}]`,
          message: `Código de estratégia rápida (${code}) deve estar entre ${PES6_QUICK_STRATEGY_MIN} e ${PES6_QUICK_STRATEGY_MAX}.`,
        });
      }
    });
  }

  if (
    !Number.isInteger(data.cbOverlapStarterIndex) ||
    data.cbOverlapStarterIndex < 0 ||
    data.cbOverlapStarterIndex > 10
  ) {
    violations.push({
      field: 'cbOverlapStarterIndex',
      message: 'Índice de CB Overlap deve estar entre 0 (nenhum) e 10.',
    });
  }

  if (typeof data.strategyAuto !== 'boolean') {
    violations.push({
      field: 'strategyAuto',
      message: 'Modo automático de estratégia deve ser booleano.',
    });
  }

  const setPieceKeys: ReadonlyArray<keyof SquadSetPieces364B> = [
    'longFreeKick',
    'shortFreeKick',
    'leftCorner',
    'rightCorner',
    'penalty',
    'captain',
  ];
  if (!data.setPieces || typeof data.setPieces !== 'object') {
    violations.push({
      field: 'setPieces',
      message: 'Defina os 6 cobradores de bola parada e o capitão.',
    });
  } else {
    for (const key of setPieceKeys) {
      const playerId = data.setPieces[key];
      if (
        typeof playerId !== 'string' ||
        !playerId.trim() ||
        !starterSet.has(playerId)
      ) {
        violations.push({
          field: `setPieces.${key}`,
          message: `O cobrador/capitão "${key}" precisa estar entre os 11 titulares.`,
        });
      }
    }
  }

  if (!data.plans || typeof data.plans !== 'object') {
    violations.push({
      field: 'plans',
      message:
        'Os 3 planos táticos (plan_a, plan_b e plan_c) são obrigatórios.',
    });
    return { valid: false, violations };
  }

  for (const planId of PES6_GAME_PLAN_IDS) {
    const plan = data.plans[planId];
    if (!plan || typeof plan !== 'object') {
      violations.push({
        field: `plans.${planId}`,
        message: `Plano "${planId}" ausente.`,
      });
      continue;
    }

    if (plan.planId !== planId) {
      violations.push({
        field: `plans.${planId}.planId`,
        message: `Identificador do plano divergente: esperado "${planId}".`,
      });
    }

    if (
      typeof plan.formationId !== 'string' ||
      plan.formationId.trim().length === 0 ||
      plan.formationId.trim().length > SQUAD_FORMATION_ID_MAX_LENGTH
    ) {
      violations.push({
        field: `plans.${planId}.formationId`,
        message: `Identificador de formação inválido no plano "${planId}".`,
      });
    }

    validatePlanTeamSettings(planId, plan.teamSettings, violations);
    validatePlanSlots(planId, plan.slots, violations);
  }

  // Regra: SQD-TAC-01 (A16-05, D2) — cbOverlapStarterIndex é sempre validado contra o Plano A (Normal / Slot 0)
  // e exige que a estratégia código 6 (CB Overlap) esteja presente nos 4 botões rápidos.
  if (
    Number.isInteger(data.cbOverlapStarterIndex) &&
    data.cbOverlapStarterIndex >= 1 &&
    data.cbOverlapStarterIndex <= 10
  ) {
    const hasCbOverlapQuickStrategy =
      Array.isArray(data.quickStrategies) &&
      data.quickStrategies.includes(PES6_CB_OVERLAP_STRATEGY_CODE);
    if (!hasCbOverlapQuickStrategy) {
      violations.push({
        field: 'cbOverlapStarterIndex',
        message:
          'Zagueiro Surpresa (CB Overlap) só pode ser configurado quando a estratégia código 6 estiver atribuída a um dos 4 botões rápidos.',
      });
    }
    const primaryPlan = data.plans.plan_a;
    const targetSlot = primaryPlan?.slots?.find(
      (s) => s.slotIndex === data.cbOverlapStarterIndex,
    );
    if (!targetSlot || !isCenterBackRoleCode(targetSlot.roleCode)) {
      violations.push({
        field: 'cbOverlapStarterIndex',
        message:
          'O jogador selecionado para Zagueiro Surpresa (CB Overlap) precisa atuar como zagueiro/líbero (roleCode 1..7) no Plano A (Normal).',
      });
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

function validatePlanTeamSettings(
  planId: Pes6GamePlanId,
  settings: SquadTeamSettings364B | undefined,
  violations: SquadTacticsViolation[],
): void {
  if (!settings || typeof settings !== 'object') {
    violations.push({
      field: `plans.${planId}.teamSettings`,
      message: `Ajustes coletivos do plano "${planId}" são obrigatórios.`,
    });
    return;
  }

  const keys: ReadonlyArray<keyof SquadTeamSettings364B> = [
    'backLine',
    'pressure',
    'offsideTrap',
    'counterAttack',
  ];
  for (const key of keys) {
    if (!VALID_SETTING_LEVELS.has(settings[key])) {
      violations.push({
        field: `plans.${planId}.teamSettings.${key}`,
        message: `Ajuste "${key}" no plano "${planId}" deve ser A, B ou C.`,
      });
    }
  }
}

function validatePlanSlots(
  planId: Pes6GamePlanId,
  slots: SquadTacticalSlot364B[] | undefined,
  violations: SquadTacticsViolation[],
): void {
  if (!Array.isArray(slots) || slots.length !== SQUAD_STARTERS_COUNT) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" deve possuir exatamente ${SQUAD_STARTERS_COUNT} posições táticas.`,
    });
    return;
  }

  const seenSlotIndices = new Set<number>();
  const seenOutfieldRoles = new Set<number>();
  let defCount = 0;
  let midCount = 0;
  let attCount = 0;

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const prefix = `plans.${planId}.slots[${i}]`;

    if (!slot || typeof slot !== 'object') {
      violations.push({
        field: prefix,
        message: `Slot tático ausente ou inválido na posição ${i} do plano "${planId}".`,
      });
      continue;
    }

    if (
      !Number.isInteger(slot.slotIndex) ||
      slot.slotIndex < 0 ||
      slot.slotIndex > 10 ||
      seenSlotIndices.has(slot.slotIndex)
    ) {
      violations.push({
        field: `${prefix}.slotIndex`,
        message: `slotIndex inválido ou duplicado (${slot.slotIndex}) no plano "${planId}".`,
      });
      continue;
    }
    seenSlotIndices.add(slot.slotIndex);

    if (!VALID_MENTALITIES.has(slot.defenseMentality)) {
      violations.push({
        field: `${prefix}.defenseMentality`,
        message: `Mentalidade defensiva inválida no slot ${slot.slotIndex}. Utilize high, normal ou low.`,
      });
    }

    if (
      !Number.isInteger(slot.attackArrows) ||
      slot.attackArrows < 0 ||
      slot.attackArrows > 255
    ) {
      violations.push({
        field: `${prefix}.attackArrows`,
        message: `Bitmask de setas de ataque inválido (${slot.attackArrows}) no slot ${slot.slotIndex}.`,
      });
    } else if (countSetBits8(slot.attackArrows) > PES6_ATTACK_ARROW_MAX_BITS) {
      violations.push({
        field: `${prefix}.attackArrows`,
        message: `Slot ${slot.slotIndex} no plano "${planId}" excede o máximo de ${PES6_ATTACK_ARROW_MAX_BITS} setas de ataque do PES 6.`,
      });
    }

    if (slot.slotIndex === 0) {
      if (slot.roleCode !== 0) {
        violations.push({
          field: `${prefix}.roleCode`,
          message: `Slot 0 do plano "${planId}" é reservado exclusivamente para o goleiro (roleCode 0).`,
        });
      }
      if (slot.pesX !== null || slot.pesY !== null) {
        violations.push({
          field: `${prefix}.pesX`,
          message: `O goleiro (slot 0) não possui coordenadas X/Y editáveis no PES 6.`,
        });
      }
      if (
        Number.isInteger(slot.attackArrows) &&
        (slot.attackArrows & ~PES6_ATTACK_ARROW_GK_MASK) !== 0
      ) {
        violations.push({
          field: `${prefix}.attackArrows`,
          message: `O goleiro (slot 0) só aceita setas horizontais (← ou →, máscara 0x11) no PES 6.`,
        });
      }
      continue;
    }

    // Outfield slots (1..10)
    if (
      !Number.isInteger(slot.roleCode) ||
      slot.roleCode < 1 ||
      slot.roleCode > PES6_ROLE_CODE_MAX
    ) {
      violations.push({
        field: `${prefix}.roleCode`,
        message: `Código tático inválido (${slot.roleCode}) no slot ${slot.slotIndex}. Deve estar entre 1 e ${PES6_ROLE_CODE_MAX}.`,
      });
      continue;
    }

    if (seenOutfieldRoles.has(slot.roleCode)) {
      violations.push({
        field: `${prefix}.roleCode`,
        message: `Código tático ${slot.roleCode} duplicado no plano "${planId}". No PES 6 cada roleCode 1..40 é único.`,
      });
    }
    seenOutfieldRoles.add(slot.roleCode);

    const descriptor = PES6_ROLE_CODE_TABLE[slot.roleCode];
    if (!descriptor || descriptor.sector === 'GK') {
      violations.push({
        field: `${prefix}.roleCode`,
        message: `RoleCode ${slot.roleCode} inválido para jogador de linha.`,
      });
      continue;
    }

    if (descriptor.sector === 'DEF') defCount += 1;
    else if (descriptor.sector === 'MID') midCount += 1;
    else if (descriptor.sector === 'ATT') attCount += 1;

    if (
      slot.pesX === null ||
      slot.pesY === null ||
      !Number.isInteger(slot.pesX) ||
      !Number.isInteger(slot.pesY)
    ) {
      violations.push({
        field: `${prefix}.pesX`,
        message: `Coordenadas pesX e pesY inteiras são obrigatórias para o slot ${slot.slotIndex}.`,
      });
      continue;
    }

    const xBounds = PES6_COORD_X_BOUNDS[descriptor.sector];
    if (slot.pesX < xBounds.min || slot.pesX > xBounds.max) {
      violations.push({
        field: `${prefix}.pesX`,
        message: `Coordenada X (${slot.pesX}) fora da faixa do setor ${descriptor.sector} (${xBounds.min}..${xBounds.max}) no slot ${slot.slotIndex}.`,
      });
    }

    if (slot.pesY < PES6_COORD_Y_MIN || slot.pesY > PES6_COORD_Y_MAX) {
      violations.push({
        field: `${prefix}.pesY`,
        message: `Coordenada Y (${slot.pesY}) fora do limite do campo (${PES6_COORD_Y_MIN}..${PES6_COORD_Y_MAX}) no slot ${slot.slotIndex}.`,
      });
    }

    if (descriptor.flank === 'left' && slot.pesY > PES6_COORD_Y_LEFT_MAX) {
      violations.push({
        field: `${prefix}.pesY`,
        message: `Posição de flanco esquerdo (${descriptor.pes6Name}) exige Y <= ${PES6_COORD_Y_LEFT_MAX}.`,
      });
    }
    if (descriptor.flank === 'right' && slot.pesY < PES6_COORD_Y_RIGHT_MIN) {
      violations.push({
        field: `${prefix}.pesY`,
        message: `Posição de flanco direito (${descriptor.pes6Name}) exige Y >= ${PES6_COORD_Y_RIGHT_MIN}.`,
      });
    }
  }

  // Limites de contagem por setor no PES 6
  if (
    defCount < PES6_SECTOR_COUNT_BOUNDS.DEF.min ||
    defCount > PES6_SECTOR_COUNT_BOUNDS.DEF.max
  ) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" tem ${defCount} defensores; o PES 6 exige entre ${PES6_SECTOR_COUNT_BOUNDS.DEF.min} e ${PES6_SECTOR_COUNT_BOUNDS.DEF.max}.`,
    });
  }
  if (
    midCount < PES6_SECTOR_COUNT_BOUNDS.MID.min ||
    midCount > PES6_SECTOR_COUNT_BOUNDS.MID.max
  ) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" tem ${midCount} meio-campistas; o PES 6 exige entre ${PES6_SECTOR_COUNT_BOUNDS.MID.min} e ${PES6_SECTOR_COUNT_BOUNDS.MID.max}.`,
    });
  }
  if (
    attCount < PES6_SECTOR_COUNT_BOUNDS.ATT.min ||
    attCount > PES6_SECTOR_COUNT_BOUNDS.ATT.max
  ) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" tem ${attCount} atacantes; o PES 6 exige entre ${PES6_SECTOR_COUNT_BOUNDS.ATT.min} e ${PES6_SECTOR_COUNT_BOUNDS.ATT.max}.`,
    });
  }

  // Regra: SQD-TAC-01 (A16-11) — no PES 6 não podem coexistir dois líberos (CWP=4 e ASW=5 legado)
  if (
    seenOutfieldRoles.has(PES6_LIBERO_CWP_ROLE_CODE) &&
    seenOutfieldRoles.has(PES6_LEGACY_ASW_ROLE_CODE)
  ) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" viola regra do PES 6: não é permitido escalar dois líberos (CWP 4 e ASW 5) simultaneamente.`,
    });
  }

  // Exclusividade lateral (LWB vs LB/LM e RWB vs RB/RM)
  if (
    seenOutfieldRoles.has(15) &&
    (seenOutfieldRoles.has(8) || seenOutfieldRoles.has(22))
  ) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" viola exclusividade lateral do PES 6: LWB (15) não pode coexistir com LB (8) ou LM (22).`,
    });
  }
  if (
    seenOutfieldRoles.has(16) &&
    (seenOutfieldRoles.has(9) || seenOutfieldRoles.has(23))
  ) {
    violations.push({
      field: `plans.${planId}.slots`,
      message: `Plano "${planId}" viola exclusividade lateral do PES 6: RWB (16) não pode coexistir com RB (9) ou RM (23).`,
    });
  }
}

export function buildPresetPlan364B(
  planId: Pes6GamePlanId,
  formationId: string = DEFAULT_PES6_FORMATION_ID,
  teamSettings: SquadTeamSettings364B = DEFAULT_TEAM_SETTINGS,
): SquadTacticalPlan364B {
  const presetKey = PES6_FORMATION_PRESETS[formationId]
    ? formationId
    : DEFAULT_PES6_FORMATION_ID;
  const presetBytes = PES6_FORMATION_PRESETS[presetKey];

  const slots: SquadTacticalSlot364B[] = [];
  for (let slotIndex = 0; slotIndex < SQUAD_STARTERS_COUNT; slotIndex++) {
    const roleCode = presetBytes[20 + slotIndex];
    if (slotIndex === 0) {
      slots.push({
        slotIndex: 0,
        roleCode: 0,
        pesX: null,
        pesY: null,
        attackArrows: 0,
        defenseMentality: 'normal',
      });
    } else {
      const rawX = presetBytes[2 * (slotIndex - 1)];
      const rawY = presetBytes[2 * (slotIndex - 1) + 1];
      const clamped = clampPes6CoordsForRole(roleCode, rawX, rawY);
      slots.push({
        slotIndex,
        roleCode,
        pesX: clamped.pesX,
        pesY: clamped.pesY,
        attackArrows: 0,
        defenseMentality: 'normal',
      });
    }
  }

  return {
    planId,
    formationId: presetKey,
    slots,
    teamSettings: { ...teamSettings },
  };
}

export function detectFormationPresetId(
  slots: readonly SquadTacticalSlot364B[],
): string {
  const ordered = [...slots].sort((a, b) => a.slotIndex - b.slotIndex);
  if (ordered.length !== SQUAD_STARTERS_COUNT) {
    return 'custom';
  }

  for (const [presetName, bytes] of Object.entries(PES6_FORMATION_PRESETS)) {
    let matchesRoles = true;
    for (let i = 0; i < SQUAD_STARTERS_COUNT; i++) {
      if (ordered[i].roleCode !== bytes[20 + i]) {
        matchesRoles = false;
        break;
      }
    }
    if (matchesRoles) {
      return presetName;
    }
  }

  return 'custom';
}

function scorePlayerForRole(
  player: SquadSeedPlayerCandidate,
  roleCode: number,
): number {
  const descriptor = PES6_ROLE_CODE_TABLE[roleCode];
  if (!descriptor) return player.overall;

  if (descriptor.basePosition === 'GK') {
    return player.registeredPosition === 'GK'
      ? 1000 + player.overall
      : player.playablePositions.includes('GK')
        ? 400 + player.overall
        : player.overall - 200;
  }

  if (player.registeredPosition === 'GK') {
    return player.overall - 300;
  }

  if (player.registeredPosition === descriptor.basePosition) {
    return 300 + player.overall;
  }
  if (player.playablePositions.includes(descriptor.basePosition)) {
    return 200 + player.overall;
  }

  const sectorBonus = getSectorFitBonus(
    player.registeredPosition,
    descriptor.sector,
  );
  return sectorBonus + player.overall;
}

function getSectorFitBonus(
  position: Pes6Position,
  targetSector: 'GK' | 'DEF' | 'MID' | 'ATT',
): number {
  const isDef = position === 'SW' || position === 'CB' || position === 'SB';
  const isMid =
    position === 'DM' ||
    position === 'WB' ||
    position === 'CM' ||
    position === 'SM' ||
    position === 'AM';
  const isAtt = position === 'WF' || position === 'SS' || position === 'CF';

  if (
    (targetSector === 'DEF' && isDef) ||
    (targetSector === 'MID' && isMid) ||
    (targetSector === 'ATT' && isAtt)
  ) {
    return 120;
  }
  return 40;
}

function pickOptimalStartersForPlan(
  roster: readonly SquadSeedPlayerCandidate[],
  plan: SquadTacticalPlan364B,
): string[] {
  if (roster.length < SQUAD_STARTERS_COUNT) {
    throw new DomainError(
      `Elenco insuficiente (${roster.length}) para montar os ${SQUAD_STARTERS_COUNT} titulares.`,
      { code: 'INSUFFICIENT_PLAYERS_FOR_LINEUP' },
    );
  }
  const remaining = [...roster];
  const starters: string[] = [];

  const orderedSlots = [...plan.slots].sort(
    (a, b) => a.slotIndex - b.slotIndex,
  );
  for (const slot of orderedSlots) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const score = scorePlayerForRole(remaining[i], slot.roleCode);
      if (
        score > bestScore ||
        (score === bestScore &&
          remaining[i].overall > remaining[bestIdx].overall)
      ) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    starters.push(picked.playerId);
  }

  return starters;
}

function pickBestSetPieces(
  starterIds: readonly string[],
  byId: ReadonlyMap<string, SquadSeedPlayerCandidate>,
): SquadSetPieces364B {
  const outfield = starterIds
    .slice(1)
    .map((id) => byId.get(id))
    .filter((p): p is SquadSeedPlayerCandidate => Boolean(p));

  const fallbackId = starterIds[1] ?? starterIds[0];

  const pickMax = (
    scoreFn: (p: SquadSeedPlayerCandidate) => number,
  ): string => {
    let best = outfield[0];
    let bestVal = -Infinity;
    for (const candidate of outfield) {
      const score = scoreFn(candidate);
      if (score > bestVal) {
        bestVal = score;
        best = candidate;
      }
    }
    return best?.playerId ?? fallbackId;
  };

  return {
    longFreeKick: pickMax(
      (p) =>
        p.attributes99.freeKickAccuracy * 0.6 +
        p.attributes99.shotPower * 0.25 +
        p.attributes99.curling * 0.15,
    ),
    shortFreeKick: pickMax(
      (p) =>
        p.attributes99.freeKickAccuracy * 0.65 + p.attributes99.curling * 0.35,
    ),
    leftCorner: pickMax(
      (p) =>
        p.attributes99.longPassAccuracy * 0.55 +
        p.attributes99.curling * 0.35 +
        p.attributes99.freeKickAccuracy * 0.1,
    ),
    rightCorner: pickMax(
      (p) =>
        p.attributes99.longPassAccuracy * 0.55 +
        p.attributes99.curling * 0.35 +
        p.attributes99.freeKickAccuracy * 0.1,
    ),
    penalty: pickMax(
      (p) =>
        p.attributes99.shotAccuracy * 0.55 +
        p.attributes99.mentality * 0.25 +
        p.attributes99.shotTechnique * 0.2,
    ),
    captain: pickMax(
      (p) =>
        p.attributes99.mentality * 0.45 +
        p.attributes99.teamwork * 0.35 +
        p.overall * 0.2,
    ),
  };
}

/**
 * Gera um plano tático PES 6 (364B) garantidamente válido a partir da formação original da `.opt`
 * (herdando desenho tático dos 3 planos + estratégias rápidas quando válido, e só reutilizando
 * os `optSlotIndex 0..10` como titulares quando `preserveOptStarterSlots = true` E o slot 0 for GK;
 * caso contrário escolhe os 11 titulares ótimos + cobradores por atributos PES 6).
 */
export function buildInitialSquadGamePlan364B(params: {
  roster: readonly SquadSeedPlayerCandidate[];
  optFormation?: ParsedOptFormation | null;
  preserveOptStarterSlots?: boolean;
}): SquadGamePlanSnapshotData {
  const { roster, optFormation, preserveOptStarterSlots = false } = params;
  const byId = new Map(roster.map((p) => [p.playerId, p]));
  const rosterSet = new Set(byId.keys());

  if (optFormation && roster.length >= SQUAD_STARTERS_COUNT) {
    const plans: SquadGamePlanPlansMap = {
      plan_a: {
        planId: 'plan_a',
        formationId: detectFormationPresetId(optFormation.plans.plan_a.slots),
        slots: [...optFormation.plans.plan_a.slots]
          .sort((a, b) => a.slotIndex - b.slotIndex)
          .map((s) => ({ ...s })),
        teamSettings: { ...optFormation.plans.plan_a.teamSettings },
      },
      plan_b: {
        planId: 'plan_b',
        formationId: detectFormationPresetId(optFormation.plans.plan_b.slots),
        slots: [...optFormation.plans.plan_b.slots]
          .sort((a, b) => a.slotIndex - b.slotIndex)
          .map((s) => ({ ...s })),
        teamSettings: { ...optFormation.plans.plan_b.teamSettings },
      },
      plan_c: {
        planId: 'plan_c',
        formationId: detectFormationPresetId(optFormation.plans.plan_c.slots),
        slots: [...optFormation.plans.plan_c.slots]
          .sort((a, b) => a.slotIndex - b.slotIndex)
          .map((s) => ({ ...s })),
        teamSettings: { ...optFormation.plans.plan_c.teamSettings },
      },
    };

    const byOptSlot = new Map<number, SquadSeedPlayerCandidate>();
    for (const candidate of roster) {
      if (
        candidate.optSlotIndex !== null &&
        candidate.optSlotIndex >= 0 &&
        candidate.optSlotIndex < SQUAD_STARTERS_COUNT &&
        !byOptSlot.has(candidate.optSlotIndex)
      ) {
        byOptSlot.set(candidate.optSlotIndex, candidate);
      }
    }

    const canReuseRawOptStarters =
      preserveOptStarterSlots &&
      byOptSlot.size === SQUAD_STARTERS_COUNT &&
      byOptSlot.get(0)?.registeredPosition === 'GK';

    const starterPlayerIds = canReuseRawOptStarters
      ? Array.from(
          { length: SQUAD_STARTERS_COUNT },
          (_, idx) => byOptSlot.get(idx)!.playerId,
        )
      : pickOptimalStartersForPlan(roster, plans.plan_a);

    const resolveStarterByIdx = (idx: number): string =>
      starterPlayerIds[idx] ?? starterPlayerIds[1] ?? starterPlayerIds[0];

    const planASlotAtCb = plans.plan_a.slots.find(
      (s) => s.slotIndex === optFormation.cbOverlapStarterIndex,
    );
    const hasCbOverlapCode = optFormation.quickStrategies.includes(
      PES6_CB_OVERLAP_STRATEGY_CODE,
    );
    const safeCbOverlap =
      hasCbOverlapCode &&
      optFormation.cbOverlapStarterIndex >= 1 &&
      optFormation.cbOverlapStarterIndex <= 10 &&
      planASlotAtCb &&
      isCenterBackRoleCode(planASlotAtCb.roleCode)
        ? optFormation.cbOverlapStarterIndex
        : 0;

    const setPieces: SquadSetPieces364B = canReuseRawOptStarters
      ? {
          longFreeKick: resolveStarterByIdx(
            optFormation.setPieces.longFreeKick,
          ),
          shortFreeKick: resolveStarterByIdx(
            optFormation.setPieces.shortFreeKick,
          ),
          leftCorner: resolveStarterByIdx(optFormation.setPieces.leftCorner),
          rightCorner: resolveStarterByIdx(optFormation.setPieces.rightCorner),
          penalty: resolveStarterByIdx(optFormation.setPieces.penalty),
          captain: resolveStarterByIdx(optFormation.setPieces.captain),
        }
      : pickBestSetPieces(starterPlayerIds, byId);

    const candidateData: SquadGamePlanSnapshotData = {
      activePlanId: 'plan_a',
      starterPlayerIds,
      setPieces,
      quickStrategies: [...optFormation.quickStrategies],
      cbOverlapStarterIndex: safeCbOverlap,
      strategyAuto: optFormation.strategyAuto,
      plans,
    };

    const validation = validateSquadTactics364B(candidateData, rosterSet);
    if (validation.valid) {
      return candidateData;
    }
  }

  // Fallback determinístico 100% válido no PES 6
  const planA = buildPresetPlan364B('plan_a', DEFAULT_PES6_FORMATION_ID, {
    backLine: 'B',
    pressure: 'B',
    offsideTrap: 'B',
    counterAttack: 'B',
  });
  const planB = buildPresetPlan364B('plan_b', '4-3-3 A', {
    backLine: 'A',
    pressure: 'A',
    offsideTrap: 'B',
    counterAttack: 'A',
  });
  const planC = buildPresetPlan364B('plan_c', '5-3-2 A', {
    backLine: 'C',
    pressure: 'B',
    offsideTrap: 'C',
    counterAttack: 'A',
  });

  const starterPlayerIds = pickOptimalStartersForPlan(roster, planA);
  const setPieces = pickBestSetPieces(starterPlayerIds, byId);

  return {
    activePlanId: 'plan_a',
    starterPlayerIds,
    setPieces,
    quickStrategies: [0, 0, 0, 0],
    cbOverlapStarterIndex: 0,
    strategyAuto: false,
    plans: {
      plan_a: planA,
      plan_b: planB,
      plan_c: planC,
    },
  };
}

/**
 * Regra: SQD-TAC-01, OPT-EXP-01 (A16-05, D1) — promove `plan_b` ou `plan_c` para o Slot 0 (`plan_a` / Normal)
 * trocando integralmente formação, slots, setas, mentalidade e ajustes coletivos com o `plan_a`.
 */
export function swapPlanWithPrimary(
  data: SquadGamePlanSnapshotData,
  sourcePlanId: 'plan_b' | 'plan_c',
): SquadGamePlanSnapshotData {
  const prevPrimary = data.plans.plan_a;
  const prevSource = data.plans[sourcePlanId];

  const nextPlanA: SquadTacticalPlan364B = {
    planId: 'plan_a',
    formationId: prevSource.formationId,
    slots: prevSource.slots.map((slot) => ({ ...slot })),
    teamSettings: { ...prevSource.teamSettings },
  };
  const nextSource: SquadTacticalPlan364B = {
    planId: sourcePlanId,
    formationId: prevPrimary.formationId,
    slots: prevPrimary.slots.map((slot) => ({ ...slot })),
    teamSettings: { ...prevPrimary.teamSettings },
  };

  const hasCbOverlapCode = data.quickStrategies.includes(
    PES6_CB_OVERLAP_STRATEGY_CODE,
  );
  let nextCbOverlap = hasCbOverlapCode ? data.cbOverlapStarterIndex : 0;
  if (nextCbOverlap >= 1 && nextCbOverlap <= 10) {
    const slotInNewPrimary = nextPlanA.slots.find(
      (s) => s.slotIndex === nextCbOverlap,
    );
    if (!slotInNewPrimary || !isCenterBackRoleCode(slotInNewPrimary.roleCode)) {
      nextCbOverlap = 0;
    }
  }

  return {
    ...data,
    activePlanId: 'plan_a',
    cbOverlapStarterIndex: nextCbOverlap,
    plans: {
      ...data.plans,
      plan_a: nextPlanA,
      [sourcePlanId]: nextSource,
    },
  };
}

export interface ReconcileSquadGamePlanResult {
  data: SquadGamePlanSnapshotData;
  changed: boolean;
  replacedPlayerIds: string[];
}

/**
 * Regra: SQD-TAC-01, SQD-ELE-03 (A16-06) — reconcilia um `SquadGamePlan` após saídas/transferências/aposentadorias,
 * substituindo automaticamente titulares removidos pelo melhor reserva disponível e corrigindo cobradores/CB Overlap.
 */
export function reconcileSquadGamePlanWithRoster(params: {
  existing: SquadGamePlanSnapshotData;
  roster: readonly SquadSeedPlayerCandidate[];
}): ReconcileSquadGamePlanResult | null {
  const { existing, roster } = params;
  if (roster.length < SQUAD_STARTERS_COUNT) {
    return null;
  }

  const byId = new Map(roster.map((p) => [p.playerId, p]));
  const keptStarterSet = new Set<string>();
  const nextStarters: Array<string | null> = Array.from(
    { length: SQUAD_STARTERS_COUNT },
    () => null,
  );
  const replacedPlayerIds: string[] = [];

  for (let idx = 0; idx < SQUAD_STARTERS_COUNT; idx++) {
    const currentId = existing.starterPlayerIds[idx];
    if (currentId && byId.has(currentId) && !keptStarterSet.has(currentId)) {
      nextStarters[idx] = currentId;
      keptStarterSet.add(currentId);
    } else if (currentId) {
      replacedPlayerIds.push(currentId);
    }
  }

  const availableBench = roster.filter((p) => !keptStarterSet.has(p.playerId));
  const orderedPlanASlots = [...existing.plans.plan_a.slots].sort(
    (a, b) => a.slotIndex - b.slotIndex,
  );

  for (let idx = 0; idx < SQUAD_STARTERS_COUNT; idx++) {
    if (nextStarters[idx] !== null) continue;
    const roleCode = orderedPlanASlots[idx]?.roleCode ?? (idx === 0 ? 0 : 19);
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < availableBench.length; i++) {
      const candidate = availableBench[i];
      const score = scorePlayerForRole(candidate, roleCode);
      const currentBest = availableBench[bestIdx];
      if (
        score > bestScore ||
        (score === bestScore &&
          (candidate.overall > currentBest.overall ||
            (candidate.overall === currentBest.overall &&
              candidate.playerId.localeCompare(currentBest.playerId) < 0)))
      ) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const [picked] = availableBench.splice(bestIdx, 1);
    nextStarters[idx] = picked.playerId;
    keptStarterSet.add(picked.playerId);
  }

  const finalStarters = nextStarters as string[];
  const optimalSetPieces = pickBestSetPieces(finalStarters, byId);
  const setPieceKeys: ReadonlyArray<keyof SquadSetPieces364B> = [
    'longFreeKick',
    'shortFreeKick',
    'leftCorner',
    'rightCorner',
    'penalty',
    'captain',
  ];
  const nextSetPieces: SquadSetPieces364B = { ...existing.setPieces };
  let setPiecesChanged = false;
  for (const key of setPieceKeys) {
    if (!keptStarterSet.has(nextSetPieces[key])) {
      nextSetPieces[key] = optimalSetPieces[key];
      setPiecesChanged = true;
    }
  }

  const hasCbOverlapCode = existing.quickStrategies.includes(
    PES6_CB_OVERLAP_STRATEGY_CODE,
  );
  const planACbSlot = existing.plans.plan_a.slots.find(
    (s) => s.slotIndex === existing.cbOverlapStarterIndex,
  );
  const nextCbOverlap =
    hasCbOverlapCode &&
    existing.cbOverlapStarterIndex >= 1 &&
    existing.cbOverlapStarterIndex <= 10 &&
    planACbSlot &&
    isCenterBackRoleCode(planACbSlot.roleCode)
      ? existing.cbOverlapStarterIndex
      : 0;

  const startersChanged = finalStarters.some(
    (id, idx) => id !== existing.starterPlayerIds[idx],
  );
  const cbChanged = nextCbOverlap !== existing.cbOverlapStarterIndex;

  return {
    data: {
      ...existing,
      starterPlayerIds: finalStarters,
      setPieces: nextSetPieces,
      cbOverlapStarterIndex: nextCbOverlap,
    },
    changed: startersChanged || setPiecesChanged || cbChanged,
    replacedPlayerIds,
  };
}

/**
 * Regra: SQD-ELE-02 — encontra uma camisa temporária livre em 1..99 para realizar troca atômica
 * sem violar UNIQUE(season_id, club_id, shirt_number) nem CHECK(1..99).
 */
export function findFirstUnusedShirtNumber(
  usedShirts: ReadonlySet<number>,
): number | null {
  for (let num = SQUAD_SHIRT_MAX; num >= SQUAD_SHIRT_MIN; num--) {
    if (!usedShirts.has(num)) {
      return num;
    }
  }
  return null;
}
