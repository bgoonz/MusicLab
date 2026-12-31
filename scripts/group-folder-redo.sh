#!/bin/sh
# Merges a newer main (origin/main, or the branch you name) into this branch of grouped folders
# (docs/plans/folder-grouping.md). Groups both the main this branch has and the newer one with this branch's script and
# lists, then merges the two results, so only changes made by hand can conflict. Commits one merge; pushes nothing.
# About a minute.
#   sh scripts/group-folder-redo.sh          "<name> has no place": add it to group-folder.lists.mjs, commit, run again
#   sh scripts/group-folder-redo.sh main     this Mac's main, which can be ahead of GitHub's, or any branch cut from it
#   sh scripts/group-folder-redo.sh check    only says whether the script alone still makes this branch, by-hand changes listed
set -eu
FOLDERS="apps/web/src/services apps/web/src/library apps/web/src/files apps/web/src/app apps/web/src/sandbox tests/e2e packages/protocol/src scripts"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first." >&2; exit 1; }
main=origin/main
case "${1:-}" in
  "") git fetch origin main ;;
  check) ;;
  *) main=$1 ;;
esac
newest=$(git rev-parse --verify "$main^{commit}")
before=$(git merge-base HEAD "$newest")
work=$(mktemp -d)
trap 'for t in "$work"/*/; do git worktree remove --force "$t" 2>/dev/null || true; done; rm -rf "$work"' EXIT

# unpack <commit> <name>: that commit in a worktree of its own, with this branch's script and lists. One at a time:
# two "git worktree add" at once can read each other's half-made one and stop.
unpack() {
  git worktree add -q --detach "$work/$2" "$1"
  cp scripts/group-folder* "$work/$2/scripts/"
}

# grouped <name>: writes the tree of that worktree, grouped, to $work/<name>.tree. Each step says "|| exit 1"
# itself: "set -e" does nothing in a function whose failure is handled.
grouped() {
  (
    cd "$work/$1" || exit 1
    git add -- scripts/group-folder* || exit 1
    # Every file without a place at once, not one folder's at a time.
    placed=yes
    for folder in $FOLDERS; do node scripts/group-folder.mjs check "$folder" || placed=no; done
    [ "$placed" = yes ] || exit 1
    for folder in $FOLDERS; do
      node scripts/group-folder.mjs moves "$folder" || exit 1
      node scripts/group-folder.mjs refs "$folder" all || exit 1
      git diff --name-only -z | xargs -0 git add -- || exit 1
    done
    git write-tree > "$work/$1.tree"
  ) > "$work/$1.log" 2>&1 || { grep -v "^look:\|^    at" "$work/$1.log" >&2; return 1; }
}

if [ "${1:-}" = check ]; then
  unpack "$before" was
  grouped was
  git diff --stat "$(cat "$work/was.tree")" HEAD
  exit 0
fi
[ "$before" != "$newest" ] || { echo "Already has all of $main."; exit 0; }
unpack "$before" was
unpack "$newest" now
grouped was & first=$!
grouped now || { wait "$first" || true; exit 1; }
wait "$first"
grep "^look:" "$work/now.log" | grep -v "finds its own folder\|no such file" | sort -u || true
# Every landing adds an entry at the top of HANDOFF.md, so it would conflict each time: take the newer main's, with
# this branch's own entries on top.
git show HEAD:HANDOFF.md > "$work/own.md"
node scripts/group-folder.mjs handoff "$work/own.md" "$work/was/HANDOFF.md" "$work/now/HANDOFF.md"
cp "$work/own.md" "$work/was/HANDOFF.md"
for side in was now; do
  git -C "$work/$side" add -- HANDOFF.md
  git -C "$work/$side" write-tree > "$work/$side.tree"
done
was=$(git commit-tree "$(cat "$work/was.tree")" -m was)
now=$(git commit-tree "$(cat "$work/now.tree")" -m now)
if ! merged=$(git merge-tree --write-tree --merge-base="$was" HEAD "$now"); then
  echo "$merged" >&2
  echo "These were changed by hand here and on main. Nothing is changed: make the two agree on this branch, commit, run again." >&2
  exit 1
fi
git merge -q -s ours --no-commit "$newest" > /dev/null
git read-tree -u --reset "$merged"
git commit -q -m "Today's main, with its files in the grouped folders

Made by scripts/group-folder-redo.sh."
git log --oneline -1
echo "Now: pnpm install, npm run checks, and the browser specs."
