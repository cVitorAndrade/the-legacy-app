import { createHash } from 'crypto';
import {
  PES6_ATTRIBUTE_99_MAX,
  PES6_ATTRIBUTE_99_MIN,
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
  PES6_ATTACK_ARROW_GK_MASK,
  PES6_ATTACK_ARROW_MAX_BITS,
  PES6_GAME_PLAN_IDS,
  PES6_QUICK_STRATEGY_MAX,
  PES6_ROLE_CODE_MAX,
  clampPes6CoordsForRole,
  countSetBits8,
  decodeDefenseMentality,
  decodeTeamSettingLevel,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import { PES6_STARTERS_COUNT } from 'src/shared/domain/pes6/pes6-squad.constants';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import {
  OptParseWarning,
  ParsedOptClub,
  ParsedOptFileResult,
  ParsedOptFormation,
  ParsedOptFormationPlan,
  ParsedOptFormationSlot,
  ParsedOptSquad,
  ParsedOptSquadSlot,
  ParsedRawOptPlayer,
} from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { extractOptContainer } from './pes6-opt-container.codec';
import {
  OF_KEY,
  OPT_BASE_PLAYER_MAX_ID,
  OPT_BASE_PLAYER_MIN_ID,
  OPT_BASE_PLAYER_START,
  OPT_BLOCK_SIZE,
  OPT_BLOCK_START,
  OPT_CHECKSUM_OFFSET_FROM_BLOCK_START,
  OPT_CIPHER_CONST,
  OPT_CLUBS_COUNT,
  OPT_CLUBS_START,
  OPT_CLUB_RECORD_SIZE,
  OPT_CLUB_SQUAD_SLOTS,
  OPT_EDIT_PLAYER_MAX_ID,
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
  OPT_SQUAD_NUM32_START,
  OPT_SQUAD_SLOT32_START,
  PES6_NATIONALITIES,
} from './pes6-opt.constants';

const PLACEHOLDER_PLAYER_NAME_PATTERN =
  /^(?:<unused>|<empty>|<edited>.*|unused)$/i;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function rgbToHex(r: number, g: number, b: number): string {
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function decodeUtf8NullTerminated(
  bytes: Uint8Array,
  start: number,
  maxLength: number,
): string {
  let end = start;
  const limit = Math.min(bytes.length, start + maxLength);
  while (end < limit && bytes[end] !== 0) {
    end++;
  }
  return Buffer.from(bytes.subarray(start, end)).toString('utf8').trim();
}

function decodeAsciiNullTerminated(
  bytes: Uint8Array,
  start: number,
  maxLength: number,
): string {
  let end = start;
  const limit = Math.min(bytes.length, start + maxLength);
  while (end < limit && bytes[end] !== 0) {
    end++;
  }
  return Buffer.from(bytes.subarray(start, end)).toString('ascii').trim();
}

function decodeUtf16LeNullTerminated(
  bytes: Uint8Array,
  start: number,
  byteLength: number,
): string {
  const limit = Math.min(bytes.length, start + byteLength);
  let end = start;
  while (end + 1 < limit) {
    if (bytes[end] === 0 && bytes[end + 1] === 0) {
      break;
    }
    end += 2;
  }
  return Buffer.from(bytes.subarray(start, end)).toString('utf16le').trim();
}

export function validateBlockChecksums(payload: Uint8Array): void {
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );

  for (let blockIndex = 0; blockIndex < OPT_BLOCK_START.length; blockIndex++) {
    const start = OPT_BLOCK_START[blockIndex];
    const size = OPT_BLOCK_SIZE[blockIndex];
    const end = start + size;

    let sum = 0;
    for (let pos = start; pos + 4 <= end; pos += 4) {
      sum = (sum + view.getUint32(pos, true)) >>> 0;
    }

    const checksumOffset = start - OPT_CHECKSUM_OFFSET_FROM_BLOCK_START;
    const stored = view.getUint32(checksumOffset, true);

    if (sum !== stored) {
      throw new OptParseError(
        `Checksum inválido no bloco ${blockIndex} do Option File (esperado 0x${stored.toString(16)}, calculado 0x${sum.toString(16)}).`,
        {
          code: 'OPT_CHECKSUM_MISMATCH',
          offset: checksumOffset,
          field: `block[${blockIndex}].checksum`,
          details: { block: blockIndex, expected: stored, actual: sum },
        },
      );
    }
  }
}

export function decryptLayer2InPlace(payload: Uint8Array): void {
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );

  // Bloco 0 não usa Camada 2; descriptografa blocos 1..9 reiniciando k=0 por bloco.
  for (let blockIndex = 1; blockIndex < OPT_BLOCK_START.length; blockIndex++) {
    const start = OPT_BLOCK_START[blockIndex];
    const end = start + OPT_BLOCK_SIZE[blockIndex];
    let k = 0;

    for (let pos = start; pos + 4 <= end; pos += 4) {
      const cipher = view.getUint32(pos, true);
      const plain =
        (((cipher - OF_KEY[k] + OPT_CIPHER_CONST) >>> 0) ^ OPT_CIPHER_CONST) >>>
        0;
      view.setUint32(pos, plain, true);
      k = (k + 1) % OF_KEY.length;
    }
  }
}

function parseClubs(payload: Uint8Array): ParsedOptClub[] {
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );
  const clubs: ParsedOptClub[] = [];

  for (let optClubIndex = 0; optClubIndex < OPT_CLUBS_COUNT; optClubIndex++) {
    const addr = OPT_CLUBS_START + optClubIndex * OPT_CLUB_RECORD_SIZE;
    const rawName = decodeUtf8NullTerminated(payload, addr, 49);
    const name = rawName || `Club ${optClubIndex + 1}`;
    const rawAbbr = decodeAsciiNullTerminated(payload, addr + 49, 3)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const abbreviation =
      rawAbbr.length === 3
        ? rawAbbr
        : name
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 3)
            .padEnd(3, 'X');

    const emblemId = view.getUint16(addr + 60, true);
    const primaryColorHex = rgbToHex(
      payload[addr + 72],
      payload[addr + 73],
      payload[addr + 74],
    );
    const secondaryColorHex = rgbToHex(
      payload[addr + 76],
      payload[addr + 77],
      payload[addr + 78],
    );
    const stadiumIndex = payload[addr + 81];

    clubs.push({
      optClubIndex,
      name,
      abbreviation,
      primaryColorHex,
      secondaryColorHex,
      stadiumIndex,
      emblemId,
    });
  }

  return clubs;
}

function parseClubSquads(
  payload: Uint8Array,
  warnings: OptParseWarning[],
): {
  squads: ParsedOptSquad[];
  playerToClubIndex: Map<number, number>;
} {
  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  );
  const squads: ParsedOptSquad[] = [];
  const playerToClubIndex = new Map<number, number>();

  for (let optClubIndex = 0; optClubIndex < OPT_CLUBS_COUNT; optClubIndex++) {
    const formTeam = OPT_FORMATION_CLUB_TEAM_BASE + optClubIndex;
    const formPermBase =
      OPT_FORMATIONS_START +
      OPT_FORMATION_RECORD_SIZE * formTeam +
      OPT_FORMATION_SLOT_PERM_OFFSET;
    const slots: ParsedOptSquadSlot[] = [];
    const seenPhysicalSlots = new Set<number>();

    for (
      let logicalSlot = 0;
      logicalSlot < OPT_CLUB_SQUAD_SLOTS;
      logicalSlot++
    ) {
      const rawPerm = payload[formPermBase + logicalSlot];
      let physSlot = rawPerm;
      if (physSlot >= OPT_CLUB_SQUAD_SLOTS) {
        warnings.push({
          code: 'INVALID_FORMATION_SLOT_PERMUTATION',
          message: `Permutação inválida (${rawPerm}) no clube ${optClubIndex}, vaga ${logicalSlot}; aplicado fallback direto.`,
          offset: formPermBase + logicalSlot,
        });
        physSlot = logicalSlot;
      }

      if (seenPhysicalSlots.has(physSlot)) {
        warnings.push({
          code: 'DUPLICATE_FORMATION_SLOT_PERMUTATION',
          message: `Índice físico duplicado (${physSlot}) na permutação do clube ${optClubIndex}, vaga ${logicalSlot}; vaga ignorada.`,
          offset: formPermBase + logicalSlot,
        });
        continue;
      }
      seenPhysicalSlots.add(physSlot);

      const slotAddr =
        OPT_SQUAD_SLOT32_START + optClubIndex * 64 + physSlot * 2;
      const optPlayerId = view.getUint16(slotAddr, true);
      if (optPlayerId === 0) {
        continue;
      }

      const numAddr = OPT_SQUAD_NUM32_START + optClubIndex * 32 + physSlot;
      const rawNum = payload[numAddr];
      const shirtNumber =
        rawNum === OPT_EMPTY_SHIRT_BYTE ? 0 : clamp(rawNum + 1, 1, 99);

      slots.push({
        slotIndex: logicalSlot,
        optPlayerId,
        shirtNumber,
      });

      if (!playerToClubIndex.has(optPlayerId)) {
        playerToClubIndex.set(optPlayerId, optClubIndex);
      }
    }

    squads.push({
      optClubIndex,
      slots,
    });
  }

  return { squads, playerToClubIndex };
}

/**
 * Lê o bloco completo de 364 bytes de formações/táticas dos 140 clubes (Bloco 5).
 * Regra: SQD-TAC-01, OPT-ISO-01 (docs/ai/opt-formato.md §6).
 */
function parseClubFormations(payload: Uint8Array): ParsedOptFormation[] {
  const formations: ParsedOptFormation[] = [];

  for (let optClubIndex = 0; optClubIndex < OPT_CLUBS_COUNT; optClubIndex++) {
    const formTeam = OPT_FORMATION_CLUB_TEAM_BASE + optClubIndex;
    const base = OPT_FORMATIONS_START + OPT_FORMATION_RECORD_SIZE * formTeam;

    const maxStarterIndex = PES6_STARTERS_COUNT - 1;

    // Mapeia índice físico -> slot lógico (0..10) para decodificar setPieces corretamente
    const physToLogicalStarter = new Map<number, number>();
    for (
      let logicalSlot = 0;
      logicalSlot < PES6_STARTERS_COUNT;
      logicalSlot++
    ) {
      const rawPerm =
        payload[base + OPT_FORMATION_SLOT_PERM_OFFSET + logicalSlot];
      const physSlot = rawPerm < OPT_CLUB_SQUAD_SLOTS ? rawPerm : logicalSlot;
      if (!physToLogicalStarter.has(physSlot)) {
        physToLogicalStarter.set(physSlot, logicalSlot);
      }
    }

    const resolveStarterIndex = (rawIndex: number): number => {
      const mapped = physToLogicalStarter.get(rawIndex);
      if (mapped !== undefined) return mapped;
      return rawIndex <= maxStarterIndex ? rawIndex : 0;
    };

    const quickStrategies: [number, number, number, number] = [
      clamp(
        payload[base + OPT_FORMATION_QUICK_STRATEGIES_OFFSET],
        0,
        PES6_QUICK_STRATEGY_MAX,
      ),
      clamp(
        payload[base + OPT_FORMATION_QUICK_STRATEGIES_OFFSET + 1],
        0,
        PES6_QUICK_STRATEGY_MAX,
      ),
      clamp(
        payload[base + OPT_FORMATION_QUICK_STRATEGIES_OFFSET + 2],
        0,
        PES6_QUICK_STRATEGY_MAX,
      ),
      clamp(
        payload[base + OPT_FORMATION_QUICK_STRATEGIES_OFFSET + 3],
        0,
        PES6_QUICK_STRATEGY_MAX,
      ),
    ];

    const rawCbOverlap = payload[base + OPT_FORMATION_CB_OVERLAP_OFFSET];
    const cbOverlapStarterIndex =
      rawCbOverlap >= 1 && rawCbOverlap <= maxStarterIndex ? rawCbOverlap : 0;
    const strategyAuto =
      payload[base + OPT_FORMATION_STRATEGY_AUTO_OFFSET] === 1;

    const setPiecesBase = base + OPT_FORMATION_SET_PIECES_OFFSET;
    const setPieces = {
      longFreeKick: resolveStarterIndex(payload[setPiecesBase]),
      shortFreeKick: resolveStarterIndex(payload[setPiecesBase + 1]),
      leftCorner: resolveStarterIndex(payload[setPiecesBase + 2]),
      rightCorner: resolveStarterIndex(payload[setPiecesBase + 3]),
      penalty: resolveStarterIndex(payload[setPiecesBase + 4]),
      captain: resolveStarterIndex(payload[setPiecesBase + 5]),
    };

    const parsedPlans = PES6_GAME_PLAN_IDS.map((planId, altIndex) => {
      const planBase =
        base + OPT_FORMATION_PLANS_OFFSET + altIndex * OPT_FORMATION_PLAN_SIZE;
      const slots: ParsedOptFormationSlot[] = [];

      for (let slotIndex = 0; slotIndex < PES6_STARTERS_COUNT; slotIndex++) {
        const rawRole =
          payload[planBase + OPT_FORMATION_PLAN_ROLES_OFFSET + slotIndex];
        const roleCode =
          slotIndex === 0 ? 0 : clamp(rawRole, 1, PES6_ROLE_CODE_MAX);

        let pesX: number | null = null;
        let pesY: number | null = null;
        if (slotIndex > 0) {
          const rawX = payload[planBase + 2 * (slotIndex - 1)];
          const rawY = payload[planBase + 2 * (slotIndex - 1) + 1];
          const clamped = clampPes6CoordsForRole(roleCode, rawX, rawY);
          pesX = clamped.pesX;
          pesY = clamped.pesY;
        }

        let rawArrows =
          payload[planBase + OPT_FORMATION_PLAN_ARROWS_OFFSET + slotIndex];
        if (slotIndex === 0) {
          rawArrows = rawArrows & PES6_ATTACK_ARROW_GK_MASK;
        }
        if (countSetBits8(rawArrows) > PES6_ATTACK_ARROW_MAX_BITS) {
          let sanitized = 0;
          let kept = 0;
          for (
            let bit = 0;
            bit < 8 && kept < PES6_ATTACK_ARROW_MAX_BITS;
            bit++
          ) {
            if ((rawArrows & (1 << bit)) !== 0) {
              sanitized |= 1 << bit;
              kept += 1;
            }
          }
          rawArrows = sanitized;
        }

        const defenseMentality = decodeDefenseMentality(
          payload[
            planBase + OPT_FORMATION_PLAN_DEF_MENTALITY_OFFSET + slotIndex
          ],
        );

        slots.push({
          slotIndex,
          roleCode,
          pesX,
          pesY,
          attackArrows: rawArrows,
          defenseMentality,
        });
      }

      const tsBase = planBase + OPT_FORMATION_PLAN_TEAM_SETTINGS_OFFSET;
      const plan: ParsedOptFormationPlan = {
        planId,
        slots,
        teamSettings: {
          backLine: decodeTeamSettingLevel(payload[tsBase]),
          pressure: decodeTeamSettingLevel(payload[tsBase + 1]),
          offsideTrap: decodeTeamSettingLevel(payload[tsBase + 2]),
          counterAttack: decodeTeamSettingLevel(payload[tsBase + 3]),
        },
      };
      return plan;
    });

    formations.push({
      optClubIndex,
      quickStrategies,
      cbOverlapStarterIndex,
      strategyAuto,
      setPieces,
      plans: {
        plan_a: parsedPlans[0],
        plan_b: parsedPlans[1],
        plan_c: parsedPlans[2],
      },
    });
  }

  return formations;
}

function decodeInjuryTolerance(code: number): Pes6InjuryTolerance {
  if (code === 0) return 'C';
  if (code === 2) return 'A';
  return 'B';
}

function decodeFavouredSide(code: number): Pes6FavouredSide {
  if (code === 1) return 'O';
  if (code === 2) return 'B';
  return 'S';
}

function parseSinglePlayer(params: {
  payload: Uint8Array;
  address: number;
  optPlayerId: number;
  clubByIndex: ReadonlyMap<number, ParsedOptClub>;
  playerToClubIndex: ReadonlyMap<number, number>;
}): ParsedRawOptPlayer | null {
  const { payload, address, optPlayerId, clubByIndex, playerToClubIndex } =
    params;

  const name = decodeUtf16LeNullTerminated(payload, address, 32);
  if (!name || PLACEHOLDER_PLAYER_NAME_PATTERN.test(name)) {
    return null;
  }

  const rawShirtName = decodeAsciiNullTerminated(payload, address + 32, 16);
  const shirtName = rawShirtName.length > 0 ? rawShirtName : null;

  const byte52 = payload[address + 52];
  const preferredFoot: Pes6PreferredFoot = (byte52 & 0x01) === 1 ? 'L' : 'R';

  const byte53 = payload[address + 53];
  const regPosCode = (byte53 >> 4) & 0x0f;

  const attributes99 = {} as Pes6Attributes99;
  const playablePositions: Pes6Position[] = [];
  const specialSkills: Pes6SpecialSkill[] = [];

  for (let i = 0; i < OPT_PLAYER_ATTR99_BYTE_ORDER.length; i++) {
    const b = payload[address + 54 + i];
    const statValue = clamp(
      b & 0x7f,
      PES6_ATTRIBUTE_99_MIN,
      PES6_ATTRIBUTE_99_MAX,
    );
    attributes99[OPT_PLAYER_ATTR99_BYTE_ORDER[i]] = statValue;

    const bit7Active = (b & 0x80) !== 0;
    if (bit7Active) {
      if (i < OPT_PLAYER_POSITION_BIT7_ORDER.length) {
        playablePositions.push(OPT_PLAYER_POSITION_BIT7_ORDER[i]);
      } else {
        const skillIndex = i - OPT_PLAYER_POSITION_BIT7_ORDER.length;
        const skill = OPT_PLAYER_SKILLS_BYTES_66_79[skillIndex];
        if (skill) {
          specialSkills.push(skill);
        }
      }
    }
  }

  const registeredPosition: Pes6Position =
    PES6_REG_POS_CODE_TO_POSITION[regPosCode] ?? playablePositions[0] ?? 'CF';

  if (!playablePositions.includes(registeredPosition)) {
    playablePositions.unshift(registeredPosition);
  }

  const byte80 = payload[address + 80];
  const byte81 = payload[address + 81];

  const attributes8: Pes6Attributes8 = {
    consistency: (byte80 & 0x07) + 1,
    weakFootFrequency: ((byte80 >> 3) & 0x07) + 1,
    condition: (byte81 & 0x07) + 1,
    weakFootAccuracy: ((byte81 >> 3) & 0x07) + 1,
  };

  const injuryTolerance = decodeInjuryTolerance((byte80 >> 6) & 0x03);
  const favouredSide = decodeFavouredSide((byte81 >> 6) & 0x03);

  const byte82 = payload[address + 82];
  for (let bit = 0; bit < OPT_PLAYER_SKILLS_BYTE_82.length; bit++) {
    if ((byte82 & (1 << bit)) !== 0) {
      specialSkills.push(OPT_PLAYER_SKILLS_BYTE_82[bit]);
    }
  }

  const byte84 = payload[address + 84];
  if ((byte84 & 0x80) !== 0) {
    specialSkills.push(OPT_PLAYER_SKILL_BYTE_84_BIT7);
  }

  const growthType = payload[address + OPT_PLAYER_GROWTH_TYPE_OFFSET] & 0xff;
  const heightCm = clamp((payload[address + 88] & 0x3f) + 148, 148, 211);
  const weightKg = clamp(payload[address + 89] & 0x7f, 1, 127);

  const rawNatCode = payload[address + 112] & 0xff;
  const nationalityCode =
    rawNatCode < PES6_NATIONALITIES.length
      ? rawNatCode
      : PES6_NATIONALITIES.length - 1;
  const nationality = PES6_NATIONALITIES[nationalityCode];

  const age = clamp(((payload[address + 113] >> 1) & 0x1f) + 15, 15, 46);

  const originalClubIndex = playerToClubIndex.get(optPlayerId) ?? null;
  const originalClubName =
    originalClubIndex !== null
      ? (clubByIndex.get(originalClubIndex)?.name ?? null)
      : null;

  return {
    optPlayerId,
    name,
    shirtName,
    originalClubIndex,
    originalClubName,
    nationalityCode,
    nationality,
    age,
    heightCm,
    weightKg,
    preferredFoot,
    favouredSide,
    injuryTolerance,
    registeredPosition,
    playablePositions,
    attributes99,
    attributes8,
    specialSkills,
    growthType,
  };
}

/**
 * Pipeline completo e puro de leitura de um PES 6 Option File (PC raw ou PS2 .psu/.xps).
 * Não muta o buffer de entrada e valida todos os 10 checksums antes de decifrar a Camada 2.
 */
export function parsePes6OptionFile(
  fileName: string,
  buffer: Uint8Array,
): ParsedOptFileResult {
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  const { platform, payload, containerMeta } = extractOptContainer(
    fileName,
    buffer,
  );

  if (payload.length !== OPT_PAYLOAD_LENGTH) {
    throw new OptParseError(
      `Payload interna inválida: esperado ${OPT_PAYLOAD_LENGTH} bytes.`,
      {
        code: 'OPT_INVALID_SIZE',
        offset: 0,
        field: 'payloadLength',
      },
    );
  }

  validateBlockChecksums(payload);
  decryptLayer2InPlace(payload);

  const warnings: OptParseWarning[] = [];
  const clubs = parseClubs(payload);
  const clubByIndex = new Map<number, ParsedOptClub>(
    clubs.map((club) => [club.optClubIndex, club]),
  );

  const { squads, playerToClubIndex } = parseClubSquads(payload, warnings);
  const formations = parseClubFormations(payload);

  const players: ParsedRawOptPlayer[] = [];

  for (
    let optPlayerId = OPT_BASE_PLAYER_MIN_ID;
    optPlayerId <= OPT_BASE_PLAYER_MAX_ID;
    optPlayerId++
  ) {
    const address =
      OPT_BASE_PLAYER_START + optPlayerId * OPT_PLAYER_RECORD_SIZE;
    const parsed = parseSinglePlayer({
      payload,
      address,
      optPlayerId,
      clubByIndex,
      playerToClubIndex,
    });
    if (parsed) {
      players.push(parsed);
    }
  }

  for (
    let optPlayerId = OPT_EDIT_PLAYER_MIN_ID;
    optPlayerId <= OPT_EDIT_PLAYER_MAX_ID;
    optPlayerId++
  ) {
    const address =
      OPT_EDIT_PLAYER_START +
      (optPlayerId - OPT_EDIT_PLAYER_MIN_ID) * OPT_PLAYER_RECORD_SIZE;
    const parsed = parseSinglePlayer({
      payload,
      address,
      optPlayerId,
      clubByIndex,
      playerToClubIndex,
    });
    if (parsed) {
      players.push(parsed);
    }
  }

  return {
    platform,
    sha256,
    containerMeta,
    clubs,
    players,
    squads,
    formations,
    warnings,
  };
}
