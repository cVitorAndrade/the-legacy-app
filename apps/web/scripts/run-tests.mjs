import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { run } from "node:test";
import { spec } from "node:test/reporters";
import { fileURLToPath, pathToFileURL } from "node:url";

const IGNORED_DIRS = new Set([
  ".next",
  ".turbo",
  "coverage",
  "dist",
  "node_modules",
  "out",
]);

const TEST_FILE_PATTERN = /\.test\.tsx?$/;

function collectTestFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        collectTestFiles(path.join(dir, entry.name), acc);
      }
      continue;
    }

    if (entry.isFile() && TEST_FILE_PATTERN.test(entry.name)) {
      acc.push(path.join(dir, entry.name));
    }
  }

  return acc;
}

function resolveTargetFiles(rootDir, cliArgs) {
  const pathArgs = [];
  let concurrency = 4;
  const testNamePatterns = [];

  for (let i = 0; i < cliArgs.length; i += 1) {
    const arg = cliArgs[i];
    if (arg === "--") {
      continue;
    }
    if (arg.startsWith("--test-concurrency=")) {
      const parsed = Number.parseInt(arg.slice("--test-concurrency=".length), 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        concurrency = parsed;
      }
      continue;
    }
    if (arg.startsWith("--test-name-pattern=")) {
      testNamePatterns.push(new RegExp(arg.slice("--test-name-pattern=".length)));
      continue;
    }
    if (arg === "--test-name-pattern" && cliArgs[i + 1]) {
      testNamePatterns.push(new RegExp(cliArgs[i + 1]));
      i += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      continue;
    }
    pathArgs.push(arg);
  }

  if (pathArgs.length === 0) {
    return {
      files: collectTestFiles(rootDir).sort(),
      concurrency,
      testNamePatterns,
    };
  }

  const files = [];
  for (const rawTarget of pathArgs) {
    const resolved = path.resolve(rootDir, rawTarget);
    if (!fs.existsSync(resolved)) {
      process.stderr.write(`Arquivo ou diretório de teste não encontrado: ${rawTarget}\n`);
      process.exit(1);
    }

    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      collectTestFiles(resolved, files);
    } else {
      files.push(resolved);
    }
  }

  return {
    files: [...new Set(files)].sort(),
    concurrency,
    testNamePatterns,
  };
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(scriptDir, "..");
const loaderUrl = pathToFileURL(path.join(scriptDir, "test-loader.mjs")).href;

const { files, concurrency, testNamePatterns } = resolveTargetFiles(
  appRoot,
  process.argv.slice(2),
);

if (files.length === 0) {
  process.stderr.write("Nenhum arquivo *.test.ts(x) encontrado em apps/web.\n");
  process.exit(1);
}

process.chdir(appRoot);
Object.assign(process.env, { NODE_ENV: "test" });

// Usa a API programática `run({ files })` para que caminhos literais de rotas dinâmicas
// do Next.js (ex.: `[federationId]`, `[code]`) não sejam interpretados como globs pelo CLI `node --test`.
const stream = run({
  files,
  concurrency,
  ...(testNamePatterns.length > 0 ? { testNamePatterns } : {}),
  execArgv: ["--experimental-test-module-mocks", "--import", loaderUrl],
});

let hasFailure = false;
stream.on("test:fail", () => {
  hasFailure = true;
});
stream.on("error", (error) => {
  hasFailure = true;
  process.stderr.write(`${error.message}\n`);
});

const reporter = stream.compose(spec);
reporter.pipe(process.stdout);

reporter.on("end", () => {
  process.exitCode = hasFailure ? 1 : 0;
});
