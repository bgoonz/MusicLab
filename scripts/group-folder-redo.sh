#!/bin/sh
# Merges a newer main (origin/main, or the branch you name) into this branch of grouped folders
# (docs/plans/folder-grouping.md). Groups both the main this branch has and the newer one with this branch's script and
# lists, then merges the two results, so only what both sides changed can conflict. Commits one merge; pushes nothing.
# About a minute.
#   sh scripts/group-folder-redo.sh          "<name> has no place": add it to group-folder.lists.mjs, commit, run again
#   sh scripts/group-folder-redo.sh main     this Mac's main, which can be ahead of GitHub's, or any branch cut from it
#   sh scripts/group-folder-redo.sh branch <branch>   the other way round, once the folders are on main: on a new branch
#                                            cut from main, brings in a branch whose files are still in the old places
#   sh scripts/group-folder-redo.sh check [<main>]   only says whether the script alone still makes this branch, by-hand changes listed
set -eu
# A folder before the folders inside it.
FOLDERS="apps/web/src/services apps/web/src/library apps/web/src/files apps/web/src/app apps/web/src/sandbox tests/e2e packages/protocol/src scripts
apps/web/src/services/ai apps/web/src/services/practice apps/web/src/files/sync apps/web/src/app/interaction apps/web/src/sandbox/media apps/web/src/sandbox/tool-view apps/web/src/live apps/web/src/tool apps/web/src/workshop packages/sdk/src/ui packages/sdk/src/ui/elements packages/sdk/src/song packages/sdk/src/music scripts/checks scripts/release scripts/sounds tests/e2e/tool-page docs/plans docs/proposals docs/features docs/archive/plans docs/archive/resume/done docs/log"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first." >&2; exit 1; }
main=origin/main
mode=main
case "${1:-}" in
  "") git fetch origin main ;;
  check) main=${2:-origin/main} ;;
  branch) mode=branch; main=${2:?"Which branch?"} ;;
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
# Every landing adds an entry at the top of HANDOFF.md, so it would conflict each time: take main's, with the
# branch's own entries on top.
git show HEAD:HANDOFF.md > "$work/here.md"
cp "$work/now/HANDOFF.md" "$work/there.md"
own=$work/here.md
if [ "$mode" = branch ]; then
  own=$work/there.md
  cp "$work/here.md" "$work/now/HANDOFF.md"
fi
node scripts/group-folder.mjs handoff "$own" "$work/was/HANDOFF.md" "$work/now/HANDOFF.md"
cp "$work/here.md" "$work/was/HANDOFF.md"
for side in was now; do
  git -C "$work/$side" add -- HANDOFF.md
  git -C "$work/$side" write-tree > "$work/$side.tree"
done
was=$(git commit-tree "$(cat "$work/was.tree")" -m was)
now=$(git commit-tree "$(cat "$work/now.tree")" -m now)
conflicts=
git merge-tree --write-tree --merge-base="$was" HEAD "$now" > "$work/merged" || conflicts=yes
merged=$(head -1 "$work/merged")
git rev-parse -q --verify "$merged^{tree}" > /dev/null || { cat "$work/merged" >&2; exit 1; }
message="$main, with its files in the grouped folders

Made by scripts/group-folder-redo.sh."
git merge -q -s ours --no-commit -m "$message" "$newest" > /dev/null
git read-tree -u --reset "$merged"
if [ "$conflicts" ]; then
  # Marked as conflicts, so git refuses to commit them as they are. The list is "mode hash stage<tab>file" up to a blank line.
  sed -n '2,/^$/{/^$/d;p;}' "$work/merged" > "$work/stages"
  { cut -f2 "$work/stages" | sort -u | sed "s/^/0 0000000000000000000000000000000000000000	/"; cat "$work/stages"; } | git update-index --index-info
  echo "Both sides changed these. The merge is open: fix the marked places, git add them, git commit. Or: git merge --abort" >&2
  git diff --name-only --diff-filter=U >&2
  exit 1
fi
git commit -q --no-edit
git log --oneline -1
echo "Now: pnpm install, npm run checks, and the browser specs."
