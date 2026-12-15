import {
  PES6_REG_POS_CODE_TO_POSITION,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  Pes6DefenseMentality,
  Pes6TeamSettingLevel,
  encodeDefenseMentality,
  encodeTeamSettingLevel,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import {
  OF_KEY,
  OF_KEY_PC,
  OPT_BASE_PLAYER_START,
  OPT_BLOCK_SIZE,
  OPT_BLOCK_START,
  OPT_CHECKSUM_OFFSET_FROM_BLOCK_START,
  OPT_CIPHER_CONST,
  OPT_CLUBS_COUNT,
  OPT_CLUBS_START,
  OPT_CLUB_RECORD_SIZE,
  OPT_CLUB_SQUAD_SLOTS,
  OPT_EDIT_PLAYER_MIN_ID,
  OPT_EDIT_PLAYER_START,
  OPT_EMPTY_SHIRT_BYTE,
  OPT_FORMATIONS_START,
  OPT_FORMATION_CB_OVERLAP_OFFSET,
  OPT_FORMATION_CLUB_TEAM_BASE,
  OPT_FORMATION_PLANS_OFFSET,
  OPT_FORMATION_PLAN_ARROWS_OFFSET,
  OPT_FORMATION_PLAN_DEF_MENTALITY_OFFSET,
  OPT_FORMATION_PLAN_ROLES_OFFSET,
  OPT_FORMATION_PLAN_SIZE,
  OPT_FORMATION_PLAN_TEAM_SETTINGS_OFFSET,
  OPT_FORMATION_QUICK_STRATEGIES_OFFSET,
  OPT_FORMATION_RECORD_SIZE,
  OPT_FORMATION_SET_PIECES_OFFSET,
  OPT_FORMATION_SLOT_PERM_OFFSET,
  OPT_FORMATION_STRATEGY_AUTO_OFFSET,
  OPT_PAYLOAD_LENGTH,
  OPT_PLAYER_ATTR99_BYTE_ORDER,
  OPT_PLAYER_GROWTH_TYPE_OFFSET,
  OPT_PLAYER_POSITION_BIT7_ORDER,
  OPT_PLAYER_RECORD_SIZE,
  OPT_PLAYER_SKILLS_BYTES_66_79,
  OPT_PLAYER_SKILLS_BYTE_82,
  OPT_PLAYER_SKILL_BYTE_84_BIT7,
  OPT_PSU_GAME_ID_OFFSET,
  OPT_SHARKPORT_MAGIC,
  OPT_SQUAD_NUM32_START,
  OPT_SQUAD_SLOT32_START,
  OPT_XPS_GAME_ID_OFFSET,
  OPT_XPS_TRAILING_BYTES,
} from './pes6-opt.constants';

export interface SyntheticClubSpec {
  optClubIndex: number;
  name: string;
  abbreviation: string;
  primaryRgb?: [number, number, number];
  secondaryRgb?: [number, number, number];
  stadiumIndex?: number;
  emblemId?: number;
}

export interface SyntheticPlayerSpec {
  optPlayerId: number;
  name: string;
  shirtName?: string;
  nationalityCode: number;
  age: number;
  heightCm: number;
  weightKg: number;
  preferredFoot: Pes6PreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions?: Pes6Position[];
  attributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  specialSkills?: Pes6SpecialSkill[];
  /** Tipo de curva de crescimento (byte 86, 0..255). */
  growthType?: number;
  /** Bits extras opcionais para validar preservação de bits vizinhos (CEL2 / byte 113). */
  extraCel2Bits?: number;
  extraByte113LowHighBits?: number;
}

export interface SyntheticSquadSpec {
  optClubIndex: number;
  /** Se informado, grava uma permutação customizada em Formations.slot[0..31]. */
  slotPermutation?: number[];
  /** Slots gravados em índices físicos (0..31). */
  physicalSlots: Array<{
    physicalIndex: number;
    optPlayerId: number;
    shirtNumber: number;
  }>;
}

export interface SyntheticFormationPlanSpec {
  slots: Array<{
    slotIndex: number;
    roleCode: number;
    pesX?: number;
    pesY?: number;
    attackArrows?: number;
    defenseMentality?: Pes6DefenseMentality;
  }>;
  teamSettings?: {
    backLine: Pes6TeamSettingLevel;
    pressure: Pes6TeamSettingLevel;
    offsideTrap: Pes6TeamSettingLevel;
    counterAttack: Pes6TeamSettingLevel;
  };
}

export interface SyntheticFormationSpec {
  optClubIndex: number;
  quickStrategies?: [number, number, number, number];
  cbOverlapStarterIndex?: number;
  strategyAuto?: boolean;
  /** Índices físicos gravados diretamente em +111..+116 (como no binário PES 6). */
  rawSetPieces?: [number, number, number, number, number, number];
  plans?: [
    SyntheticFormationPlanSpec?,
    SyntheticFormationPlanSpec?,
    SyntheticFormationPlanSpec?,
  ];
}

const POSITION_TO_REG_POS_CODE: Readonly<Record<Pes6Position, number>> =
  Object.entries(PES6_REG_POS_CODE_TO_POSITION).reduce(
    (acc, [code, position]) => {
      acc[position] = Number(code);
      return acc;
    },
    {} as Record<Pes6Position, number>,
  );

function encodeInjuryTolerance(value: Pes6InjuryTolerance): number {
  if (value === 'C') return 0;
  if (value === 'A') return 2;
  return 1;
}

function encodeFavouredSide(value: Pes6FavouredSide): number {
  if (value === 'O') return 1;
  if (value === 'B') return 2;
  return 0;
}

function finalizeUnwrappedPayload(plainPayload: Uint8Array): Uint8Array {
  const payload = Uint8Array.from(plainPayload);
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );

  // Grava blockSize[0] em 0..3 para o header PC válido (4844 LE).
  view.setUint32(0, OPT_BLOCK_SIZE[0], true);

  // Flags de salvamento obrigatórias do PES 6.
  payload[45] = 1;
  payload[46] = 1;
  payload[5938] = 1;
  payload[5939] = 1;

  // Criptografia Camada 2 (blocos 1..9, pulando bloco 0).
  for (let blockIndex = 1; blockIndex < OPT_BLOCK_START.length; blockIndex++) {
    const start = OPT_BLOCK_START[blockIndex];
    const end = start + OPT_BLOCK_SIZE[blockIndex];
    let k = 0;

    for (let pos = start; pos + 4 <= end; pos += 4) {
      const plain = view.getUint32(pos, true);
      const cipher =
        (OF_KEY[k] +
          (((plain ^ OPT_CIPHER_CONST) >>> 0) - OPT_CIPHER_CONST)) >>>
        0;
      view.setUint32(pos, cipher, true);
      k = (k + 1) % OF_KEY.length;
    }
  }

  // Recálculo dos 10 checksums de bloco.
  for (let blockIndex = 0; blockIndex < OPT_BLOCK_START.length; blockIndex++) {
    const start = OPT_BLOCK_START[blockIndex];
    const end = start + OPT_BLOCK_SIZE[blockIndex];
    let sum = 0;
    for (let pos = start; pos + 4 <= end; pos += 4) {
      sum = (sum + view.getUint32(pos, true)) >>> 0;
    }
    view.setUint32(
      start - OPT_CHECKSUM_OFFSET_FROM_BLOCK_START,
      sum >>> 0,
      true,
    );
  }

  return payload;
}

/**
 * Constrói uma payload PES 6 sintética descriptografada em memória para testes determinísticos.
 */
export function buildSyntheticPlainPayload(params: {
  clubs?: SyntheticClubSpec[];
  players?: SyntheticPlayerSpec[];
  squads?: SyntheticSquadSpec[];
  formations?: SyntheticFormationSpec[];
}): Uint8Array {
  const payload = new Uint8Array(OPT_PAYLOAD_LENGTH);
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );

  // Inicializa tabela de permutação identidade (0..31) e camisas vazias (0xFF) nos 140 clubes.
  for (let clubIdx = 0; clubIdx < OPT_CLUBS_COUNT; clubIdx++) {
    const formTeam = OPT_FORMATION_CLUB_TEAM_BASE + clubIdx;
    const permBase =
      OPT_FORMATIONS_START +
      OPT_FORMATION_RECORD_SIZE * formTeam +
      OPT_FORMATION_SLOT_PERM_OFFSET;
    for (let slot = 0; slot < OPT_CLUB_SQUAD_SLOTS; slot++) {
      payload[permBase + slot] = slot;
      payload[OPT_SQUAD_NUM32_START + clubIdx * 32 + slot] =
        OPT_EMPTY_SHIRT_BYTE;
    }
  }

  for (const club of params.clubs ?? []) {
    const addr = OPT_CLUBS_START + club.optClubIndex * OPT_CLUB_RECORD_SIZE;
    const nameBytes = Buffer.from(club.name, 'utf8').subarray(0, 48);
    payload.set(nameBytes, addr);
    const abbrBytes = Buffer.from(club.abbreviation.slice(0, 3), 'ascii');
    payload.set(abbrBytes, addr + 49);
    view.setUint16(addr + 60, club.emblemId ?? 115 + club.optClubIndex, true);
    const [pr, pg, pb] = club.primaryRgb ?? [156, 255, 147];
    const [sr, sg, sb] = club.secondaryRgb ?? [0, 227, 253];
    payload[addr + 72] = pr;
    payload[addr + 73] = pg;
    payload[addr + 74] = pb;
    payload[addr + 76] = sr;
    payload[addr + 77] = sg;
    payload[addr + 78] = sb;
    payload[addr + 81] = club.stadiumIndex ?? 0;
  }

  for (const player of params.players ?? []) {
    const address =
      player.optPlayerId >= OPT_EDIT_PLAYER_MIN_ID
        ? OPT_EDIT_PLAYER_START +
          (player.optPlayerId - OPT_EDIT_PLAYER_MIN_ID) * OPT_PLAYER_RECORD_SIZE
        : OPT_BASE_PLAYER_START + player.optPlayerId * OPT_PLAYER_RECORD_SIZE;

    const utf16Name = Buffer.from(player.name.slice(0, 15), 'utf16le');
    payload.set(utf16Name, address);

    if (player.shirtName) {
      const asciiShirt = Buffer.from(player.shirtName.slice(0, 15), 'ascii');
      payload.set(asciiShirt, address + 32);
    }

    payload[address + 52] = player.preferredFoot === 'L' ? 1 : 0;
    const regPosCode = POSITION_TO_REG_POS_CODE[player.registeredPosition];
    payload[address + 53] = (regPosCode & 0x0f) << 4;

    const playableSet = new Set<Pes6Position>([
      player.registeredPosition,
      ...(player.playablePositions ?? []),
    ]);
    const skillsSet = new Set<Pes6SpecialSkill>(player.specialSkills ?? []);

    for (let i = 0; i < OPT_PLAYER_ATTR99_BYTE_ORDER.length; i++) {
      const stat = player.attributes99[OPT_PLAYER_ATTR99_BYTE_ORDER[i]] & 0x7f;
      let bit7 = 0;
      if (i < OPT_PLAYER_POSITION_BIT7_ORDER.length) {
        bit7 = playableSet.has(OPT_PLAYER_POSITION_BIT7_ORDER[i]) ? 0x80 : 0;
      } else {
        const skill =
          OPT_PLAYER_SKILLS_BYTES_66_79[
            i - OPT_PLAYER_POSITION_BIT7_ORDER.length
          ];
        bit7 = skill && skillsSet.has(skill) ? 0x80 : 0;
      }
      payload[address + 54 + i] = stat | bit7;
    }

    const consistencyBits = (player.attributes8.consistency - 1) & 0x07;
    const wffBits = ((player.attributes8.weakFootFrequency - 1) & 0x07) << 3;
    const injuryBits =
      (encodeInjuryTolerance(player.injuryTolerance) & 0x03) << 6;
    payload[address + 80] = consistencyBits | wffBits | injuryBits;

    const conditionBits = (player.attributes8.condition - 1) & 0x07;
    const wfaBits = ((player.attributes8.weakFootAccuracy - 1) & 0x07) << 3;
    const sideBits = (encodeFavouredSide(player.favouredSide) & 0x03) << 6;
    payload[address + 81] = conditionBits | wfaBits | sideBits;

    let byte82 = 0;
    for (let bit = 0; bit < OPT_PLAYER_SKILLS_BYTE_82.length; bit++) {
      if (skillsSet.has(OPT_PLAYER_SKILLS_BYTE_82[bit])) {
        byte82 |= 1 << bit;
      }
    }
    payload[address + 82] = byte82;

    const cel2 = (player.extraCel2Bits ?? 0) & 0x7f;
    const longThrowBit = skillsSet.has(OPT_PLAYER_SKILL_BYTE_84_BIT7)
      ? 0x80
      : 0;
    payload[address + 84] = cel2 | longThrowBit;
    if (player.growthType !== undefined) {
      payload[address + OPT_PLAYER_GROWTH_TYPE_OFFSET] =
        player.growthType & 0xff;
    }

    payload[address + 88] = (player.heightCm - 148) & 0x3f;
    payload[address + 89] = player.weightKg & 0x7f;
    payload[address + 112] = player.nationalityCode & 0xff;
    const extra113 = (player.extraByte113LowHighBits ?? 0) & 0xc1;
    payload[address + 113] = extra113 | (((player.age - 15) & 0x1f) << 1);
  }

  for (const squad of params.squads ?? []) {
    if (squad.slotPermutation) {
      const formTeam = OPT_FORMATION_CLUB_TEAM_BASE + squad.optClubIndex;
      const permBase =
        OPT_FORMATIONS_START +
        OPT_FORMATION_RECORD_SIZE * formTeam +
        OPT_FORMATION_SLOT_PERM_OFFSET;
      for (let i = 0; i < OPT_CLUB_SQUAD_SLOTS; i++) {
        payload[permBase + i] = squad.slotPermutation[i] ?? i;
      }
    }

    for (const slot of squad.physicalSlots) {
      const slotAddr =
        OPT_SQUAD_SLOT32_START +
        squad.optClubIndex * 64 +
        slot.physicalIndex * 2;
      view.setUint16(slotAddr, slot.optPlayerId, true);
      const numAddr =
        OPT_SQUAD_NUM32_START + squad.optClubIndex * 32 + slot.physicalIndex;
      payload[numAddr] = (slot.shirtNumber - 1) & 0xff;
    }
  }

  for (const formation of params.formations ?? []) {
    const formTeam = OPT_FORMATION_CLUB_TEAM_BASE + formation.optClubIndex;
    const base = OPT_FORMATIONS_START + OPT_FORMATION_RECORD_SIZE * formTeam;

    if (formation.quickStrategies) {
      for (let i = 0; i < 4; i++) {
        payload[base + OPT_FORMATION_QUICK_STRATEGIES_OFFSET + i] =
          formation.quickStrategies[i] & 0xff;
      }
    }

    if (formation.cbOverlapStarterIndex !== undefined) {
      payload[base + OPT_FORMATION_CB_OVERLAP_OFFSET] =
        formation.cbOverlapStarterIndex & 0xff;
    }

    if (formation.strategyAuto !== undefined) {
      payload[base + OPT_FORMATION_STRATEGY_AUTO_OFFSET] =
        formation.strategyAuto ? 1 : 0;
    }

    if (formation.rawSetPieces) {
      for (let i = 0; i < 6; i++) {
        payload[base + OPT_FORMATION_SET_PIECES_OFFSET + i] =
          formation.rawSetPieces[i] & 0xff;
      }
    }

    if (formation.plans) {
      for (let alt = 0; alt < 3; alt++) {
        const plan = formation.plans[alt];
        if (!plan) continue;
        const planBase =
          base + OPT_FORMATION_PLANS_OFFSET + alt * OPT_FORMATION_PLAN_SIZE;
        for (const slot of plan.slots) {
          payload[planBase + OPT_FORMATION_PLAN_ROLES_OFFSET + slot.slotIndex] =
            slot.roleCode & 0xff;
          if (slot.slotIndex > 0) {
            if (slot.pesX !== undefined) {
              payload[planBase + 2 * (slot.slotIndex - 1)] = slot.pesX & 0xff;
            }
            if (slot.pesY !== undefined) {
              payload[planBase + 2 * (slot.slotIndex - 1) + 1] =
                slot.pesY & 0xff;
            }
          }
          if (slot.attackArrows !== undefined) {
            payload[
              planBase + OPT_FORMATION_PLAN_ARROWS_OFFSET + slot.slotIndex
            ] = slot.attackArrows & 0xff;
          }
          if (slot.defenseMentality !== undefined) {
            payload[
              planBase +
                OPT_FORMATION_PLAN_DEF_MENTALITY_OFFSET +
                slot.slotIndex
            ] = encodeDefenseMentality(slot.defenseMentality);
          }
        }
        if (plan.teamSettings) {
          const tsBase = planBase + OPT_FORMATION_PLAN_TEAM_SETTINGS_OFFSET;
          payload[tsBase] = encodeTeamSettingLevel(plan.teamSettings.backLine);
          payload[tsBase + 1] = encodeTeamSettingLevel(
            plan.teamSettings.pressure,
          );
          payload[tsBase + 2] = encodeTeamSettingLevel(
            plan.teamSettings.offsideTrap,
          );
          payload[tsBase + 3] = encodeTeamSettingLevel(
            plan.teamSettings.counterAttack,
          );
        }
      }
    }
  }

  return payload;
}

export function buildSyntheticPcOptBuffer(params: {
  clubs?: SyntheticClubSpec[];
  players?: SyntheticPlayerSpec[];
  squads?: SyntheticSquadSpec[];
  formations?: SyntheticFormationSpec[];
}): Uint8Array {
  const payload = finalizeUnwrappedPayload(buildSyntheticPlainPayload(params));
  for (let i = 0; i < OPT_PAYLOAD_LENGTH; i++) {
    payload[i] = payload[i] ^ OF_KEY_PC[i & 0xff];
  }
  return payload;
}

export function buildSyntheticPs2PsuBuffer(params: {
  gameId?: string;
  clubs?: SyntheticClubSpec[];
  players?: SyntheticPlayerSpec[];
  squads?: SyntheticSquadSpec[];
}): Uint8Array {
  const payload = finalizeUnwrappedPayload(buildSyntheticPlainPayload(params));
  const header = new Uint8Array(128);
  const gameId = params.gameId ?? 'BESLES-54203PES6OPT';
  header.set(Buffer.from(gameId, 'ascii'), OPT_PSU_GAME_ID_OFFSET);

  const combined = new Uint8Array(header.length + payload.length);
  combined.set(header, 0);
  combined.set(payload, header.length);
  return combined;
}

export function buildSyntheticPs2XpsBuffer(params: {
  gameId?: string;
  gameName?: string;
  saveName?: string;
  notes?: string;
  clubs?: SyntheticClubSpec[];
  players?: SyntheticPlayerSpec[];
  squads?: SyntheticSquadSpec[];
}): Uint8Array {
  const payload = finalizeUnwrappedPayload(buildSyntheticPlainPayload(params));
  const writeLenString = (value: string): Buffer => {
    const strBuf = Buffer.from(value, 'latin1');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32LE(strBuf.length, 0);
    return Buffer.concat([lenBuf, strBuf]);
  };

  const headerData = Buffer.alloc(64);
  const gameId = params.gameId ?? 'BESLES-54203PES6OPT';
  headerData.write(gameId, OPT_XPS_GAME_ID_OFFSET, 'ascii');

  return Buffer.concat([
    Buffer.from(OPT_SHARKPORT_MAGIC),
    Buffer.alloc(4),
    writeLenString(params.gameName ?? 'PES 6'),
    writeLenString(params.saveName ?? 'OPTION FILE'),
    writeLenString(params.notes ?? 'The Legacy Synthetic'),
    headerData,
    Buffer.from(payload),
    Buffer.alloc(OPT_XPS_TRAILING_BYTES),
  ]);
}
