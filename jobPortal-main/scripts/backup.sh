#!/usr/bin/env bash
# Manual database backup. Usage: DB_URL='postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres' ./scripts/backup.sh
set -euo pipefail
: "${DB_URL:?Set DB_URL (Supabase > Project Settings > Database > Connection string)}"
out="backup-$(date +%Y%m%d-%H%M).sql"
pg_dump "$DB_URL" --no-owner --schema=public > "$out" && echo "Saved $out"
