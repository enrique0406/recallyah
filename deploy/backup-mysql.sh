#!/usr/bin/env bash
#
# Backup diario de la base de Recallyah.
#
#   Instalación (en el VPS, ver DEPLOY.md):
#     sudo install -m 700 deploy/backup-mysql.sh /usr/local/bin/recallyah-backup
#     sudo mkdir -p /var/backups/recallyah && sudo chmod 700 /var/backups/recallyah
#     sudo crontab -e   →   17 3 * * *  /usr/local/bin/recallyah-backup >> /var/log/recallyah-backup.log 2>&1
#
#   Restaurar:
#     gunzip -c /var/backups/recallyah/recallyah-2026-07-13.sql.gz | mysql -u… -p… recallyah
#
# PRINCIPIO: un backup que falla en silencio es peor que no tener backup, porque
# te da confianza sin darte datos. Este script se cae al primer error (set -e), y
# VERIFICA el dump antes de darlo por bueno.
set -euo pipefail

# --- Configuración (se puede sobrescribir por entorno) ------------------------
DB_NAME="${DB_NAME:-recallyah}"
DB_USER="${DB_USER:-recallyah}"
DB_PASS="${DB_PASS:?Falta DB_PASS (ponelo en el entorno del cron, no acá)}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DEST="${DEST:-/var/backups/recallyah}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

# Tamaño mínimo creíble (bytes). Un dump de una base con usuarios NO pesa 1 KB: si
# baja de esto, algo salió mal (base vacía, permisos, credenciales) y preferimos
# fallar antes que pisar la rotación con basura.
MIN_BYTES="${MIN_BYTES:-10240}"

stamp="$(date +%F)"                       # YYYY-MM-DD
out="${DEST}/${DB_NAME}-${stamp}.sql.gz"
tmp="${out}.partial"

log() { echo "[$(date -Is)] $*"; }

# Si algo falla, el temporal no queda tirado haciéndose pasar por un backup.
cleanup() { [ -f "$tmp" ] && rm -f "$tmp"; }
trap cleanup EXIT

mkdir -p "$DEST"

log "Volcando ${DB_NAME} desde ${DB_HOST}:${DB_PORT}…"

# --single-transaction: dump consistente SIN bloquear escrituras (InnoDB). Sin
#   esto, el backup nocturno traba la app para quien la esté usando.
# --routines / --triggers / --events: si no, se pierden en la restauración.
# --no-tablespaces: evita necesitar el privilegio PROCESS (que el usuario de la
#   app no tiene ni debería tener).
# La contraseña va por MYSQL_PWD y no por --password, para que no quede a la vista
# de cualquiera que corra `ps` en el servidor.
MYSQL_PWD="$DB_PASS" mysqldump \
  --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" \
  --single-transaction \
  --routines --triggers --events \
  --no-tablespaces \
  --default-character-set=utf8mb4 \
  "$DB_NAME" | gzip -9 > "$tmp"

# --- Verificación: recién acá es un backup, y no un archivo -------------------
size="$(wc -c < "$tmp")"
if [ "$size" -lt "$MIN_BYTES" ]; then
  log "ERROR: el dump pesa ${size} bytes (< ${MIN_BYTES}). Se descarta."
  exit 1
fi

# ¿El gzip está entero? Un dump truncado (disco lleno, red cortada) se ve como un
# archivo perfectamente normal hasta el día que lo necesitás.
if ! gzip -t "$tmp"; then
  log "ERROR: el gzip está corrupto. Se descarta."
  exit 1
fi

# ¿Y llegó hasta el final? mysqldump firma el cierre; si no está, el volcado se
# cortó a la mitad y el gzip igual va a estar íntegro.
if ! gunzip -c "$tmp" | tail -5 | grep -q "Dump completed"; then
  log "ERROR: el dump no termina en 'Dump completed' (volcado incompleto). Se descarta."
  exit 1
fi

mv "$tmp" "$out"
trap - EXIT
log "OK: ${out} ($(du -h "$out" | cut -f1))"

# --- Rotación ----------------------------------------------------------------
# Borra los de más de RETENTION_DAYS días. Va DESPUÉS de verificar el nuevo: si el
# backup de hoy fallara, no queremos haber borrado ya el de hace dos semanas.
deleted="$(find "$DEST" -name "${DB_NAME}-*.sql.gz" -mtime "+${RETENTION_DAYS}" -print -delete | wc -l)"
log "Rotación: ${deleted} backup(s) de más de ${RETENTION_DAYS} días eliminados."

# --- Copia fuera del servidor ------------------------------------------------
# CRÍTICO y todavía sin hacer: un backup que vive en el MISMO disco que la base no
# te salva del caso que más importa (se muere el VPS, o alguien entra y borra
# todo). Definí OFFSITE_DEST para copiarlo afuera (rclone a S3/Backblaze/Drive,
# o scp a otra máquina).
if [ -n "${OFFSITE_DEST:-}" ]; then
  log "Copiando a ${OFFSITE_DEST}…"
  rclone copy "$out" "$OFFSITE_DEST" && log "Copia externa OK."
else
  log "AVISO: OFFSITE_DEST sin definir — el backup vive SOLO en este servidor."
fi
