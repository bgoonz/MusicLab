#!/bin/sh
# Run a heavy command one at a time on this computer: full Playwright or live suites, the full vitest
# run, builds and deploys. Several sessions running these at once ran the Mac out of memory (8 Dec).
# A second caller waits here until the first finishes (up to 2 hours), then runs.
#   scripts/heavy.sh pnpm exec playwright test --workers=2
#   scripts/heavy.sh node scripts/deploy.mjs app --who "..."
LOCK=/tmp/practice-lab-heavy.lock
if ! lockf -s -t 0 "$LOCK" true 2>/dev/null; then
  echo "heavy.sh: another heavy run is going on this Mac; waiting for it to finish..." >&2
fi
exec lockf -k -t 7200 "$LOCK" "$@"
