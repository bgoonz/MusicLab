#!/bin/sh
# Run a heavy command in one of a few slots on this computer: full Playwright or live suites, the full vitest
# run, builds and deploys. The 8 Dec crashes came from heavy runs on top of Xcode and other apps; one at a
# time was safe but a bottleneck (17 Dec). So a run starts when a slot is free (3 by default,
# PRACTICE_LAB_HEAVY_SLOTS) AND at least 25% of memory is free (PRACTICE_LAB_HEAVY_MIN_FREE, a percentage).
# A caller waits here (up to 2 hours), then runs.
#   scripts/heavy.sh pnpm exec playwright test --workers=2
#   scripts/heavy.sh node scripts/deploy.mjs app --who "..."
# Slot 1 is the old single lock file, so a worktree still on the one-slot heavy.sh shares it with this one.
# Already inside a heavy run (npm run checks holds a slot while its four checks run): go straight on.
# Without this, a heavy.sh inside a heavy.sh waits on its own parent.
if [ "$PRACTICE_LAB_HEAVY_HELD" = 1 ]; then exec "$@"; fi
export PRACTICE_LAB_HEAVY_HELD=1
SLOTS=${PRACTICE_LAB_HEAVY_SLOTS:-3}
MIN_FREE=${PRACTICE_LAB_HEAVY_MIN_FREE:-25}

# macOS's own "memory free percentage" (counts reclaimable memory). Unknown means go ahead.
mem_ok() {
  free=$(memory_pressure -Q 2>/dev/null | sed -n 's/.*free percentage: *\([0-9]*\)%.*/\1/p')
  [ -z "$free" ] || [ "$free" -ge "$MIN_FREE" ]
}

slot_file() {
  dir=${PRACTICE_LAB_HEAVY_DIR:-/tmp}
  if [ "$1" = 1 ]; then echo "$dir/practice-lab-heavy.lock"; else echo "$dir/practice-lab-heavy-$1.lock"; fi
}

# lockf exits 75 when it cannot take the lock, but the command could also exit 75. A marker file, written
# only once the lock is held, tells the two apart.
MARK=$(mktemp -t practice-lab-heavy) || exit 1
rm -f "$MARK"
trap 'rm -f "$MARK"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Queue time and wall time are separate. The only command metadata kept is this category.
case " $* " in
  *checks.mjs*) job=checks ;;
  *deploy.mjs*) job=deploy ;;
  *playwright*|*e2e-run.mjs*) job=browser ;;
  *) job=other ;;
esac
queued=$(date +%s)
candidate=$(git rev-parse HEAD 2>/dev/null)
metrics="$(dirname "$0")/workflow-metrics.mjs"
waited=0
said=0
while :; do
  i=1
  why="all $SLOTS heavy slots on this Mac are busy"
  if ! mem_ok; then
    why="less than $MIN_FREE% of memory is free (close Xcode or other apps to speed this up)"
    i=$((SLOTS + 1))
  fi
  # Opt-in trial. Leave the last slot for short checks when the Mac is busy.
  # After one minute an older job competes for every slot again.
  limit=$SLOTS
  if [ "${PRACTICE_LAB_HEAVY_PACED:-0}" = 1 ] && [ "$job" != checks ] && [ "$SLOTS" -gt 1 ] && [ "$waited" -lt 60 ]; then
    limit=$((SLOTS - 1))
    if [ "$i" = 1 ]; then why="reserving the last slot for checks for up to a minute"; fi
  fi
  while [ "$i" -le "$limit" ]; do
    lock=$(slot_file "$i")
    start=$(date +%s)
    lockf -k -s -t 0 "$lock" sh -c 'touch "$0"; exec "$@"' "$MARK" "$@"
    code=$?
    if [ -e "$MARK" ]; then
      node "$metrics" record "$job" "$candidate" "$queued" "$start" "$(date +%s)" "$i" "$code" 2>/dev/null || :
      exit "$code"
    fi
    i=$((i + 1))
  done
  if [ "$said" = 0 ]; then
    echo "heavy.sh: $why; waiting..." >&2
    said=1
  fi
  if [ "$waited" -ge 7200 ]; then
    echo "heavy.sh: gave up after 2 hours waiting for a slot." >&2
    exit 75
  fi
  sleep 5
  waited=$((waited + 5))
done
