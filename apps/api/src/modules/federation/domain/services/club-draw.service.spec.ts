import {
  deriveClubDrawEffectiveSeed,
  deriveNextClubDrawSeed,
  runDeterministicClubDraw,
  validateClubDrawPots,
  verifyClubDrawFingerprint,
} from './club-draw.service';

describe('club-draw.service (FED-MEM-05)', () => {
  const clubs = [
    {
      id: 'club-b',
      name: 'Barcelona',
      abbreviation: 'BAR',
      divisionId: 'div-1',
      divisionName: 'Série A',
      divisionLevel: 1,
      managerId: null,
    },
    {
      id: 'club-a',
      name: 'Arsenal',
      abbreviation: 'ASN',
      divisionId: 'div-1',
      divisionName: 'Série A',
      divisionLevel: 1,
      managerId: null,
    },
    {
      id: 'club-c',
      name: 'Celtic',
      abbreviation: 'CEL',
      divisionId: 'div-2',
      divisionName: 'Série B',
      divisionLevel: 2,
      managerId: null,
    },
    {
      id: 'club-occupied',
      name: 'Chelsea',
      abbreviation: 'CHE',
      divisionId: 'div-1',
      divisionName: 'Série A',
      divisionLevel: 1,
      managerId: 'mem-existing',
    },
  ];

  const participants = [
    {
      memberId: 'mem-2',
      memberName: 'Bruno',
      memberUsername: 'bruno',
      checkedIn: true,
    },
    {
      memberId: 'mem-1',
      memberName: 'Ana',
      memberUsername: 'ana',
      checkedIn: true,
    },
    {
      memberId: 'mem-3',
      memberName: 'Carlos',
      memberUsername: 'carlos',
      checkedIn: false,
    },
  ];

  it('FED-MEM-05: é determinístico e invariante à ordem dos arrays de entrada', () => {
    const first = runDeterministicClubDraw({
      clubs,
      participants,
      seed: 'CLUBS-2026-01',
      respectDivisions: true,
    });
    const reversed = runDeterministicClubDraw({
      clubs: [...clubs].reverse(),
      participants: [...participants].reverse(),
      seed: 'CLUBS-2026-01',
      respectDivisions: true,
    });

    expect(first.fingerprint).toBe(reversed.fingerprint);
    expect(first.pairs).toEqual(reversed.pairs);
    expect(first.pairs).toHaveLength(2);
    // Com respectDivisions = true, preenche Pote 1 (Série A) antes da Série B
    expect(first.pairs.every((p) => p.divisionLevel === 1)).toBe(true);
    expect(first.unassignedClubIds).toEqual(['club-c']);
    expect(first.isCompleteForParticipants).toBe(true);
  });

  it('FED-MEM-05: suporta Pote Único quando respectDivisions = false e ignora ocupados/não confirmados', () => {
    const res = runDeterministicClubDraw({
      clubs,
      participants,
      seed: 'SEED-UNICO-99',
      respectDivisions: false,
    });

    expect(res.pairs).toHaveLength(2);
    expect(res.pairs.every((p) => p.potLabel === 'Pote Único')).toBe(true);
    expect(res.pairs.some((p) => p.clubId === 'club-occupied')).toBe(false);
    expect(res.pairs.some((p) => p.memberId === 'mem-3')).toBe(false);
  });

  it('deriveNextClubDrawSeed incrementa sufixo numérico ou gera código estável respeitando teto de 40 chars', () => {
    expect(deriveNextClubDrawSeed('CLUBS-2026-01', 1)).toBe('CLUBS-2026-02');
    expect(deriveNextClubDrawSeed('CUSTOM-SEED', 3)).toMatch(
      /^CLB-[A-Z0-9]{4}-03$/,
    );
    const seedAtLimit = `${'S'.repeat(37)}-99`;
    expect(deriveNextClubDrawSeed(seedAtLimit, 4).length).toBeLessThanOrEqual(
      40,
    );
  });

  it('FED-MEM-05 (A13-03, A13-10): suporta division_pots com potes parciais e verifica fingerprint pós-lock via @repo/contracts', () => {
    const serverNonce = '1234567890abcdef1234567890abcdef';
    const adminTag = 'Rodada Oficial 01';
    const effectiveSeed = deriveClubDrawEffectiveSeed({
      serverNonce,
      adminTag,
    });

    const potParticipants = [
      { ...participants[0], potDivisionId: 'div-2' },
      { ...participants[1], potDivisionId: null },
      participants[2],
    ];

    const potCheck = validateClubDrawPots({
      clubs,
      participants: potParticipants,
      drawMode: 'division_pots',
    });
    expect(potCheck.valid).toBe(true);

    const draw = runDeterministicClubDraw({
      clubs,
      participants: potParticipants,
      seed: effectiveSeed,
      drawMode: 'division_pots',
    });

    const verified = verifyClubDrawFingerprint({
      seed: draw.seed,
      fingerprint: draw.fingerprint,
      drawMode: draw.drawMode,
      pairs: draw.pairs,
      serverNonce,
      adminTag,
    });
    expect(verified.valid).toBe(true);
    expect(verified.seedVerified).toBe(true);
    expect(verified.fingerprintMatches).toBe(true);
  });
});
