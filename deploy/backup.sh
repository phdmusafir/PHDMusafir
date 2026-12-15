#!/usr/bin/env bash
# ==============================================================================
#  Nightly PHDMusafir backup: the database and the uploaded images.
# ==============================================================================
#
#  Run from cron on the VPS (see deploy/DEPLOY.md):
#    30 2 * * *  /opt/phdmusafir/deploy/backup.sh >> /opt/phdmusafir/backups/backup.log 2>&1
#
#  1. Dumps MongoDB to backups/mongo-<date>.archive.gz and keeps 7 days of them.
#  2. If RCLONE_REMOTE is set (e.g. "gdrive:phdmusafir-backups"), copies the
#     dumps and the images off the server:
#       <remote>/mongo/     database dumps, older than 30 days deleted
#       <remote>/uploads/   images, copied incrementally and never deleted,
#                           so a mistakenly deleted image can still be restored
#
#  A backup kept only on the VPS does not survive losing the VPS: set RCLONE_REMOTE.
# ==============================================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="$APP_DIR/backups"
RCLONE_REMOTE="${RCLONE_REMOTE:-}"
KEEP_LOCAL_DAYS=7
KEEP_REMOTE_DAYS=30

cd "$APP_DIR"
mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
dump="$BACKUP_DIR/mongo-$stamp.archive.gz"

echo "[$(date -u +%FT%TZ)] backup started"

# The credentials are already in the container's environment; nothing secret
# appears on this script's command line.
docker compose exec -T musafir-mongo sh -c \
  'mongodump --quiet --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip' \
  > "$dump.partial"
mv "$dump.partial" "$dump"
echo "database dump: $dump ($(du -h "$dump" | cut -f1))"

find "$BACKUP_DIR" -name 'mongo-*.archive.gz' -mtime +"$KEEP_LOCAL_DAYS" -delete

if [ -n "$RCLONE_REMOTE" ]; then
  rclone copy "$dump" "$RCLONE_REMOTE/mongo/"
  rclone delete --min-age "${KEEP_REMOTE_DAYS}d" "$RCLONE_REMOTE/mongo/"
  rclone copy "$APP_DIR/data/uploads" "$RCLONE_REMOTE/uploads/"
  echo "copied off-site to $RCLONE_REMOTE"
else
  echo "WARNING: RCLONE_REMOTE is not set; the backup exists only on this server"
fi

echo "[$(date -u +%FT%TZ)] backup finished"
