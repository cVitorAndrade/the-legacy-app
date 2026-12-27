#!/usr/bin/env bash
set -euo pipefail
umask 077

# ==============================================================================
# THE LEGACY — Backup Diário do PostgreSQL para Storage S3-Compatível (ADR 0007)
# ==============================================================================
# Compatível com Backblaze B2, Cloudflare R2, AWS S3 e MinIO local.
# Uso típico (cron na VM Oracle):
#   /opt/the-legacy/scripts/backup-postgres-s3.sh
#
# Sobrescritas úteis para testes locais / CI:
#   ENV_FILE=/caminho/.env.prod
#   BACKUP_PG_MODE=compose|direct
#   BACKUP_SKIP_S3=0|1
#   BACKUP_KEEP_LOCAL_DIR=/caminho/local
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

ENV_FILE="${ENV_FILE:-${REPO_ROOT}/.env.prod}"
COMPOSE_FILE="${COMPOSE_FILE:-${REPO_ROOT}/docker-compose.prod.yml}"
POSTGRES_SERVICE="${POSTGRES_SERVICE:-postgres}"
BACKUP_PG_MODE="${BACKUP_PG_MODE:-compose}"
BACKUP_SKIP_S3="${BACKUP_SKIP_S3:-0}"
BACKUP_KEEP_LOCAL_DIR="${BACKUP_KEEP_LOCAL_DIR:-}"
AWS_CLI_BIN="${AWS_CLI_BIN:-aws}"

log() {
  printf '[%s] [backup-postgres] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

fail() {
  printf '[%s] [backup-postgres] ERRO: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2
  exit 1
}

load_env_file() {
  local file="$1"
  [[ -f "$file" ]] || return 0

  while IFS= read -r raw_line || [[ -n "$raw_line" ]]; do
    # Remove CR (CRLF) e espaços externos
    local line="${raw_line%$'\r'}"
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" != *=* ]] && continue

    local key="${line%%=*}"
    local val="${line#*=}"
    key="${key%"${key##*[![:space:]]}"}"

    # Aceita apenas identificadores válidos de variável de ambiente
    [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue

    # Não sobrescreve variáveis já definidas no ambiente do chamador
    if [[ -n "${!key+x}" ]]; then
      continue
    fi

    # Remove aspas externas simples ou duplas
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

run_pg_dump() {
  if [[ "$BACKUP_PG_MODE" == "compose" ]]; then
    command -v docker >/dev/null 2>&1 || fail "docker não encontrado (use BACKUP_PG_MODE=direct para pg_dump local)."
    local compose_args=(-f "$COMPOSE_FILE")
    if [[ -f "$ENV_FILE" ]]; then
      compose_args=(--env-file "$ENV_FILE" "${compose_args[@]}")
    fi
    docker compose "${compose_args[@]}" exec -T "$POSTGRES_SERVICE" \
      pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
      --no-owner --no-acl --clean --if-exists
  elif [[ "$BACKUP_PG_MODE" == "direct" ]]; then
    command -v pg_dump >/dev/null 2>&1 || fail "pg_dump não encontrado no PATH."
    local host_args=()
    [[ -n "${POSTGRES_HOST:-}" ]] && host_args+=(-h "$POSTGRES_HOST")
    [[ -n "${POSTGRES_PORT:-}" ]] && host_args+=(-p "$POSTGRES_PORT")
    PGPASSWORD="${POSTGRES_PASSWORD:-}" \
      pg_dump "${host_args[@]}" -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
      --no-owner --no-acl --clean --if-exists
  else
    fail "BACKUP_PG_MODE inválido: '${BACKUP_PG_MODE}' (use 'compose' ou 'direct')."
  fi
}

s3_aws() {
  AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" \
  AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
  AWS_DEFAULT_REGION="$BACKUP_S3_REGION" \
  AWS_EC2_METADATA_DISABLED="true" \
    "$AWS_CLI_BIN" --endpoint-url "$BACKUP_S3_ENDPOINT" --region "$BACKUP_S3_REGION" "$@"
}

load_env_file "$ENV_FILE"

require_var POSTGRES_USER
require_var POSTGRES_DB

BACKUP_S3_PREFIX="${BACKUP_S3_PREFIX:-postgres}"
BACKUP_S3_PREFIX="${BACKUP_S3_PREFIX#/}"
BACKUP_S3_PREFIX="${BACKUP_S3_PREFIX%/}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

if [[ ! "$BACKUP_RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  fail "BACKUP_RETENTION_DAYS deve ser um inteiro positivo (recebido: '${BACKUP_RETENTION_DAYS}')."
fi

if [[ "$BACKUP_SKIP_S3" != "1" ]]; then
  command -v "$AWS_CLI_BIN" >/dev/null 2>&1 || fail "CLI S3 '${AWS_CLI_BIN}' não encontrado no PATH."
  require_var BACKUP_S3_ENDPOINT
  require_var BACKUP_S3_REGION
  require_var BACKUP_S3_BUCKET
  require_var BACKUP_S3_ACCESS_KEY_ID
  require_var BACKUP_S3_SECRET_ACCESS_KEY
elif [[ -z "$BACKUP_KEEP_LOCAL_DIR" ]]; then
  fail "BACKUP_SKIP_S3=1 exige BACKUP_KEEP_LOCAL_DIR definido."
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

TIMESTAMP_UTC="${BACKUP_TIMESTAMP_OVERRIDE:-$(date -u +%Y%m%dT%H%M%SZ)}"
if [[ ! "$TIMESTAMP_UTC" =~ ^[0-9]{8}T[0-9]{6}Z$ ]]; then
  fail "Timestamp inválido: '${TIMESTAMP_UTC}' (esperado YYYYMMDDTHHMMSSZ)."
fi

BASENAME="thelegacy-pg-${TIMESTAMP_UTC}.sql.gz"
ARCHIVE_PATH="${TMP_DIR}/${BASENAME}"
SHA_PATH="${ARCHIVE_PATH}.sha256"

log "Iniciando pg_dump do banco '${POSTGRES_DB}' (modo=${BACKUP_PG_MODE})..."
run_pg_dump | gzip -9 > "$ARCHIVE_PATH"

if [[ ! -s "$ARCHIVE_PATH" ]]; then
  fail "Arquivo de backup gerado está vazio: ${ARCHIVE_PATH}"
fi

gzip -t "$ARCHIVE_PATH" || fail "Validação gzip -t falhou para ${ARCHIVE_PATH}"

ARCHIVE_SHA256="$(compute_sha256 "$ARCHIVE_PATH")"
printf '%s  %s\n' "$ARCHIVE_SHA256" "$BASENAME" > "$SHA_PATH"
ARCHIVE_BYTES="$(wc -c < "$ARCHIVE_PATH" | tr -d '[:space:]')"
log "Dump compactado e validado: ${BASENAME} (${ARCHIVE_BYTES} bytes, sha256=${ARCHIVE_SHA256:0:12}...)"

if [[ -n "$BACKUP_KEEP_LOCAL_DIR" ]]; then
  mkdir -p "$BACKUP_KEEP_LOCAL_DIR"
  cp "$ARCHIVE_PATH" "${BACKUP_KEEP_LOCAL_DIR}/${BASENAME}"
  cp "$SHA_PATH" "${BACKUP_KEEP_LOCAL_DIR}/${BASENAME}.sha256"
  log "Cópia local gravada em ${BACKUP_KEEP_LOCAL_DIR}/${BASENAME}"
fi

if [[ "$BACKUP_SKIP_S3" == "1" ]]; then
  log "Upload S3 ignorado (BACKUP_SKIP_S3=1). Backup local concluído."
  exit 0
fi

S3_BASE_URI="s3://${BACKUP_S3_BUCKET}"
if [[ -n "$BACKUP_S3_PREFIX" ]]; then
  S3_BASE_URI="${S3_BASE_URI}/${BACKUP_S3_PREFIX}"
fi

log "Enviando ${BASENAME} para ${S3_BASE_URI}/..."
s3_aws s3 cp "$ARCHIVE_PATH" "${S3_BASE_URI}/${BASENAME}" --only-show-errors
s3_aws s3 cp "$SHA_PATH" "${S3_BASE_URI}/${BASENAME}.sha256" --only-show-errors
log "Upload concluído com sucesso."

# Retenção rotativa baseada no timestamp UTC no nome do arquivo
format_epoch_utc() {
  local epoch="$1"
  date -u -d "@${epoch}" +%Y%m%dT%H%M%SZ 2>/dev/null \
    || date -u -r "${epoch}" +%Y%m%dT%H%M%SZ 2>/dev/null \
    || fail "Não foi possível converter epoch UTC '${epoch}' com o utilitário date."
}

NOW_EPOCH="${BACKUP_NOW_EPOCH_OVERRIDE:-$(date -u +%s)}"
CUTOFF_EPOCH="$(( NOW_EPOCH - BACKUP_RETENTION_DAYS * 86400 ))"
CUTOFF_KEY="$(format_epoch_utc "$CUTOFF_EPOCH")"

log "Aplicando política de retenção (${BACKUP_RETENTION_DAYS} dias; corte UTC < ${CUTOFF_KEY})..."
REMOVED_COUNT=0

LS_STDOUT_FILE="${TMP_DIR}/s3-ls.out"
LS_STDERR_FILE="${TMP_DIR}/s3-ls.err"
LS_EXIT=0
s3_aws s3 ls "${S3_BASE_URI}/" >"$LS_STDOUT_FILE" 2>"$LS_STDERR_FILE" || LS_EXIT=$?
if (( LS_EXIT != 0 )); then
  # Em AWS CLI v2, `s3 ls` em prefixo vazio pode retornar código 1 com stderr vazio; qualquer erro real escreve em stderr.
  if [[ -s "$LS_STDERR_FILE" ]]; then
    fail "Falha ao listar objetos em ${S3_BASE_URI}/ para aplicar retenção: $(tr '\n' ' ' < "$LS_STDERR_FILE")"
  fi
fi

while IFS= read -r ls_line; do
  [[ -z "$ls_line" ]] && continue
  obj_name="$(awk '{print $NF}' <<< "$ls_line")"
  if [[ "$obj_name" =~ ^thelegacy-pg-([0-9]{8}T[0-9]{6}Z)\.sql\.gz(\.sha256)?$ ]]; then
    obj_ts="${BASH_REMATCH[1]}"
    if [[ "$obj_ts" < "$CUTOFF_KEY" ]]; then
      log "Removendo backup expirado: ${obj_name}"
      s3_aws s3 rm "${S3_BASE_URI}/${obj_name}" --only-show-errors
      REMOVED_COUNT=$((REMOVED_COUNT + 1))
    fi
  fi
done < "$LS_STDOUT_FILE"

log "Backup e retenção finalizados (objetos expirados removidos: ${REMOVED_COUNT})."
