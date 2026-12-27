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
  OPT_CLUB_ABBR_BYTES,
  OPT_CLUB_ABBR_OFFSET,
  OPT_CLUB_EMBLEM_OFFSET,
  OPT_CLUB_NAME_BYTES,
  OPT_CLUB_PRIMARY_RGB_OFFSET,
  OPT_CLUB_RECORD_SIZE,
  OPT_CLUB_SECONDARY_RGB_OFFSET,
  OPT_CLUB_SQUAD_SLOTS,
  OPT_CLUB_STADIUM_OFFSET,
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
  OPT_PLAYER_AGE_BASE,
  OPT_PLAYER_AGE_MAX,
  OPT_PLAYER_AGE_OFFSET,
  OPT_PLAYER_ATTR8_BYTE0_OFFSET,
  OPT_PLAYER_ATTR8_BYTE1_OFFSET,
  OPT_PLAYER_ATTR99_BYTE_ORDER,
  OPT_PLAYER_ATTR99_START_OFFSET,
  OPT_PLAYER_FOOT_OFFSET,
  OPT_PLAYER_GROWTH_TYPE_OFFSET,
  OPT_PLAYER_HEIGHT_BASE_CM,
  OPT_PLAYER_HEIGHT_MAX_CM,
  OPT_PLAYER_HEIGHT_OFFSET,
  OPT_PLAYER_NAME_BYTES,
  OPT_PLAYER_NAME_MAX_CHARS,
  OPT_PLAYER_NAME_OFFSET,
  OPT_PLAYER_NATIONALITY_OFFSET,
  OPT_PLAYER_POSITION_BIT7_ORDER,
  OPT_PLAYER_RECORD_SIZE,
  OPT_PLAYER_REG_POS_OFFSET,
  OPT_PLAYER_SHIRT_NAME_BYTES,
  OPT_PLAYER_SHIRT_NAME_MAX_CHARS,
  OPT_PLAYER_SHIRT_NAME_OFFSET,
  OPT_PLAYER_SKILLS_BYTES_66_79,
  OPT_PLAYER_SKILLS_BYTE_82,
  OPT_PLAYER_SKILLS_BYTE82_OFFSET,
  OPT_PLAYER_SKILLS_BYTE84_OFFSET,
  OPT_PLAYER_SKILL_BYTE_84_BIT7,
  OPT_PLAYER_WEIGHT_MAX_KG,
  OPT_PLAYER_WEIGHT_MIN_KG,
  OPT_PLAYER_WEIGHT_OFFSET,
  OPT_SQUAD_NUM32_CLUB_STRIDE,
  OPT_SQUAD_NUM32_START,
  OPT_SQUAD_SLOT32_CLUB_STRIDE,
  OPT_SQUAD_SLOT32_START,
  OPT_SQUAD_SLOT_ENTRY_BYTES,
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

// Regra: OPT-STR-01 — nome de clube em UTF-8 null-terminated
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
  const limit = Math.min(bytes.length, start + maxLength);
  let output = '';
  for (let i = start; i < limit; i++) {
    const byte = bytes[i];
    if (byte === 0) break;
    if (byte >= 0x20 && byte <= 0x7e) {
      output += String.fromCharCode(byte);
    }
  }
  return output.trim();
}

// Regra: OPT-STR-01 (A03-04) — nome de camisa estritamente ASCII uppercase, máx. 15 chars, sem bytes >= 0x80
function decodeShirtNameAscii(params: {
  bytes: Uint8Array;
  start: number;
  maxLength: number;
  optPlayerId: number;
  warnings: OptParseWarning[];
}): string | null {
  const { bytes, start, maxLength, optPlayerId, warnings } = params;
  const limit = Math.min(bytes.length, start + maxLength);
  let rawAscii = '';
  let discardedInvalidBytes = false;

  for (let i = start; i < limit; i++) {
    const byte = bytes[i];
    if (byte === 0) break;
    if (byte >= 0x20 && byte <= 0x7e) {
      rawAscii += String.fromCharCode(byte);
    } else {
      discardedInvalidBytes = true;
    }
  }

  if (discardedInvalidBytes) {
    warnings.push({
      code: 'INVALID_SHIRT_NAME_BYTES',
      message: `Bytes não-ASCII ignorados no shirtName do jogador ${optPlayerId}.`,
      offset: start,
    });
  }

  const sanitized = rawAscii
    .toUpperCase()
    .replace(/[^A-Z0-9._ -]/g, '')
    .trim()
    .slice(0, OPT_PLAYER_SHIRT_NAME_MAX_CHARS)
    .trim();

  return sanitized.length > 0 ? sanitized : null;
}

// Regra: OPT-STR-01 (A03-04) — nome do jogador em UTF-16LE completo, máx. 15 chars
function decodeUtf16LeNullTerminated(
  bytes: Uint8Array,
  start: number,
  byteLength: number,
  maxChars?: number,
): string {
  const limit = Math.min(bytes.length, start + byteLength);
  let end = start;
  while (end + 1 < limit) {
    if (bytes[end] === 0 && bytes[end + 1] === 0) {
      break;
    }
    end += 2;
  }
  const decoded = Buffer.from(bytes.subarray(start, end))
    .toString('utf16le')
    .trim();
  if (maxChars !== undefined && decoded.length > maxChars) {
    return decoded.slice(0, maxChars).trim();
  }
  return decoded;
}

// Regra: OPT-VAL-01 (A03-04) — validação 100% estrita dos 10 checksums de bloco antes da Camada 2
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
    const rawName = decodeUtf8NullTerminated(
      payload,
      addr,
      OPT_CLUB_NAME_BYTES,
    );
    const name = rawName || `Club ${optClubIndex + 1}`;
    const rawAbbr = decodeAsciiNullTerminated(
      payload,
      addr + OPT_CLUB_ABBR_OFFSET,
      OPT_CLUB_ABBR_BYTES,
    )
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const abbreviation =
      rawAbbr.length === OPT_CLUB_ABBR_BYTES
        ? rawAbbr
        : name
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, OPT_CLUB_ABBR_BYTES)
            .padEnd(OPT_CLUB_ABBR_BYTES, 'X');

    const emblemId = view.getUint16(addr + OPT_CLUB_EMBLEM_OFFSET, true);
    const primaryColorHex = rgbToHex(
      payload[addr + OPT_CLUB_PRIMARY_RGB_OFFSET],
      payload[addr + OPT_CLUB_PRIMARY_RGB_OFFSET + 1],
      payload[addr + OPT_CLUB_PRIMARY_RGB_OFFSET + 2],
    );
    const secondaryColorHex = rgbToHex(
      payload[addr + OPT_CLUB_SECONDARY_RGB_OFFSET],
      payload[addr + OPT_CLUB_SECONDARY_RGB_OFFSET + 1],
      payload[addr + OPT_CLUB_SECONDARY_RGB_OFFSET + 2],
    );
    const stadiumIndex = payload[addr + OPT_CLUB_STADIUM_OFFSET];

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
        OPT_SQUAD_SLOT32_START +
        optClubIndex * OPT_SQUAD_SLOT32_CLUB_STRIDE +
        physSlot * OPT_SQUAD_SLOT_ENTRY_BYTES;
      const optPlayerId = view.getUint16(slotAddr, true);
      if (optPlayerId === 0) {
        continue;
      }

      const numAddr =
        OPT_SQUAD_NUM32_START +
        optClubIndex * OPT_SQUAD_NUM32_CLUB_STRIDE +
        physSlot;
      const rawNum = payload[numAddr];
      // Regra: SQD-ELE-02 (A03-04) — 0xFF representa vaga sem camisa (`null`, nunca `0`)
      const shirtNumber =
        rawNum === OPT_EMPTY_SHIRT_BYTE ? null : clamp(rawNum + 1, 1, 99);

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

function sanitizeClubSquads(params: {
  rawSquads: ParsedOptSquad[];
  validPlayerIds: ReadonlySet<number>;
  warnings: OptParseWarning[];
}): ParsedOptSquad[] {
  const { rawSquads, validPlayerIds, warnings } = params;
  const seenValidPlayers = new Map<number, number>();
  const sanitizedSquads: ParsedOptSquad[] = [];

  for (const squad of rawSquads) {
    const cleanSlots: ParsedOptSquadSlot[] = [];

    for (const slot of squad.slots) {
      if (!validPlayerIds.has(slot.optPlayerId)) {
        warnings.push({
          code: 'GHOST_SQUAD_PLAYER_IGNORED',
          message: `Jogador fantasma/placeholder (optPlayerId ${slot.optPlayerId}) ignorado no elenco do clube ${squad.optClubIndex}, vaga ${slot.slotIndex}.`,
        });
        continue;
      }

      const existingClubIndex = seenValidPlayers.get(slot.optPlayerId);
      if (existingClubIndex !== undefined) {
        warnings.push({
          code: 'DUPLICATE_PLAYER_IN_MULTIPLE_CLUBS',
          message: `Jogador ${slot.optPlayerId} aparece duplicado nos clubes ${existingClubIndex} e ${squad.optClubIndex}; ocorrência no clube ${squad.optClubIndex} foi ignorada.`,
        });
        continue;
      }

      seenValidPlayers.set(slot.optPlayerId, squad.optClubIndex);
      cleanSlots.push(slot);
    }

    sanitizedSquads.push({
      optClubIndex: squad.optClubIndex,
      slots: cleanSlots,
    });
  }

  return sanitizedSquads;
}

/**
 * Lê o bloco completo de 364 bytes de formações/táticas dos 140 clubes (Bloco 5).
 * Regra: SQD-TAC-01, OPT-ISO-01 (docs/ai/opt-formato.md §6, A03-04).
 */
function parseClubFormations(
  payload: Uint8Array,
  populatedClubIndices: ReadonlySet<number>,
  warnings: OptParseWarning[],
): ParsedOptFormation[] {
  const formations: ParsedOptFormation[] = [];

  for (let optClubIndex = 0; optClubIndex < OPT_CLUBS_COUNT; optClubIndex++) {
    const formTeam = OPT_FORMATION_CLUB_TEAM_BASE + optClubIndex;
    const base = OPT_FORMATIONS_START + OPT_FORMATION_RECORD_SIZE * formTeam;
    const isPopulatedClub = populatedClubIndices.has(optClubIndex);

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

    // Regra: SQD-TAC-01 (A03-04) — fallback seguro para jogador de linha (1), nunca GK (0)
    const resolveStarterIndex = (rawIndex: number): number => {
      const mapped = physToLogicalStarter.get(rawIndex);
      if (mapped !== undefined) return mapped;
      return rawIndex >= 1 && rawIndex <= maxStarterIndex ? rawIndex : 1;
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
      const seenOutfieldRoles = new Set<number>();
      let hasAnyNonZeroOutfieldRole = false;
      let hasInvalidRole = false;
      let hasDuplicateRole = false;

      for (let slotIndex = 0; slotIndex < PES6_STARTERS_COUNT; slotIndex++) {
        const rawRole =
          payload[planBase + OPT_FORMATION_PLAN_ROLES_OFFSET + slotIndex];
        if (slotIndex > 0) {
          if (rawRole !== 0) {
            hasAnyNonZeroOutfieldRole = true;
          }
          if (rawRole === 0 || rawRole > PES6_ROLE_CODE_MAX) {
            hasInvalidRole = true;
          }
        }
        const roleCode =
          slotIndex === 0 ? 0 : clamp(rawRole, 1, PES6_ROLE_CODE_MAX);
        if (slotIndex > 0) {
          if (seenOutfieldRoles.has(roleCode)) {
            hasDuplicateRole = true;
          }
          seenOutfieldRoles.add(roleCode);
        }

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

      // Emite warnings explícitos para clubes populados ou planos parcialmente preenchidos
      if (isPopulatedClub || hasAnyNonZeroOutfieldRole) {
        if (hasInvalidRole) {
          warnings.push({
            code: 'INVALID_FORMATION_ROLE_CODE',
            message: `Role tático zerado ou fora de 1..40 na formação do clube ${optClubIndex} (${planId}); aplicado clamp defensivo.`,
            offset: planBase + OPT_FORMATION_PLAN_ROLES_OFFSET,
          });
        }
        if (hasDuplicateRole) {
          warnings.push({
            code: 'DUPLICATE_FORMATION_ROLE_CODE',
            message: `Roles táticos duplicados detectados na formação do clube ${optClubIndex} (${planId}).`,
            offset: planBase + OPT_FORMATION_PLAN_ROLES_OFFSET,
          });
        }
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
  warnings: OptParseWarning[];
}): ParsedRawOptPlayer | null {
  const {
    payload,
    address,
    optPlayerId,
    clubByIndex,
    playerToClubIndex,
    warnings,
  } = params;

  const name = decodeUtf16LeNullTerminated(
    payload,
    address + OPT_PLAYER_NAME_OFFSET,
    OPT_PLAYER_NAME_BYTES,
    OPT_PLAYER_NAME_MAX_CHARS,
  );
  if (!name || PLACEHOLDER_PLAYER_NAME_PATTERN.test(name)) {
    return null;
  }

  const shirtName = decodeShirtNameAscii({
    bytes: payload,
    start: address + OPT_PLAYER_SHIRT_NAME_OFFSET,
    maxLength: OPT_PLAYER_SHIRT_NAME_BYTES,
    optPlayerId,
    warnings,
  });

  const byte52 = payload[address + OPT_PLAYER_FOOT_OFFSET];
  const preferredFoot: Pes6PreferredFoot = (byte52 & 0x01) === 1 ? 'L' : 'R';

  const byte53 = payload[address + OPT_PLAYER_REG_POS_OFFSET];
  const regPosCode = (byte53 >> 4) & 0x0f;

  const attributes99 = {} as Pes6Attributes99;
  let playablePositions: Pes6Position[] = [];
  const specialSkills: Pes6SpecialSkill[] = [];

  for (let i = 0; i < OPT_PLAYER_ATTR99_BYTE_ORDER.length; i++) {
    const b = payload[address + OPT_PLAYER_ATTR99_START_OFFSET + i];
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

  const mappedRegPos = PES6_REG_POS_CODE_TO_POSITION[regPosCode];
  if (!mappedRegPos) {
    warnings.push({
      code: 'INVALID_REGISTERED_POSITION',
      message: `Código regPos inválido (${regPosCode}) no jogador ${optPlayerId} ("${name}"); aplicado fallback de posição.`,
      offset: address + OPT_PLAYER_REG_POS_OFFSET,
    });
  }
  const registeredPosition: Pes6Position =
    mappedRegPos ?? playablePositions[0] ?? 'CF';

  // Regra: TRN-POS-01 (A03-04, A03-06) — sanitiza mistura GK <-> linha de patches editados emitindo warning explícito
  if (registeredPosition === 'GK') {
    const hadOutfield = playablePositions.some((pos) => pos !== 'GK');
    if (hadOutfield) {
      warnings.push({
        code: 'INVALID_GK_OUTFIELD_MIX',
        message: `Goleiro ${optPlayerId} ("${name}") possuía posições de linha no .opt; sanitizado para apenas GK.`,
        offset: address + OPT_PLAYER_ATTR99_START_OFFSET,
      });
    }
    playablePositions = ['GK'];
  } else {
    const hadGk = playablePositions.includes('GK');
    if (hadGk) {
      warnings.push({
        code: 'INVALID_GK_OUTFIELD_MIX',
        message: `Jogador de linha ${optPlayerId} ("${name}") possuía flag GK no .opt; flag GK removida.`,
        offset: address + OPT_PLAYER_ATTR99_START_OFFSET,
      });
      playablePositions = playablePositions.filter((pos) => pos !== 'GK');
    }
    if (!playablePositions.includes(registeredPosition)) {
      playablePositions.unshift(registeredPosition);
    }
  }

  const byte80 = payload[address + OPT_PLAYER_ATTR8_BYTE0_OFFSET];
  const byte81 = payload[address + OPT_PLAYER_ATTR8_BYTE1_OFFSET];

  const attributes8: Pes6Attributes8 = {
    consistency: (byte80 & 0x07) + 1,
    weakFootFrequency: ((byte80 >> 3) & 0x07) + 1,
    condition: (byte81 & 0x07) + 1,
    weakFootAccuracy: ((byte81 >> 3) & 0x07) + 1,
  };

  const injuryTolerance = decodeInjuryTolerance((byte80 >> 6) & 0x03);
  const favouredSide = decodeFavouredSide((byte81 >> 6) & 0x03);

  const byte82 = payload[address + OPT_PLAYER_SKILLS_BYTE82_OFFSET];
  for (let bit = 0; bit < OPT_PLAYER_SKILLS_BYTE_82.length; bit++) {
    if ((byte82 & (1 << bit)) !== 0) {
      specialSkills.push(OPT_PLAYER_SKILLS_BYTE_82[bit]);
    }
  }

  const byte84 = payload[address + OPT_PLAYER_SKILLS_BYTE84_OFFSET];
  if ((byte84 & 0x80) !== 0) {
    specialSkills.push(OPT_PLAYER_SKILL_BYTE_84_BIT7);
  }

  const growthType = payload[address + OPT_PLAYER_GROWTH_TYPE_OFFSET] & 0xff;
  const heightCm = clamp(
    (payload[address + OPT_PLAYER_HEIGHT_OFFSET] & 0x3f) +
      OPT_PLAYER_HEIGHT_BASE_CM,
    OPT_PLAYER_HEIGHT_BASE_CM,
    OPT_PLAYER_HEIGHT_MAX_CM,
  );
  const weightKg = clamp(
    payload[address + OPT_PLAYER_WEIGHT_OFFSET] & 0x7f,
    OPT_PLAYER_WEIGHT_MIN_KG,
    OPT_PLAYER_WEIGHT_MAX_KG,
  );

  const rawNatCode = payload[address + OPT_PLAYER_NATIONALITY_OFFSET] & 0xff;
  if (rawNatCode >= PES6_NATIONALITIES.length) {
    warnings.push({
      code: 'INVALID_NATIONALITY_CODE',
      message: `Código de nacionalidade fora da tabela (${rawNatCode}) no jogador ${optPlayerId} ("${name}"); aplicado fallback Free Nationality.`,
      offset: address + OPT_PLAYER_NATIONALITY_OFFSET,
    });
  }
  const nationalityCode =
    rawNatCode < PES6_NATIONALITIES.length
      ? rawNatCode
      : PES6_NATIONALITIES.length - 1;
  const nationality = PES6_NATIONALITIES[nationalityCode];

  const age = clamp(
    ((payload[address + OPT_PLAYER_AGE_OFFSET] >> 1) & 0x1f) +
      OPT_PLAYER_AGE_BASE,
    OPT_PLAYER_AGE_BASE,
    OPT_PLAYER_AGE_MAX,
  );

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
 * Regra: OPT-ISO-01, OPT-VAL-01, OPT-STR-01.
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

  const { squads: rawSquads, playerToClubIndex } = parseClubSquads(
    payload,
    warnings,
  );

  const players: ParsedRawOptPlayer[] = [];
  const validPlayerIds = new Set<number>();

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
      warnings,
    });
    if (parsed) {
      players.push(parsed);
      validPlayerIds.add(parsed.optPlayerId);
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
      warnings,
    });
    if (parsed) {
      players.push(parsed);
      validPlayerIds.add(parsed.optPlayerId);
    }
  }

  const squads = sanitizeClubSquads({
    rawSquads,
    validPlayerIds,
    warnings,
  });

  const populatedClubIndices = new Set<number>(
    squads.filter((squad) => squad.slots.length > 0).map((s) => s.optClubIndex),
  );
  const formations = parseClubFormations(
    payload,
    populatedClubIndices,
    warnings,
  );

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
