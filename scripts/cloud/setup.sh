#!/bin/bash
# Prepares the machine for a Practice Lab session in Claude's cloud (docs/cloud-sessions.md).
# Bryan pastes this whole file into the cloud environment's "Setup script" box. It runs as root on Ubuntu
# 24.04 before Claude starts, and the result is saved and reused for about two days. The box holds a copy:
# after changing this file, paste it again. scripts/cloud/cloud.test.ts checks the versions against the repository.
#
# It needs no keys and no env files. Network: "Limited" with "Allow package managers" on, plus these two
# allowed domains for the test browsers: cdn.playwright.dev and playwright.download.prss.microsoft.com
#
# Without Node or pnpm nothing here works, so a failure there stops the session with a message. Without the
# test browsers most work still does, so that only warns; scripts/cloud/ready.sh tries them again.
set -u -o pipefail

NODE_MAJOR=26          # .nvmrc
PNPM_VERSION=12.29.0   # package.json "packageManager"
PLAYWRIGHT_VERSION=1.65.1 # pnpm-lock.yaml

DIST="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
NODE_DIR="${PL_CLOUD_OPT:-/opt}/node$NODE_MAJOR"
BIN="${PL_CLOUD_BIN:-/usr/local/bin}"

say() { echo "cloud setup: $*"; }
die() { echo "cloud setup: FAILED: $*" >&2; exit 1; }

[ "$(uname -s)" = Linux ] || die "this is for the cloud machine (Linux), not $(uname -s)"

install_node() {
  local tmp name
  tmp=$(mktemp -d) || return 1
  curl -fsSL --retry 2 "$DIST/SHASUMS256.txt" -o "$tmp/sums" || return 1
  name=$(awk '$2 ~ /-linux-x64\.tar\.xz$/ { print $2; exit }' "$tmp/sums")
  [ -n "$name" ] || return 1
  curl -fsSL --retry 2 "$DIST/$name" -o "$tmp/$name" || return 1
  (cd "$tmp" && grep "  $name\$" sums | sha256sum -c --quiet -) || return 1
  mkdir -p "$NODE_DIR" || return 1
  tar -xJf "$tmp/$name" -C "$NODE_DIR" --strip-components=1 || return 1
  rm -rf "$tmp"
}

# The machine's own Node is 22. Link ours where that one is found as well as in $BIN, so plain `node` and
# `pnpm` are ours whichever folder comes first.
old_node=$(command -v node || true)
link() {
  local tool dir
  for tool in "$@"; do
    [ -e "$NODE_DIR/bin/$tool" ] || continue
    for dir in "$BIN" ${old_node:+"$(dirname "$old_node")"}; do
      [ "$dir" = "$NODE_DIR/bin" ] && continue # never link a tool to itself
      ln -sf "$NODE_DIR/bin/$tool" "$dir/$tool" || return 1
    done
  done
}

install_node || die "could not install Node $NODE_MAJOR from nodejs.org. Is network access Limited with 'Allow package managers' on?"
export PATH="$NODE_DIR/bin:$PATH"
npm install -g --prefix "$NODE_DIR" --no-fund --no-audit "pnpm@$PNPM_VERSION" ||
  die "could not install pnpm $PNPM_VERSION from registry.npmjs.org"
link node npm npx pnpm pnpx || die "could not link Node and pnpm into $BIN"

# Notes Claude reads at the start of every cloud session, on top of the repository's own rules.
mkdir -p "$HOME/.claude" || die "could not write to $HOME/.claude"
cat > "$HOME/.claude/CLAUDE.md" <<'NOTES'
# You are on a cloud machine, not Bryan's Mac

- First, in the repository: `bash scripts/cloud/ready.sh`, and read what it prints. If that file is missing,
  this branch is older than the cloud setup: say so and run `pnpm install --frozen-lockfile`.
- Follow `AGENTS.md` and `docs/cloud-sessions.md`. Where they differ, the cloud guide wins here.
- Never run `npm run land`, a deploy, or anything that needs an env file, a key or a sign-in: those stay on
  the Mac. If the task needs one, stop and say so.
- Work on one `claude/...` branch. Commit often: this machine can be thrown away when it sits idle, and
  only pushed commits survive. The repository is public, so a push is published at once.
- End with: the branch name, what changed, the parts it would ship (rules, sandbox, worker, app or none),
  which checks passed or failed here, and what still needs the Mac.
NOTES

# Last, because it is the slowest and the one step that may fail. Kept under the five minutes a saved
# machine allows.
say "installing the test browsers (Chromium and WebKit)"
if timeout 210 npx -y "playwright@$PLAYWRIGHT_VERSION" install --with-deps chromium webkit; then
  say "ready: Node $(node -v), pnpm $PNPM_VERSION, Chromium and WebKit"
else
  say "WARNING: no test browsers. Add cdn.playwright.dev and playwright.download.prss.microsoft.com to the environment's allowed domains. Everything except browser tests still works."
fi
exit 0
