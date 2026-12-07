export interface ImportOptTemplateCliArgs {
  filePath: string;
  name?: string;
  setAsDefault: boolean;
}

export function parseImportOptCliArgs(
  argv: readonly string[],
): ImportOptTemplateCliArgs {
  let filePath = '';
  let name: string | undefined;
  let setAsDefault = false;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--file' && argv[i + 1]) {
      filePath = argv[i + 1];
      i++;
    } else if (token.startsWith('--file=')) {
      filePath = token.slice('--file='.length);
    } else if (token === '--name' && argv[i + 1]) {
      name = argv[i + 1];
      i++;
    } else if (token.startsWith('--name=')) {
      name = token.slice('--name='.length);
    } else if (token === '--default') {
      setAsDefault = true;
    }
  }

  const trimmedFile = filePath.trim();
  if (!trimmedFile) {
    throw new Error(
      'Uso: pnpm --filter api opt:import-template -- --file <caminho-do-opt> [--name "PES 6 Vanilla"] [--default]',
    );
  }

  return {
    filePath: trimmedFile,
    name: name?.trim() || undefined,
    setAsDefault,
  };
}
