#!/usr/bin/env bash
set -euo pipefail
umask 077

# ==============================================================================
# THE LEGACY — Restauração & Verificação de Backup PostgreSQL (ADR 0007)
# ==============================================================================
# Restaura um arquivo `.sql.gz` local ou baixado do bucket `BACKUP_S3_*` em um
# banco alvo e valida a contagem mínima de tabelas no schema `public`.
#
# Exemplos:
#   # Teste seguro em banco temporário baixando do Backblaze B2:
#   ./scripts/restore-postgres.sh \
#     --s3-key postgres/thelegacy-pg-20261227T030000Z.sql.gz \
#     --target-db thelegacy_restore_check \
#     --create-db \
#     --drop-after-verify
#
#   # Restauração a partir de arquivo local:
#   ./scripts/restore-postgres.sh \
#     --file /tmp/thelegacy-pg-20261227T030000Z.sql.gz \
#     --target-db thelegacy_restore_check \
#     --create-db
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

ENV_FILE="${ENV_FILE:-${REPO_ROOT}/.env.prod}"
COMPOSE_FILE="${COMPOSE_FILE:-${REPO_ROOT}/docker-compose.prod.yml}"
POSTGRES_SERVICE="${POSTGRES_SERVICE:-postgres}"
RESTORE_PG_MODE="${RESTORE_PG_MODE:-compose}"
AWS_CLI_BIN="${AWS_CLI_BIN:-aws}"

BACKUP_FILE=""
S3_KEY=""
TARGET_DB=""
CREATE_DB=0
DROP_AFTER_VERIFY=0
ALLOW_PRIMARY_DB=0
MIN_TABLES=1

usage() {
  cat <<'EOF'
Uso: restore-postgres.sh (--file <arquivo.sql.gz> | --s3-key <chave-ou-s3-uri>) --target-db <banco> [opções]

Opções:
  --file <path>          Caminho local do arquivo .sql.gz
  --s3-key <key|uri>     Chave no bucket BACKUP_S3_BUCKET (ou URI s3://...)
  --target-db <nome>     Nome do banco PostgreSQL de destino (obrigatório)
  --create-db            Recria o banco de destino antes da restauração (bloqueado no banco primário)
  --drop-after-verify    Remove o banco temporário após validar tabelas (bloqueado no banco primário)
  --allow-primary-db     Confirmação explícita obrigatória para restaurar sobre POSTGRES_DB
  --min-tables <N>       Contagem mínima esperada de tabelas em public (padrão: 1)
  -h, --help             Exibe esta ajuda
EOF
}

log() {
  printf '[%s] [restore-postgres] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

fail() {
  printf '[%s] [restore-postgres] ERRO: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2
  exit 1
}

load_env_file() {
  local file="$1"
  [[ -f "$file" ]] || return 0

  while IFS= read -r raw_line || [[ -n "$raw_line" ]]; do
    local line="${raw_line%$'\r'}"
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" != *=* ]] && continue

    local key="${line%%=*}"
    local val="${line#*=}"
    key="${key%"${key##*[![:space:]]}"}"

    [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue

    if [[ -n "${!key+x}" ]]; then
      continue
    fi

    if [[ "$val" =~ ^\"(.*)\"$ ]]; then
      val="${BASH_REMATCH[1]}"
    elif [[ "$val" =~ ^\'(.*)\'$ ]]; then
      val="${BASH_REMATCH[1]}"
    fi

    export "${key}=${val}"
  done < "$file"
}

require_var() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    fail "Variável obrigatória não definida: ${name}"
  fi
}

compute_sha256() {
  local target_file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$target_file" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$target_file" | awk '{print $1}'
  else
    fail "Nenhum utilitário sha256sum ou shasum disponível."
  fi
}

run_psql() {
  local db_name="$1"
  shift

  if [[ "$RESTORE_PG_MODE" == "compose" ]]; then
    command -v docker >/dev/null 2>&1 || fail "docker não encontrado (use RESTORE_PG_MODE=direct para psql local)."
    local compose_args=(-f "$COMPOSE_FILE")
    if [[ -f "$ENV_FILE" ]]; then
      compose_args=(--env-file "$ENV_FILE" "${compose_args[@]}")
    fi
    docker compose "${compose_args[@]}" exec -T "$POSTGRES_SERVICE" \
      psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$db_name" "$@"
  elif [[ "$RESTORE_PG_MODE" == "direct" ]]; then
    command -v psql >/dev/null 2>&1 || fail "psql não encontrado no PATH."
    local host_args=()
    [[ -n "${POSTGRES_HOST:-}" ]] && host_args+=(-h "$POSTGRES_HOST")
    [[ -n "${POSTGRES_PORT:-}" ]] && host_args+=(-p "$POSTGRES_PORT")
    PGPASSWORD="${POSTGRES_PASSWORD:-}" \
      psql "${host_args[@]}" -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$db_name" "$@"
  else
    fail "RESTORE_PG_MODE inválido: '${RESTORE_PG_MODE}' (use 'compose' ou 'direct')."
  fi
}

s3_aws() {
  AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" \
  AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
  AWS_DEFAULT_REGION="$BACKUP_S3_REGION" \
  AWS_EC2_METADATA_DISABLED="true" \
    "$AWS_CLI_BIN" --endpoint-url "$BACKUP_S3_ENDPOINT" --region "$BACKUP_S3_REGION" "$@"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --file)
      [[ $# -ge 2 ]] || fail "--file exige um caminho."
      BACKUP_FILE="$2"
      shift 2
      ;;
    --s3-key)
      [[ $# -ge 2 ]] || fail "--s3-key exige uma chave ou URI s3://."
      S3_KEY="$2"
      shift 2
      ;;
    --target-db)
      [[ $# -ge 2 ]] || fail "--target-db exige o nome do banco."
      TARGET_DB="$2"
      shift 2
      ;;
    --create-db)
      CREATE_DB=1
      shift
      ;;
    --drop-after-verify)
      DROP_AFTER_VERIFY=1
      shift
      ;;
    --allow-primary-db)
      ALLOW_PRIMARY_DB=1
      shift
      ;;
    --min-tables)
      [[ $# -ge 2 ]] || fail "--min-tables exige um número inteiro."
      MIN_TABLES="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      fail "Argumento desconhecido: $1"
      ;;
  esac
done

load_env_file "$ENV_FILE"

require_var POSTGRES_USER

if [[ -n "$BACKUP_FILE" && -n "$S3_KEY" ]]; then
  fail "Informe apenas --file OU --s3-key, não ambos."
fi
if [[ -z "$BACKUP_FILE" && -z "$S3_KEY" ]]; then
  fail "É obrigatório informar --file <caminho.sql.gz> ou --s3-key <chave>."
fi
if [[ -z "$TARGET_DB" ]]; then
  fail "É obrigatório informar --target-db <nome_do_banco>."
fi
if [[ ! "$TARGET_DB" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]]; then
  fail "Nome de banco inválido em --target-db: '${TARGET_DB}'."
fi
TARGET_DB_LOWER="$(printf '%s' "$TARGET_DB" | tr '[:upper:]' '[:lower:]')"
case "$TARGET_DB_LOWER" in
  postgres|template0|template1)
    fail "Restauração bloqueada em banco de sistema PostgreSQL: '${TARGET_DB}'."
    ;;
esac
if [[ ! "$MIN_TABLES" =~ ^[1-9][0-9]*$ ]]; then
  fail "--min-tables deve ser um inteiro positivo (recebido: '${MIN_TABLES}')."
fi

if [[ -n "${POSTGRES_DB:-}" && "$TARGET_DB" == "$POSTGRES_DB" ]]; then
  if [[ "$ALLOW_PRIMARY_DB" != "1" ]]; then
    fail "Restaurar diretamente sobre o banco principal '${POSTGRES_DB}' exige --allow-primary-db."
  fi
  if [[ "$CREATE_DB" == "1" || "$DROP_AFTER_VERIFY" == "1" ]]; then
    fail "--create-db e --drop-after-verify não são permitidos no banco principal '${POSTGRES_DB}'."
  fi
fi

TMP_DIR="$(mktemp -d)"
CREATED_TEMP_DB=0
cleanup() {
  if [[ "$CREATED_TEMP_DB" == "1" && "$DROP_AFTER_VERIFY" == "1" ]]; then
    log "Limpando banco temporário '${TARGET_DB}'..."
    run_psql postgres -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";" >/dev/null 2>&1 || true
    CREATED_TEMP_DB=0
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

RESOLVED_ARCHIVE=""
SIDECAR_SHA=""

if [[ -n "$S3_KEY" ]]; then
  command -v "$AWS_CLI_BIN" >/dev/null 2>&1 || fail "CLI S3 '${AWS_CLI_BIN}' não encontrado no PATH."
  require_var BACKUP_S3_ENDPOINT
  require_var BACKUP_S3_REGION
  require_var BACKUP_S3_ACCESS_KEY_ID
  require_var BACKUP_S3_SECRET_ACCESS_KEY

  S3_URI="$S3_KEY"
  if [[ "$S3_URI" != s3://* ]]; then
    require_var BACKUP_S3_BUCKET
    S3_URI="s3://${BACKUP_S3_BUCKET}/${S3_KEY#/}"
  fi

  RESOLVED_ARCHIVE="${TMP_DIR}/downloaded.sql.gz"
  log "Baixando backup de ${S3_URI}..."
  s3_aws s3 cp "$S3_URI" "$RESOLVED_ARCHIVE" --only-show-errors

  if s3_aws s3 cp "${S3_URI}.sha256" "${RESOLVED_ARCHIVE}.sha256" --only-show-errors 2>/dev/null; then
    SIDECAR_SHA="${RESOLVED_ARCHIVE}.sha256"
  fi
else
  [[ -f "$BACKUP_FILE" ]] || fail "Arquivo de backup não encontrado: ${BACKUP_FILE}"
  RESOLVED_ARCHIVE="$BACKUP_FILE"
  if [[ -f "${BACKUP_FILE}.sha256" ]]; then
    SIDECAR_SHA="${BACKUP_FILE}.sha256"
  fi
fi

[[ -s "$RESOLVED_ARCHIVE" ]] || fail "Arquivo de backup está vazio: ${RESOLVED_ARCHIVE}"
gzip -t "$RESOLVED_ARCHIVE" || fail "Arquivo corrompido (gzip -t falhou): ${RESOLVED_ARCHIVE}"

if [[ -n "$SIDECAR_SHA" ]]; then
  EXPECTED_SHA="$(awk '{print $1}' "$SIDECAR_SHA")"
  ACTUAL_SHA="$(compute_sha256 "$RESOLVED_ARCHIVE")"
  if [[ "$EXPECTED_SHA" != "$ACTUAL_SHA" ]]; then
    fail "Checksum SHA-256 divergente (esperado=${EXPECTED_SHA}, atual=${ACTUAL_SHA})."
  fi
  log "Checksum SHA-256 verificado com sucesso (${ACTUAL_SHA:0:12}...)."
fi

if [[ "$CREATE_DB" == "1" ]]; then
  log "Recriando banco alvo '${TARGET_DB}'..."
  run_psql postgres -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
  run_psql postgres -c "CREATE DATABASE \"${TARGET_DB}\";"
  CREATED_TEMP_DB=1
fi

log "Restaurando backup no banco '${TARGET_DB}' (modo=${RESTORE_PG_MODE})..."
gunzip -c "$RESOLVED_ARCHIVE" | run_psql "$TARGET_DB" >/dev/null

TABLE_COUNT="$(
  run_psql "$TARGET_DB" -t -A -c \
    "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';" \
    | tr -d '[:space:]'
)"

if [[ ! "$TABLE_COUNT" =~ ^[0-9]+$ ]]; then
  fail "Não foi possível obter a contagem de tabelas após restauração (saída: '${TABLE_COUNT}')."
fi

log "Restauração verificada no banco '${TARGET_DB}': ${TABLE_COUNT} tabela(s) em public."

if (( TABLE_COUNT < MIN_TABLES )); then
  fail "Contagem de tabelas (${TABLE_COUNT}) inferior ao mínimo esperado (${MIN_TABLES})."
fi

if [[ "$DROP_AFTER_VERIFY" == "1" ]]; then
  log "Removendo banco temporário '${TARGET_DB}'..."
  run_psql postgres -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
  CREATED_TEMP_DB=0
fi

log "Procedimento de restauração concluído com sucesso."
