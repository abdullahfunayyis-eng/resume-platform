#!/usr/bin/env bash
# Spins up a throwaway local PostgreSQL, applies a minimal Supabase auth stub,
# all migrations, the seed file, then runs the RLS test suite.
set -euo pipefail
cd "$(dirname "$0")/.."

PG_BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
[ -x "$PG_BIN/initdb" ] || { echo "PostgreSQL server binaries not found"; exit 1; }

DATA="$(mktemp -d)"; PORT=55432; SOCK="$DATA"
RUN_AS=""; if [ "$(id -u)" = "0" ]; then chown -R postgres "$DATA"; RUN_AS="sudo -u postgres"; command -v sudo >/dev/null || RUN_AS="runuser -u postgres --"; fi
cleanup() { $RUN_AS "$PG_BIN/pg_ctl" -D "$DATA" stop -m fast >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

$RUN_AS "$PG_BIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
$RUN_AS "$PG_BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $SOCK -c listen_addresses=''" -l "$DATA/log" start >/dev/null

PSQL=(psql -h "$SOCK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f supabase/tests/_supabase_stub.sql
for f in supabase/migrations/*.sql; do echo "→ applying $(basename "$f")"; "${PSQL[@]}" -f "$f"; done
echo "→ applying seed.sql"; "${PSQL[@]}" -f supabase/seed.sql
"${PSQL[@]}" -c "select tests_ok from (select count(*) = 1 as tests_ok from public.resumes) x" >/dev/null
# reset demo data so tests start clean
"${PSQL[@]}" -c "delete from auth.users"
"${PSQL[@]}" -o /dev/null -f supabase/tests/rls_test.sql 2>&1 | sed -E 's/^psql:[^ ]+ (NOTICE|ERROR): +//'
