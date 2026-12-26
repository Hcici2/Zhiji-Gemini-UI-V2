#!/usr/bin/env bash
# 知己 ZHIJI Linux 云服务器每日定时备份脚本（支持 crontab 定时执行）
# 示例 crontab（每天凌晨 03:00 执行）：
#   0 3 * * * /opt/zhiji/scripts/backup-zhiji-db.sh >> /var/log/zhiji-backup.log 2>&1

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/zhiji/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

# 1. 若 Docker PostgreSQL 容器正在运行，导出 SQL 逻辑备份
if docker ps --format '{{.Names}}' | grep -q '^zhiji-postgres$'; then
  PG_FILE="$BACKUP_DIR/zhiji-pg-$STAMP.sql.gz"
  docker exec zhiji-postgres pg_dump -U "${POSTGRES_USER:-zhiji}" "${POSTGRES_DB:-zhiji}" | gzip > "$PG_FILE"
  echo "[OK] PostgreSQL backup: $PG_FILE ($(sha256sum "$PG_FILE" | awk '{print $1}'))"
fi

# 2. 若后端 SQLite/附件卷存在，打包归档
if docker volume inspect docker_zhiji_server_data >/dev/null 2>&1; then
  DATA_FILE="$BACKUP_DIR/zhiji-data-$STAMP.tar.gz"
  docker run --rm -v docker_zhiji_server_data:/data:ro -v "$BACKUP_DIR":/out alpine \
    tar czf "/out/zhiji-data-$STAMP.tar.gz" -C /data .
  echo "[OK] Server data/blobs backup: $DATA_FILE ($(sha256sum "$DATA_FILE" | awk '{print $1}'))"
fi

# 3. 清理过期备份
find "$BACKUP_DIR" -type f -name 'zhiji-*' -mtime +"$KEEP_DAYS" -delete
echo "[DONE] Backup completed at $(date -Iseconds)"
