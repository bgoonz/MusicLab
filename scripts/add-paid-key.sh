#!/bin/zsh
# Adds the paid OpenRouter key (OPENROUTER_PAID_KEY) to the main checkout's .env for `npm run bench`.
# Run it in a real terminal: it asks for the key without showing it and never prints the file.
# It replaces any earlier OPENROUTER_PAID_KEY line (empty or not), then copies .env into the given
# worktree, if one is named. Usage: scripts/add-paid-key.sh [worktree folder]
set -e
f="/Users/bryan/Documents/Music Tool/.env"
printf 'Paste the paid OpenRouter key (MusicLabPaidAutoTopUp), then press Return: '
read -rs KEY
echo
if [[ -z "$KEY" ]]; then
  echo "No key entered; nothing changed."
  exit 1
fi
sed -i '' '/^OPENROUTER_PAID_KEY=/d' "$f"
[[ -n "$(tail -c1 "$f")" ]] && echo >> "$f"
printf 'OPENROUTER_PAID_KEY=%s\n' "$KEY" >> "$f"
unset KEY
echo "Added OPENROUTER_PAID_KEY to .env."
if [[ -n "$1" ]]; then
  cp "$f" "$1/.env"
  echo "Copied .env into $1."
fi
