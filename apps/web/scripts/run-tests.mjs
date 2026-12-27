import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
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
  const nodeTestFlags = [];

  for (const arg of cliArgs) {
    if (arg === "--") {
      continue;
    }
    if (arg.startsWith("-")) {
      nodeTestFlags.push(arg);
      continue;
    }
    pathArgs.push(arg);
  }

  if (pathArgs.length === 0) {
    return {
      files: collectTestFiles(rootDir).sort(),
      flags: nodeTestFlags,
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
    flags: nodeTestFlags,
  };
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(scriptDir, "..");
const loaderUrl = pathToFileURL(path.join(scriptDir, "test-loader.mjs")).href;

const { files, flags } = resolveTargetFiles(appRoot, process.argv.slice(2));

if (files.length === 0) {
  process.stderr.write("Nenhum arquivo *.test.ts(x) encontrado em apps/web.\n");
  process.exit(1);
}

const hasConcurrencyFlag = flags.some((flag) =>
  flag.startsWith("--test-concurrency"),
);
const defaultFlags = hasConcurrencyFlag ? [] : ["--test-concurrency=4"];

const result = spawnSync(
  process.execPath,
  [
    "--experimental-test-module-mocks",
    "--import",
    loaderUrl,
    "--test",
    ...defaultFlags,
    ...flags,
    ...files,
  ],
  {
    cwd: appRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "test",
    },
  },
);

if (result.error) {
  process.stderr.write(`${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
