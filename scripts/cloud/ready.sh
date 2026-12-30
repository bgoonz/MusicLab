#!/bin/bash
# The first command of a cloud session (docs/cloud-sessions.md): installs this branch's packages and says
# plainly what works on this machine and what doesn't. Safe to run again. Never opens an env file.
# Exits 1 only when nothing useful can run (wrong Node, or packages that won't install).
set -u

if [ "${CLAUDE_CODE_REMOTE:-}" != true ]; then
  echo "cloud ready: this is for Claude's cloud machines. On the Mac, follow docs/setup.md."
  exit 0
fi
cd "$(dirname "$0")/../.." || exit 1

ok() { echo "  ok    $*"; }
no() { echo "  NOTE  $*"; }
die() { echo "  FAIL  $*" >&2; exit 1; }
echo "cloud ready: checking this machine"

want=$(cat .nvmrc)
have=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null)
[ "$have" = "$want" ] ||
  die "Node is ${have:-missing}, this repository uses $want. Bryan: paste scripts/cloud/setup.sh into the environment's Setup script. For now, if /opt/node$want exists: export PATH=/opt/node$want/bin:\$PATH"
command -v pnpm >/dev/null || die "pnpm is missing: paste scripts/cloud/setup.sh into the environment's Setup script"

pnpm install --frozen-lockfile || die "the packages did not install (see above)"
ok "Node $have and this branch's packages"

# The commit guard, and the push guard, which lets only claude/... branches go from here (.githooks/pre-push).
git config core.hooksPath .githooks && ok "git guards on"

# The Library reads when each template was added from the history; a short clone makes them all look new.
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
  if git fetch --quiet --unshallow origin; then ok "full history fetched"
  else no "only part of the history is here: tests about when templates were added can fail"; fi
fi

if pnpm exec playwright install chromium webkit >/dev/null 2>&1; then ok "test browsers: Chromium and WebKit"
else no "no test browsers, so no browser tests: the environment's allowed domains need cdn.playwright.dev and playwright.download.prss.microsoft.com"; fi

if java -version >/dev/null 2>&1; then ok "Java, for npm run test:rules"
else no "no Java: npm run test:rules can't run"; fi

# scripts/heavy.sh queues runs with macOS tools. This machine is one session's own, so it needs no queue.
if [ "${PRACTICE_LAB_HEAVY_HELD:-}" = 1 ]; then ok "no queue for heavy runs"
else no "put PRACTICE_LAB_HEAVY_HELD=1 in front of npm run checks and npm run e2e:changed (or add it to the environment's variables): the Mac's queue doesn't work here"; fi

no "no env files here, on purpose: no live accounts, hosted AI, real builds, benchmarks, landings or deploys"
echo "cloud ready: done"
