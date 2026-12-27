import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const backupScript = path.join(scriptsDir, "backup-postgres-s3.sh");
const restoreScript = path.join(scriptsDir, "restore-postgres.sh");

function createFakeToolchain(workDir) {
  const binDir = path.join(workDir, "bin");
  const s3Dir = path.join(workDir, "s3-store");
  const psqlLog = path.join(workDir, "psql.log");

  execFileSync("mkdir", ["-p", binDir, s3Dir]);

  const fakePgDump = path.join(binDir, "pg_dump");
  writeFileSync(
    fakePgDump,
    `#!/usr/bin/env bash
set -euo pipefail
echo "-- Fake PostgreSQL Dump"
echo "CREATE TABLE public.users (id uuid primary key);"
echo "CREATE TABLE public.financial_ledger_entries (id uuid primary key);"
`,
  );
  chmodSync(fakePgDump, 0o755);

  const fakePsql = path.join(binDir, "psql");
  writeFileSync(
    fakePsql,
    `#!/usr/bin/env bash
set -euo pipefail
echo "ARGS:$*" >> "${psqlLog}"
if [[ "$*" == *"information_schema.tables"* ]]; then
  echo "\${FAKE_TABLE_COUNT:-2}"
  exit 0
fi
if [[ ! -t 0 ]]; then
  cat >> "${psqlLog}.stdin"
fi
`,
  );
  chmodSync(fakePsql, 0o755);

  const fakeAws = path.join(binDir, "aws");
  writeFileSync(
    fakeAws,
    `#!/usr/bin/env bash
set -euo pipefail
# Ignora --endpoint-url e --region
while [[ $# -gt 0 ]]; do
  case "$1" in
    --endpoint-url|--region) shift 2 ;;
    s3) shift; break ;;
    *) shift ;;
  esac
done

subcmd="$1"
shift

case "$subcmd" in
  cp)
    src="$1"
    dst="$2"
    if [[ "$dst" == s3://* ]]; then
      rel="\${dst#s3://}"
      target="${s3Dir}/\${rel}"
      mkdir -p "$(dirname "$target")"
      cp "$src" "$target"
    elif [[ "$src" == s3://* ]]; then
      rel="\${src#s3://}"
      source_file="${s3Dir}/\${rel}"
      [[ -f "$source_file" ]] || exit 1
      cp "$source_file" "$dst"
    fi
    ;;
  ls)
    if [[ "\${FAKE_AWS_LS_FAIL:-0}" == "1" ]]; then
      echo "An error occurred (AccessDenied) when calling the ListObjectsV2 operation: Access Denied" >&2
      exit 254
    fi
    uri="$1"
    rel="\${uri#s3://}"
    target="${s3Dir}/\${rel}"
    if [[ -d "$target" ]]; then
      for file in "$target"/*; do
        [[ -e "$file" ]] || continue
        name="$(basename "$file")"
        size="$(wc -c < "$file" | tr -d '[:space:]')"
        echo "2026-12-27 03:00:00 \${size} \${name}"
      done
    fi
    ;;
  rm)
    uri="$1"
    rel="\${uri#s3://}"
    rm -f "${s3Dir}/\${rel}"
    ;;
  *)
    echo "unsupported fake aws subcmd: $subcmd" >&2
    exit 1
    ;;
esac
`,
  );
  chmodSync(fakeAws, 0o755);

  return { binDir, s3Dir, psqlLog };
}

function makeBaseEnv(binDir, overrides = {}) {
  return {
    PATH: `${binDir}:${process.env.PATH ?? "/usr/bin:/bin"}`,
    ENV_FILE: "/nonexistent/.env.prod",
    POSTGRES_USER: "thelegacy",
    POSTGRES_DB: "thelegacy",
    POSTGRES_PASSWORD: "super-secret-db-password",
    BACKUP_PG_MODE: "direct",
    RESTORE_PG_MODE: "direct",
    BACKUP_S3_ENDPOINT: "https://s3.us-east-005.backblazeb2.com",
    BACKUP_S3_REGION: "us-east-005",
    BACKUP_S3_BUCKET: "thelegacy-pg-backups",
    BACKUP_S3_ACCESS_KEY_ID: "key-id",
    BACKUP_S3_SECRET_ACCESS_KEY: "super-secret-s3-key",
    BACKUP_S3_PREFIX: "postgres",
    BACKUP_RETENTION_DAYS: "14",
    ...overrides,
  };
}

test("backup-postgres-s3.sh gera dump gzip + sha256, envia para S3, aplica retenção de 14 dias e não vaza segredos", () => {
  const workDir = mkdtempSync(path.join(tmpdir(), "thelegacy-backup-test-"));
  try {
    const { binDir, s3Dir } = createFakeToolchain(workDir);
    const bucketPrefixDir = path.join(s3Dir, "thelegacy-pg-backups", "postgres");
    execFileSync("mkdir", ["-p", bucketPrefixDir]);

    // Objeto expirado (> 14 dias antes de 2026-12-27T03:00:00Z = 1798340400)
    writeFileSync(
      path.join(bucketPrefixDir, "thelegacy-pg-20261210T030000Z.sql.gz"),
      "old",
    );
    writeFileSync(
      path.join(
        bucketPrefixDir,
        "thelegacy-pg-20261210T030000Z.sql.gz.sha256",
      ),
      "old-sha",
    );
    // Objeto ainda dentro da retenção de 14 dias
    writeFileSync(
      path.join(bucketPrefixDir, "thelegacy-pg-20261220T030000Z.sql.gz"),
      "recent",
    );

    const run = spawnSync("bash", [backupScript], {
      env: makeBaseEnv(binDir, {
        BACKUP_TIMESTAMP_OVERRIDE: "20261227T030000Z",
        BACKUP_NOW_EPOCH_OVERRIDE: "1798340400",
      }),
      encoding: "utf8",
    });

    assert.equal(run.status, 0, run.stderr);
    const files = readdirSync(bucketPrefixDir).sort();
    assert.deepEqual(files, [
      "thelegacy-pg-20261220T030000Z.sql.gz",
      "thelegacy-pg-20261227T030000Z.sql.gz",
      "thelegacy-pg-20261227T030000Z.sql.gz.sha256",
    ]);

    const combinedOutput = `${run.stdout}\n${run.stderr}`;
    assert.equal(combinedOutput.includes("super-secret-db-password"), false);
    assert.equal(combinedOutput.includes("super-secret-s3-key"), false);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("backup-postgres-s3.sh falha quando BACKUP_RETENTION_DAYS é inválido ou credenciais S3 faltam", () => {
  const workDir = mkdtempSync(path.join(tmpdir(), "thelegacy-backup-err-"));
  try {
    const { binDir } = createFakeToolchain(workDir);

    const invalidRetention = spawnSync("bash", [backupScript], {
      env: makeBaseEnv(binDir, { BACKUP_RETENTION_DAYS: "0" }),
      encoding: "utf8",
    });
    assert.notEqual(invalidRetention.status, 0);
    assert.match(invalidRetention.stderr, /BACKUP_RETENTION_DAYS/);

    const missingBucket = spawnSync("bash", [backupScript], {
      env: makeBaseEnv(binDir, { BACKUP_S3_BUCKET: "" }),
      encoding: "utf8",
    });
    assert.notEqual(missingBucket.status, 0);
    assert.match(missingBucket.stderr, /BACKUP_S3_BUCKET/);

    const lsPermissionError = spawnSync("bash", [backupScript], {
      env: makeBaseEnv(binDir, {
        FAKE_AWS_LS_FAIL: "1",
        BACKUP_TIMESTAMP_OVERRIDE: "20261227T030000Z",
        BACKUP_NOW_EPOCH_OVERRIDE: "1798340400",
      }),
      encoding: "utf8",
    });
    assert.notEqual(lsPermissionError.status, 0);
    assert.match(lsPermissionError.stderr, /AccessDenied/);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("restore-postgres.sh restaura backup do S3, valida SHA-256 + contagem de tabelas e limpa banco temporário", () => {
  const workDir = mkdtempSync(path.join(tmpdir(), "thelegacy-restore-test-"));
  try {
    const { binDir, psqlLog } = createFakeToolchain(workDir);

    const backupRun = spawnSync("bash", [backupScript], {
      env: makeBaseEnv(binDir, {
        BACKUP_TIMESTAMP_OVERRIDE: "20261227T040000Z",
        BACKUP_NOW_EPOCH_OVERRIDE: "1798344000",
      }),
      encoding: "utf8",
    });
    assert.equal(backupRun.status, 0, backupRun.stderr);

    const restoreRun = spawnSync(
      "bash",
      [
        restoreScript,
        "--s3-key",
        "postgres/thelegacy-pg-20261227T040000Z.sql.gz",
        "--target-db",
        "thelegacy_restore_check",
        "--create-db",
        "--drop-after-verify",
        "--min-tables",
        "2",
      ],
      {
        env: makeBaseEnv(binDir, { FAKE_TABLE_COUNT: "2" }),
        encoding: "utf8",
      },
    );

    assert.equal(restoreRun.status, 0, restoreRun.stderr);
    assert.match(restoreRun.stdout, /Checksum SHA-256 verificado/);
    assert.match(restoreRun.stdout, /2 tabela\(s\) em public/);

    const logText = readFileSync(psqlLog, "utf8");
    assert.match(logText, /CREATE DATABASE "thelegacy_restore_check"/);
    assert.match(logText, /DROP DATABASE IF EXISTS "thelegacy_restore_check"/);
    assert.equal(existsSync(`${psqlLog}.stdin`), true);
    const restoredSql = readFileSync(`${psqlLog}.stdin`, "utf8");
    assert.match(restoredSql, /CREATE TABLE public\.financial_ledger_entries/);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("restore-postgres.sh bloqueia restauração no banco primário sem --allow-primary-db, bancos de sistema, nomes SQL inválidos e limpa banco temporário em falha", () => {
  const workDir = mkdtempSync(path.join(tmpdir(), "thelegacy-restore-guard-"));
  try {
    const { binDir, psqlLog } = createFakeToolchain(workDir);
    const localBackupDir = path.join(workDir, "local-backups");

    const localBackup = spawnSync("bash", [backupScript], {
      env: makeBaseEnv(binDir, {
        BACKUP_SKIP_S3: "1",
        BACKUP_KEEP_LOCAL_DIR: localBackupDir,
        BACKUP_TIMESTAMP_OVERRIDE: "20261227T050000Z",
      }),
      encoding: "utf8",
    });
    assert.equal(localBackup.status, 0, localBackup.stderr);
    const archivePath = path.join(
      localBackupDir,
      "thelegacy-pg-20261227T050000Z.sql.gz",
    );

    const blockedPrimary = spawnSync(
      "bash",
      [restoreScript, "--file", archivePath, "--target-db", "thelegacy"],
      { env: makeBaseEnv(binDir), encoding: "utf8" },
    );
    assert.notEqual(blockedPrimary.status, 0);
    assert.match(blockedPrimary.stderr, /--allow-primary-db/);

    for (const systemDb of ["postgres", "template0", "template1", "POSTGRES"]) {
      const blockedSystem = spawnSync(
        "bash",
        [restoreScript, "--file", archivePath, "--target-db", systemDb],
        { env: makeBaseEnv(binDir), encoding: "utf8" },
      );
      assert.notEqual(blockedSystem.status, 0);
      assert.match(blockedSystem.stderr, /banco de sistema/);
    }

    const invalidDbName = spawnSync(
      "bash",
      [restoreScript, "--file", archivePath, "--target-db", "bad;DROP"],
      { env: makeBaseEnv(binDir), encoding: "utf8" },
    );
    assert.notEqual(invalidDbName.status, 0);
    assert.match(invalidDbName.stderr, /Nome de banco inválido/);

    const zeroTables = spawnSync(
      "bash",
      [
        restoreScript,
        "--file",
        archivePath,
        "--target-db",
        "thelegacy_verify_empty",
        "--create-db",
        "--drop-after-verify",
      ],
      {
        env: makeBaseEnv(binDir, { FAKE_TABLE_COUNT: "0" }),
        encoding: "utf8",
      },
    );
    assert.notEqual(zeroTables.status, 0);
    assert.match(zeroTables.stderr, /Contagem de tabelas \(0\) inferior/);
    // Mesmo em erro de verificação, o trap cleanup deve derrubar o banco temporário criado
    const logText = readFileSync(psqlLog, "utf8");
    const dropMatches =
      logText.match(/DROP DATABASE IF EXISTS "thelegacy_verify_empty"/g) ?? [];
    assert.equal(dropMatches.length, 2);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});
