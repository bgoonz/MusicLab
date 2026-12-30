#!/bin/sh
# Merges the newest origin/main into this branch of grouped folders (docs/plans/folder-grouping.md). Groups both the main
# this branch has and the newest one with this branch's script and lists, then merges the two results, so only
# changes made by hand can conflict. Commits one merge; pushes nothing. About a minute.
#   sh scripts/group-folder-redo.sh          "<name> has no place": add it to group-folder.lists.mjs, commit, run again
#   sh scripts/group-folder-redo.sh check    only says whether the script alone still makes this branch, by-hand changes listed
set -eu
FOLDERS="apps/web/src/services apps/web/src/library apps/web/src/files apps/web/src/app apps/web/src/sandbox tests/e2e packages/protocol/src scripts"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first." >&2; exit 1; }
[ "${1:-}" = check ] || git fetch origin main
before=$(git merge-base HEAD origin/main)
work=$(mktemp -d)
trap 'for t in "$work"/*/; do git worktree remove --force "$t" 2>/dev/null || true; done; rm -rf "$work"' EXIT

# grouped <commit> <name> [old]: writes the tree of that commit, grouped, to $work/<name>.tree. Each step says "|| exit 1"
# itself: "set -e" does nothing in a function whose failure is handled.
grouped() {
  git worktree add -q --detach "$work/$2" "$1" || return 1
  cp scripts/group-folder* "$work/$2/scripts/" || return 1
  (
    cd "$work/$2" || exit 1
    git add -- scripts/group-folder* || exit 1
    for folder in $FOLDERS; do
      node scripts/group-folder.mjs moves "$folder" "${3:-}" || exit 1
      node scripts/group-folder.mjs refs "$folder" all || exit 1
      git diff --name-only -z | xargs -0 git add -- || exit 1
    done
    git write-tree > "$work/$2.tree"
  ) > "$work/$2.log" 2>&1 || { grep -v "^look:\|^    at" "$work/$2.log" >&2; return 1; }
}

if [ "${1:-}" = check ]; then
  grouped "$before" was old
  git diff --stat "$(cat "$work/was.tree")" HEAD
  exit 0
fi
[ "$before" != "$(git rev-parse origin/main)" ] || { echo "Already has the newest main."; exit 0; }
grouped "$before" was old & first=$!
grouped origin/main now || { wait "$first" || true; exit 1; }
wait "$first"
grep "^look:" "$work/now.log" | grep -v "finds its own folder\|no such file" || true
was=$(git commit-tree "$(cat "$work/was.tree")" -m was)
now=$(git commit-tree "$(cat "$work/now.tree")" -m now)
if ! merged=$(git merge-tree --write-tree --merge-base="$was" HEAD "$now"); then
  echo "$merged" >&2
  echo "These were changed by hand here and on main. Nothing is changed: make the two agree on this branch, commit, run again." >&2
  exit 1
fi
git merge -q -s ours --no-commit origin/main > /dev/null
git read-tree -u --reset "$merged"
git commit -q -m "Today's main, with its files in the grouped folders

Made by scripts/group-folder-redo.sh."
git log --oneline -1
echo "Now: pnpm install, npm run checks, and the browser specs."
