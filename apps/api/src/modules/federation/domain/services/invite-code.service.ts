import { Random } from 'src/shared/domain/protocols/random.protocol';

// Alfabeto sem caracteres ambíguos (0/O/1/I)
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeInviteCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return '';
  }

  let candidate = trimmed;
  const joinMatch = /\/join\/([^/?#]+)/i.exec(trimmed);
  if (joinMatch?.[1]) {
    candidate = joinMatch[1];
  } else if (trimmed.includes('/')) {
    const cleanedPath = trimmed.split(/[?#]/)[0] ?? trimmed;
    const segments = cleanedPath.split('/').filter(Boolean);
    candidate = segments[segments.length - 1] ?? trimmed;
  }

  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    // Mantém candidato bruto se escape inválido
  }

  return candidate
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function generateInviteCode(random: Random): string {
  let segmentA = '';
  let segmentB = '';
  for (let i = 0; i < 4; i += 1) {
    segmentA += INVITE_ALPHABET[random.nextInt(0, INVITE_ALPHABET.length - 1)];
    segmentB += INVITE_ALPHABET[random.nextInt(0, INVITE_ALPHABET.length - 1)];
  }
  return `LGCY-${segmentA}-${segmentB}`;
}
