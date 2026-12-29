#!/bin/sh
# The whole measurement, in one heavy slot: separate what isn't, list the jobs, hear every part with every model.
#   scripts/heavy.sh tests/bench/specialists/run.sh [system...]
W=${SPECIALISTS:-"$HOME/Developer/Music Tool/scratch/split-specialists"}
here=$(dirname "$0")
"$W/env/bin/python" -I "$here/pieces.py" > /dev/null
"$HOME/.cache/practice-lab-stems/env/bin/python" -I "$here/separate.py"
"$W/env/bin/python" -I "$here/pieces.py"
npx tsx "$here/drum-hits.ts" > /dev/null
exec "$here/run_all.sh" "$@"
