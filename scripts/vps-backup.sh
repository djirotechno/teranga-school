#!/usr/bin/env bash
# ============================================================================
# Téranga S'cool — Sauvegarde quotidienne PostgreSQL (cron 03h00 Dakar)
# Usage : ./scripts/vps-backup.sh
# Cron  : 0 3 * * * /opt/teranga-scool/scripts/vps-backup.sh >> /var/log/teranga-backup.log 2>&1
# ============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/teranga-scool}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/teranga-scool}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/teranga_pg_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
cd "${APP_DIR}"

if [ -f .env.production ]; then
  # shellcheck disable=SC1091
  source .env.production
fi

PG_USER="${POSTGRES_USER:-teranga}"
PG_DB="${POSTGRES_DB:-teranga_scool}"

echo "[$(date -Iseconds)] Démarrage sauvegarde PostgreSQL (${PG_DB})..."
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "${PG_USER}" -d "${PG_DB}" --no-owner --no-acl | gzip -9 > "${BACKUP_FILE}"

chmod 600 "${BACKUP_FILE}"
echo "[$(date -Iseconds)] Sauvegarde créée : ${BACKUP_FILE} ($(du -h "${BACKUP_FILE}" | cut -f1))"

# Synchronisation hors-site optionnelle via rclone (ex. remote "b2:teranga-backups")
if [ -n "${RCLONE_REMOTE:-}" ] && command -v rclone >/dev/null 2>&1; then
  echo "[$(date -Iseconds)] Envoi vers ${RCLONE_REMOTE}..."
  rclone copy "${BACKUP_FILE}" "${RCLONE_REMOTE}/postgres/"
fi

# Nettoyage des sauvegardes locales anciennes
find "${BACKUP_DIR}" -type f -name "teranga_pg_*.sql.gz" -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] Nettoyage terminé (rétention : ${RETENTION_DAYS} jours)."
