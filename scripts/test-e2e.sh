#!/usr/bin/env bash
# Builds the app with the test harness pages enabled, starts it, runs every
# browser suite in tests/e2e and fails if any check fails.
#   CHROME_PATH=/path/to/chrome  (optional; otherwise Playwright's Chromium)
#   SKIP_BUILD=1                 (reuse an existing harness build)
set -uo pipefail
cd "$(dirname "$0")/.."
PORT="${PORT:-3100}"
export BASE_URL="http://localhost:$PORT"
mkdir -p test-results

if [[ "${SKIP_BUILD:-0}" != "1" ]]; then
  echo "▶ building with E2E_HARNESS=1"
  E2E_HARNESS=1 npm run build >test-results/e2e-build.log 2>&1 || { tail -30 test-results/e2e-build.log; exit 1; }
fi

# A leftover server on this port would serve an old build
if command -v fuser >/dev/null; then fuser -k "$PORT/tcp" >/dev/null 2>&1 || true; fi
E2E_HARNESS=1 npx next start -p "$PORT" >test-results/e2e-server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; pkill -P $SERVER 2>/dev/null' EXIT
for _ in $(seq 1 60); do curl -sf "$BASE_URL/ar" >/dev/null && break; sleep 1; done

# Fixture for the import suite: a Word export of a sample resume
if [[ ! -f test-results/user-export.docx ]]; then
  npx vitest run src/lib/import --reporter=dot >/dev/null 2>&1 || true
fi

status=0
for suite in tests/e2e/*.smoke.mjs; do
  name=$(basename "$suite" .smoke.mjs)
  out=$(timeout 600 node "$suite" 2>&1)
  code=$?
  pass=$(grep -c '^PASS' <<<"$out")
  fail=$(grep -c '^FAIL' <<<"$out")
  if [[ $code -ne 0 || $fail -gt 0 ]]; then
    status=1
    echo "✗ $name: $pass passed, $fail failed"
    grep -E '^FAIL|Error' <<<"$out" | head -20
  else
    echo "✓ $name: $pass passed"
  fi
done
exit $status
