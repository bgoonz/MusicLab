#!/bin/sh
# Run a heavy command in one of a few slots on this computer: full Playwright or live suites, the full vitest
# run, builds and deploys. The 8 Dec crashes came from heavy runs on top of Xcode and other apps; one at a
# time was safe but a bottleneck (17 Dec). So a run starts when a slot is free (3 by default,
# PRACTICE_LAB_HEAVY_SLOTS) AND at least 25% of memory is free (PRACTICE_LAB_HEAVY_MIN_FREE, a percentage)
# AND the 1-minute load average is at most 1.5 x the core count (PRACTICE_LAB_HEAVY_MAX_LOAD, the factor;
# 20 Dec: three suites at once are fine until the load passes that, and at load 400 everything times out).
# A caller waits here (up to 2 hours, PRACTICE_LAB_HEAVY_MAX_WAIT seconds), then runs. The run sees its slot
# in PRACTICE_LAB_HEAVY_SLOT, so a browser suite can size itself to the others (scripts/checks/browser/e2e-workers.mjs).
#   scripts/heavy.sh pnpm exec playwright test
#   scripts/heavy.sh node scripts/deploy.mjs app --who "..."
# Slot 1 is the old single lock file, so a worktree still on the one-slot heavy.sh shares it with this one.
# Already inside a heavy run (npm run checks holds a slot while its four checks run): go straight on.
# Without this, a heavy.sh inside a heavy.sh waits on its own parent.
if [ "$PRACTICE_LAB_HEAVY_HELD" = 1 ]; then exec "$@"; fi
export PRACTICE_LAB_HEAVY_HELD=1
# Windows (Git Bash) has no lockf, memory_pressure or load average: scripts/machine/lockf.mjs holds the lock, Node reads
# the free memory, and the load isn't checked.
here=$(dirname "$0")
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) windows=1 ;; *) windows= ;; esac
SLOTS=${PRACTICE_LAB_HEAVY_SLOTS:-3}
MIN_FREE=${PRACTICE_LAB_HEAVY_MIN_FREE:-25}
MAX_LOAD=${PRACTICE_LAB_HEAVY_MAX_LOAD:-1.5}
MAX_WAIT=${PRACTICE_LAB_HEAVY_MAX_WAIT:-7200}

# macOS's own "memory free percentage" (counts reclaimable memory). Unknown means go ahead.
mem_ok() {
  free=$(memory_pressure -Q 2>/dev/null | sed -n 's/.*free percentage: *\([0-9]*\)%.*/\1/p')
  if [ -z "$free" ] && [ -n "$windows" ]; then
    free=$(node -p 'Math.floor((100 * os.freemem()) / os.totalmem())' 2>/dev/null)
  fi
  [ -z "$free" ] || [ "$free" -ge "$MIN_FREE" ]
}

# The 1-minute load average is at most MAX_LOAD x the cores. Sets $load and $load_limit for the message.
# Unknown means go ahead.
load_ok() {
  cores=$(sysctl -n hw.ncpu 2>/dev/null)
  # vm.loadavg prints "{ 1-min 5-min 15-min }".
  load=$(sysctl -n vm.loadavg 2>/dev/null | awk '{ print $2 }')
  [ -n "$cores" ] && [ -n "$load" ] || return 0
  load_limit=$(awk -v c="$cores" -v f="$MAX_LOAD" 'BEGIN { print c * f }')
  awk -v l="$load" -v m="$load_limit" 'BEGIN { exit !(l <= m) }'
}

# A release's browser run is going, or waiting for the Mac to clear (release-suite.lock in the shared folder,
# scripts/checks.mjs): another browser suite started now would take its browsers and slow its timing tests. So
# it waits, for at most RELEASE_HOLD seconds (about one slow release), so releases one after another
# can't keep it out. A lock whose process is gone holds nothing. The Windows PC runs one suite at a time.
RELEASE_HOLD=${PRACTICE_LAB_RELEASE_HOLD:-2400}
release_going() {
  [ "$job" = browser ] && [ "$PRACTICE_LAB_RELEASE_SUITE" != 1 ] && [ -z "$windows" ] || return 1
  [ "$waited" -lt "$RELEASE_HOLD" ] || return 1
  shared=${PRACTICE_LAB_SHARED_DIR:-$(git rev-parse --git-common-dir 2>/dev/null)/practice-lab}
  pid=$(sed -n 's/.*"pid": *\([0-9][0-9]*\).*/\1/p' "$shared/release-suite.lock" 2>/dev/null | head -n 1)
  [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

slot_file() {
  dir=${PRACTICE_LAB_HEAVY_DIR:-/tmp}
  # Windows: one folder whatever TEMP is in this shell (heavyDir in scripts/machine/lockf.mjs).
  if [ -n "$windows" ] && [ -z "$PRACTICE_LAB_HEAVY_DIR" ] && [ -n "$LOCALAPPDATA" ]; then
    dir="$(cygpath -m "$LOCALAPPDATA")/Temp"
  fi
  if [ "$1" = 1 ]; then echo "$dir/practice-lab-heavy.lock"; else echo "$dir/practice-lab-heavy-$1.lock"; fi
}

# lockf exits 75 when it cannot take the lock, but the command could also exit 75. A marker file, written
# only once the lock is held, tells the two apart.
if [ -n "$windows" ]; then MARK=$(mktemp -t practice-lab-heavy.XXXXXX) || exit 1
else MARK=$(mktemp -t practice-lab-heavy) || exit 1; fi
rm -f "$MARK"
trap 'rm -f "$MARK"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Queue time and wall time are separate. The only command metadata kept is this category.
case " $* " in
  *checks.mjs*) job=checks ;;
  *deploy.mjs*) job=deploy ;;
  # The package scripts that run Playwright don't have its name in the command.
  *playwright*|*e2e-run.mjs*|*test:layout-shift*|*test:app*|*test:acceptance*|*test:e2e*) job=browser ;;
  *) job=other ;;
esac
queued=$(date +%s)
candidate=$(git rev-parse HEAD 2>/dev/null)
metrics="$here/machine/workflow-metrics.mjs"
waited=0
said=
said_at=-60
while :; do
  i=1
  kind=slots
  why="all $SLOTS heavy slots on this Mac are busy"
  if ! mem_ok; then
    kind=memory
    why="less than $MIN_FREE% of memory is free (close Xcode or other apps to speed this up)"
    i=$((SLOTS + 1))
  elif ! load_ok; then
    kind=load
    why="the load average is $load, above $load_limit ($MAX_LOAD x $cores cores; other runs are busy)"
    i=$((SLOTS + 1))
  elif release_going; then
    kind=release
    why="a release's browser tests are running, and other browser suites wait for them"
    i=$((SLOTS + 1))
  fi
  # Opt-in trial. Leave the last slot for short checks when the Mac is busy.
  # After one minute an older job competes for every slot again.
  limit=$SLOTS
  if [ "${PRACTICE_LAB_HEAVY_PACED:-0}" = 1 ] && [ "$job" != checks ] && [ "$SLOTS" -gt 1 ] && [ "$waited" -lt 60 ]; then
    limit=$((SLOTS - 1))
    if [ "$i" = 1 ]; then kind=paced; why="reserving the last slot for checks for up to a minute"; fi
  fi
  while [ "$i" -le "$limit" ]; do
    lock=$(slot_file "$i")
    start=$(date +%s)
    if [ -n "$windows" ]; then
      PRACTICE_LAB_HEAVY_SLOT=$i node "$here/machine/lockf.mjs" -k -s -t 0 "$lock" sh -c 'touch "$0"; exec "$@"' "$MARK" "$@"
      code=$?
    else
      PRACTICE_LAB_HEAVY_SLOT=$i lockf -k -s -t 0 "$lock" sh -c 'touch "$0"; exec "$@"' "$MARK" "$@"
      code=$?
    fi
    if [ -e "$MARK" ]; then
      [ "${PRACTICE_LAB_HEAVY_METRICS:-1}" = 0 ] || node "$metrics" record "$job" "$candidate" "$queued" "$start" "$(date +%s)" "$i" "$code" 2>/dev/null || :
      exit "$code"
    fi
    i=$((i + 1))
  done
  # Say why it waits, and again when the reason changes (at most once a minute).
  if [ "$kind" != "$said" ] && [ $((waited - said_at)) -ge 60 ]; then
    echo "heavy.sh: $why; waiting..." >&2
    said=$kind
    said_at=$waited
  fi
  if [ "$waited" -ge "$MAX_WAIT" ]; then
    echo "heavy.sh: gave up after $MAX_WAIT seconds waiting for a slot ($why)." >&2
    exit 75
  fi
  sleep 5
  waited=$((waited + 5))
done
