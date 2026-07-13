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

# --- Copia FUERA del servidor (Backblaze B2) ----------------------------------
#
# Esto es lo que convierte el backup en un backup de verdad. Una copia que vive en
# el mismo disco que la base no te salva del caso que más importa: que se muera el
# VPS, que el disco falle, o que alguien entre y borre todo. En esos escenarios —
# los únicos en los que de verdad necesitás un backup — la copia local se va con
# la base.
#
# B2 se habla por su API compatible con S3. rclone se configura por VARIABLES DE
# ENTORNO (RCLONE_CONFIG_<REMOTO>_*), sin archivo de config: así las credenciales
# viven en un solo lugar (el .env del backend) y no hay un segundo archivo con
# secretos que alguien tenga que acordarse de proteger.
if [ -z "${B2_BUCKET:-}" ] || [ -z "${B2_KEY_ID:-}" ] || [ -z "${B2_APP_KEY:-}" ]; then
  log "ERROR: faltan las credenciales de B2 (B2_BUCKET / B2_KEY_ID / B2_APP_KEY)."
  log "       El backup local quedó bien, pero NO hay copia fuera del servidor."
  exit 1   # falla ruidosamente: un backup sin copia externa no está terminado
fi

export RCLONE_CONFIG_B2_TYPE="s3"
export RCLONE_CONFIG_B2_PROVIDER="Other"          # B2 vía API S3, no el backend b2 nativo
export RCLONE_CONFIG_B2_ENDPOINT="${B2_ENDPOINT:-https://s3.us-east-005.backblazeb2.com}"
export RCLONE_CONFIG_B2_ACCESS_KEY_ID="$B2_KEY_ID"
export RCLONE_CONFIG_B2_SECRET_ACCESS_KEY="$B2_APP_KEY"
# B2 no soporta ACLs de S3; sin esto rclone manda una y la subida falla.
export RCLONE_S3_NO_CHECK_BUCKET="true"
export RCLONE_CONFIG_B2_ACL=""

remote="B2:${B2_BUCKET}/mysql"

log "Subiendo a Backblaze (${B2_BUCKET})…"
rclone copy "$out" "$remote" --s3-no-check-bucket

# VERIFICAR QUE LLEGÓ. `rclone copy` puede salir con 0 y no haber subido nada
# (permisos de solo-listado, por ejemplo). Comprobamos que el objeto EXISTE y que
# su tamaño coincide con el del archivo local — si no, no hay copia externa y hay
# que enterarse HOY, no el día del desastre.
remote_size="$(rclone size "${remote}/$(basename "$out")" --json 2>/dev/null | grep -o '"bytes":[0-9]*' | cut -d: -f2 || echo 0)"
if [ "$remote_size" != "$size" ]; then
  log "ERROR: la copia externa no coincide (local=${size}B, remoto=${remote_size:-0}B)."
  exit 1
fi
log "Copia externa OK y verificada (${size} bytes en B2)."

# Rotación TAMBIÉN en el bucket: si no, los backups se acumulan allá para siempre
# y la factura crece sola. Misma retención que en local.
rclone delete "$remote" --min-age "${RETENTION_DAYS}d" 2>/dev/null || true
log "Rotación en B2: eliminados los de más de ${RETENTION_DAYS} días."
