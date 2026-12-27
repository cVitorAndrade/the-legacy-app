export interface ImportOptTemplateCliArgs {
  filePath: string;
  name?: string;
  setAsDefault: boolean;
}

const USAGE_MESSAGE =
  'Uso: pnpm --filter api opt:import-template -- --file <caminho-do-opt> [--name "PES 6 Vanilla"] [--default]';

function assertFlagValue(flag: string, value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || trimmed.startsWith('--')) {
    throw new Error(
      `Valor ausente ou inválido para a flag "${flag}". ${USAGE_MESSAGE}`,
    );
  }
  return trimmed;
}

// Regra: A03-13 — parse estrito de flags na CLI rejeitando flags desconhecidas e valores iniciados com "--"
export function parseImportOptCliArgs(
  argv: readonly string[],
): ImportOptTemplateCliArgs {
  let filePath = '';
  let name: string | undefined;
  let setAsDefault = false;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--') {
      continue;
    }

    if (token === '--file') {
      filePath = assertFlagValue('--file', argv[i + 1]);
      i++;
    } else if (token.startsWith('--file=')) {
      filePath = assertFlagValue('--file', token.slice('--file='.length));
    } else if (token === '--name') {
      name = assertFlagValue('--name', argv[i + 1]);
      i++;
    } else if (token.startsWith('--name=')) {
      name = assertFlagValue('--name', token.slice('--name='.length));
    } else if (token === '--default') {
      setAsDefault = true;
    } else {
      throw new Error(
        `Flag ou argumento não reconhecido: "${token}". ${USAGE_MESSAGE}`,
      );
    }
  }

  const trimmedFile = filePath.trim();
  if (!trimmedFile) {
    throw new Error(USAGE_MESSAGE);
  }

  return {
    filePath: trimmedFile,
    name: name?.trim() || undefined,
    setAsDefault,
  };
}
