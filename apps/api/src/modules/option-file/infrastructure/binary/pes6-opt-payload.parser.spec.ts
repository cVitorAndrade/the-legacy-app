import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { parsePes6OptionFile } from './pes6-opt-payload.parser';
import {
  buildSyntheticPcOptBuffer,
  buildSyntheticPs2PsuBuffer,
  buildSyntheticPs2XpsBuffer,
} from './pes6-opt-synthetic.builder';
import { OPT_BLOCK_START, OPT_PAYLOAD_LENGTH } from './pes6-opt.constants';

function makeStats99(overrides?: Partial<Pes6Attributes99>): Pes6Attributes99 {
  const base = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    base[key] = 80;
  }
  return { ...base, ...overrides };
}

describe('parsePes6OptionFile (PC + PS2 .psu/.xps)', () => {
  it('lê arquivo PC raw sem mutar o buffer de entrada e extrai clubes, jogadores UTF-16LE, atributos 1–99, 1–8, estrelas (incluindo Long Throw), idade e elencos via Formations.getSlot()', () => {
    const permutation = Array.from({ length: 32 }, (_, idx) => idx);
    // Troca lógica slot 0 ↔ físico 5 para validar indireção de Formations.getSlot()
    permutation[0] = 5;
    permutation[5] = 0;

    const buffer = buildSyntheticPcOptBuffer({
      clubs: [
        {
          optClubIndex: 12,
          name: 'FC Barcelona',
          abbreviation: 'BAR',
          primaryRgb: [0, 77, 152],
          secondaryRgb: [165, 0, 68],
          stadiumIndex: 7,
          emblemId: 127,
        },
      ],
      players: [
        {
          optPlayerId: 1500,
          name: 'Kaká',
          shirtName: 'KAKA',
          nationalityCode: 45, // Brazil
          age: 24,
          heightCm: 186,
          weightKg: 78,
          preferredFoot: 'R',
          favouredSide: 'B',
          injuryTolerance: 'A',
          registeredPosition: 'AM',
          playablePositions: ['AM', 'SS', 'CF'],
          attributes99: makeStats99({
            attack: 91,
            technique: 95,
            dribbleAccuracy: 94,
            shortPassAccuracy: 90,
            shotAccuracy: 88,
            goalkeepingSkills: 50,
          }),
          attributes8: {
            condition: 7,
            consistency: 8,
            weakFootFrequency: 6,
            weakFootAccuracy: 7,
          },
          specialSkills: ['drible', 'passe_de_primeira', 'arremesso_longo'],
          growthType: 42,
          extraCel2Bits: 0x3b, // valida leitura isolada de Long Throw bit 7
          extraByte113LowHighBits: 0xc1, // valida leitura isolada de age bits 1..5
        },
        {
          optPlayerId: 32768,
          name: 'Čech',
          shirtName: 'CECH',
          nationalityCode: 4, // Czech Republic
          age: 24,
          heightCm: 196,
          weightKg: 90,
          preferredFoot: 'L',
          favouredSide: 'S',
          injuryTolerance: 'C',
          registeredPosition: 'GK',
          playablePositions: ['GK'],
          attributes99: makeStats99({
            attack: 30,
            goalkeepingSkills: 96,
            response: 94,
            defense: 92,
            jump: 89,
          }),
          attributes8: {
            condition: 8,
            consistency: 8,
            weakFootFrequency: 4,
            weakFootAccuracy: 4,
          },
          specialSkills: ['goleiro_1x1', 'goleiro_pegador_penalti'],
        },
      ],
      squads: [
        {
          optClubIndex: 12,
          slotPermutation: permutation,
          physicalSlots: [
            { physicalIndex: 5, optPlayerId: 32768, shirtNumber: 1 },
            { physicalIndex: 0, optPlayerId: 1500, shirtNumber: 22 },
          ],
        },
      ],
    });

    const originalSnapshot = Uint8Array.from(buffer);

    const parsed = parsePes6OptionFile('KONAMI-WIN32PES6OPT', buffer);

    // Nunca muta buffer de entrada
    expect(buffer).toEqual(originalSnapshot);

    expect(parsed.platform).toBe('pc_raw');
    expect(parsed.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(parsed.containerMeta).toBeNull();
    expect(parsed.clubs).toHaveLength(140);
    expect(parsed.clubs[12]).toMatchObject({
      optClubIndex: 12,
      name: 'FC Barcelona',
      abbreviation: 'BAR',
      primaryColorHex: '#004d98',
      secondaryColorHex: '#a50044',
      stadiumIndex: 7,
      emblemId: 127,
    });

    // Squad resolvido via permutação (lógico 0 → físico 5 = Čech camisa 1)
    expect(parsed.squads[12].slots).toEqual([
      { slotIndex: 0, optPlayerId: 32768, shirtNumber: 1 },
      { slotIndex: 5, optPlayerId: 1500, shirtNumber: 22 },
    ]);

    expect(parsed.players).toHaveLength(2);
    const kaka = parsed.players.find((p) => p.optPlayerId === 1500);
    expect(kaka).toMatchObject({
      name: 'Kaká',
      shirtName: 'KAKA',
      nationality: 'Brazil',
      nationalityCode: 45,
      originalClubIndex: 12,
      originalClubName: 'FC Barcelona',
      age: 24,
      heightCm: 186,
      weightKg: 78,
      preferredFoot: 'R',
      favouredSide: 'B',
      injuryTolerance: 'A',
      registeredPosition: 'AM',
      playablePositions: ['AM', 'SS', 'CF'],
      attributes8: {
        condition: 7,
        consistency: 8,
        weakFootFrequency: 6,
        weakFootAccuracy: 7,
      },
      specialSkills: ['drible', 'passe_de_primeira', 'arremesso_longo'],
      growthType: 42,
    });
    expect(kaka?.attributes99.technique).toBe(95);
    expect('overall' in (kaka ?? {})).toBe(false);

    const cech = parsed.players.find((p) => p.optPlayerId === 32768);
    expect(cech).toMatchObject({
      name: 'Čech',
      nationality: 'Czech Republic',
      registeredPosition: 'GK',
      preferredFoot: 'L',
      injuryTolerance: 'C',
      originalClubIndex: 12,
      originalClubName: 'FC Barcelona',
    });
    expect(cech?.attributes99.attack).toBe(30);
    expect(cech?.attributes99.goalkeepingSkills).toBe(96);
  });

  it('emite warning e evita duplicata quando slotPermutation contém índice físico duplicado', () => {
    const duplicatePermutation = Array.from({ length: 32 }, (_, idx) => idx);
    duplicatePermutation[1] = 0; // duplica índice físico 0

    const buffer = buildSyntheticPcOptBuffer({
      squads: [
        {
          optClubIndex: 0,
          slotPermutation: duplicatePermutation,
          physicalSlots: [
            { physicalIndex: 0, optPlayerId: 100, shirtNumber: 9 },
          ],
        },
      ],
    });

    const parsed = parsePes6OptionFile('KONAMI-WIN32PES6OPT', buffer);
    expect(
      parsed.warnings.some(
        (w) => w.code === 'DUPLICATE_FORMATION_SLOT_PERMUTATION',
      ),
    ).toBe(true);
    expect(
      parsed.squads[0].slots.filter((s) => s.optPlayerId === 100),
    ).toHaveLength(1);
  });

  it('lê corretamente containers PS2 .psu e .xps preservando containerMeta', () => {
    const players = [
      {
        optPlayerId: 100,
        name: 'Adriano',
        nationalityCode: 45,
        age: 24,
        heightCm: 189,
        weightKg: 87,
        preferredFoot: 'L' as const,
        favouredSide: 'S' as const,
        injuryTolerance: 'B' as const,
        registeredPosition: 'CF' as const,
        attributes99: makeStats99({ attack: 95, shotPower: 99 }),
        attributes8: {
          condition: 7,
          consistency: 6,
          weakFootFrequency: 3,
          weakFootAccuracy: 4,
        },
      },
    ];

    const psuBuffer = buildSyntheticPs2PsuBuffer({ players });
    const psuParsed = parsePes6OptionFile('BESLES-54203PES6OPT.psu', psuBuffer);
    expect(psuParsed.platform).toBe('ps2_psu');
    expect(psuParsed.containerMeta?.gameId).toBe('BESLES-54203PES6OPT');
    expect(psuParsed.players[0].name).toBe('Adriano');

    const xpsBuffer = buildSyntheticPs2XpsBuffer({
      players,
      gameName: 'PES 6 PAL',
      saveName: 'OPT01',
    });
    const xpsParsed = parsePes6OptionFile('pes6.xps', xpsBuffer);
    expect(xpsParsed.platform).toBe('ps2_xps');
    expect(xpsParsed.containerMeta?.gameId).toBe('BESLES-54203PES6OPT');
    expect(xpsParsed.containerMeta?.gameName).toBe('PES 6 PAL');
    expect(xpsParsed.players[0].name).toBe('Adriano');
  });

  it('lança OptParseError tipado para arquivo vazio, truncado, magic inválido, checksum corrompido, Game ID PS2 inválido e .max ainda não suportado', () => {
    expect(() =>
      parsePes6OptionFile('KONAMI-WIN32PES6OPT', new Uint8Array(0)),
    ).toThrow(OptParseError);

    expect(() =>
      parsePes6OptionFile('KONAMI-WIN32PES6OPT', new Uint8Array(1024)),
    ).toThrow(OptParseError);

    const badMagic = new Uint8Array(OPT_PAYLOAD_LENGTH);
    expect(() => parsePes6OptionFile('KONAMI-WIN32PES6OPT', badMagic)).toThrow(
      OptParseError,
    );

    // Corrompe 1 byte no bloco 4 sem atualizar checksum
    const corruptedChecksum = buildSyntheticPcOptBuffer({});
    corruptedChecksum[OPT_BLOCK_START[4] + 20] ^= 0xff;
    try {
      parsePes6OptionFile('KONAMI-WIN32PES6OPT', corruptedChecksum);
      fail('Deveria falhar na validação de checksum');
    } catch (err) {
      expect(err).toBeInstanceOf(OptParseError);
      expect((err as OptParseError).code).toBe('OPT_CHECKSUM_MISMATCH');
      expect((err as OptParseError).field).toBe('block[4].checksum');
    }

    const badPs2 = buildSyntheticPs2PsuBuffer({ gameId: 'SLUS-00000OTHER' });
    try {
      parsePes6OptionFile('invalid.psu', badPs2);
      fail('Deveria rejeitar Game ID PS2 incompatível');
    } catch (err) {
      expect(err).toBeInstanceOf(OptParseError);
      expect((err as OptParseError).code).toBe('OPT_INVALID_PS2_GAME_ID');
    }

    const maxHeader = Buffer.concat([
      Buffer.from('Ps2PowerSave', 'ascii'),
      Buffer.alloc(100),
    ]);
    try {
      parsePes6OptionFile('save.max', maxHeader);
      fail('Deveria informar .max planejado para Fase 7');
    } catch (err) {
      expect(err).toBeInstanceOf(OptParseError);
      expect((err as OptParseError).code).toBe('OPT_PS2_MAX_NOT_YET_SUPPORTED');
    }
  });

  it('SQD-TAC-01 / OPT-ISO-01: extrai bloco 364B de formações dos 140 clubes remapeando setPieces pela slotPermutation, aplicando clamping e mascaramento de setas', () => {
    const permutation = Array.from({ length: 32 }, (_, idx) => idx);
    // Troca físico 7 ↔ lógico 2 e físico 9 ↔ lógico 5
    permutation[2] = 7;
    permutation[7] = 2;
    permutation[5] = 9;
    permutation[9] = 5;

    const buffer = buildSyntheticPcOptBuffer({
      squads: [
        {
          optClubIndex: 3,
          slotPermutation: permutation,
          physicalSlots: [],
        },
      ],
      formations: [
        {
          optClubIndex: 3,
          quickStrategies: [2, 5, 11, 99], // 99 clampa para 11
          cbOverlapStarterIndex: 4,
          strategyAuto: true,
          // Físico 7 -> lógico 2; Físico 9 -> lógico 5; Físico 1 -> lógico 1; Físico 3 -> lógico 3
          rawSetPieces: [7, 9, 1, 3, 7, 9],
          plans: [
            {
              slots: [
                {
                  slotIndex: 0,
                  roleCode: 9, // GK sempre força roleCode 0
                  attackArrows: 0xff, // GK só aceita máscara 0x11 (← e →)
                  defenseMentality: 'low',
                },
                {
                  slotIndex: 1,
                  roleCode: 8, // LB (DEF: X 2..15, flank left: Y <= 50)
                  pesX: 40, // fora de DEF -> clampa para 15
                  pesY: 80, // fora de flanco esquerdo -> clampa para 50
                  attackArrows: 0b0011_1111, // 6 bits -> trunca para primeiros 2 bits (0b0000_0011)
                  defenseMentality: 'high',
                },
                {
                  slotIndex: 2,
                  roleCode: 37, // CF (ATT: X 35..47)
                  pesX: 10, // fora de ATT -> clampa para 35
                  pesY: 52,
                  attackArrows: 0b0001_0000, // →
                  defenseMentality: 'normal',
                },
              ],
              teamSettings: {
                backLine: 'A',
                pressure: 'C',
                offsideTrap: 'B',
                counterAttack: 'A',
              },
            },
          ],
        },
      ],
    });

    const originalSnapshot = Uint8Array.from(buffer);
    const parsed = parsePes6OptionFile('KONAMI-WIN32PES6OPT', buffer);

    expect(buffer).toEqual(originalSnapshot);
    expect(parsed.formations).toHaveLength(140);

    const club3 = parsed.formations![3];
    expect(club3.optClubIndex).toBe(3);
    expect(club3.quickStrategies).toEqual([2, 5, 11, 11]);
    expect(club3.cbOverlapStarterIndex).toBe(4);
    expect(club3.strategyAuto).toBe(true);
    expect(club3.setPieces).toEqual({
      longFreeKick: 2,
      shortFreeKick: 5,
      leftCorner: 1,
      rightCorner: 3,
      penalty: 2,
      captain: 5,
    });

    const planA = club3.plans.plan_a;
    expect(planA.planId).toBe('plan_a');
    expect(planA.slots).toHaveLength(11);
    expect(planA.slots[0]).toEqual({
      slotIndex: 0,
      roleCode: 0,
      pesX: null,
      pesY: null,
      attackArrows: 0x11,
      defenseMentality: 'low',
    });
    expect(planA.slots[1]).toEqual({
      slotIndex: 1,
      roleCode: 8,
      pesX: 15,
      pesY: 50,
      attackArrows: 0b0000_0011,
      defenseMentality: 'high',
    });
    expect(planA.slots[2]).toEqual({
      slotIndex: 2,
      roleCode: 37,
      pesX: 35,
      pesY: 52,
      attackArrows: 0b0001_0000,
      defenseMentality: 'normal',
    });
    expect(planA.teamSettings).toEqual({
      backLine: 'A',
      pressure: 'C',
      offsideTrap: 'B',
      counterAttack: 'A',
    });
    expect(club3.plans.plan_b.planId).toBe('plan_b');
    expect(club3.plans.plan_c.planId).toBe('plan_c');
  });
});
