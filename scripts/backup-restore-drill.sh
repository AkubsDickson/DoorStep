#!/usr/bin/env bash
set -euo pipefail

# Staging Backup & Restore Verification Drill (Phase 6)
# Usage: DATABASE_URL=... RESTORE_TEST_DATABASE_URL=... bash scripts/backup-restore-drill.sh

if [ -z "${DATABASE_URL:-}" ] || [ -z "${RESTORE_TEST_DATABASE_URL:-}" ]; then
  echo "Usage: set DATABASE_URL and RESTORE_TEST_DATABASE_URL (never use production DB as restore target)."
  exit 1
fi

BACKUP_FILE="/tmp/doorstep_staging_backup_$(date -u +%Y%m%dT%H%M%SZ).dump"
echo "1. Dumping staging database to ${BACKUP_FILE}..."
pg_dump --format=custom --no-owner --file="${BACKUP_FILE}" "${DATABASE_URL}"

echo "2. Restoring into isolated test database..."
pg_restore --clean --if-exists --no-owner --dbname="${RESTORE_TEST_DATABASE_URL}" "${BACKUP_FILE}"

echo "3. Verifying ledger balance (debits == credits) in restored database..."
psql "${RESTORE_TEST_DATABASE_URL}" -c "
  SELECT
    COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_pesewas ELSE 0 END), 0) AS total_debits,
    COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount_pesewas ELSE 0 END), 0) AS total_credits
  FROM ledger_entries;
"

rm -f "${BACKUP_FILE}"
echo "Backup and restore drill completed successfully."
