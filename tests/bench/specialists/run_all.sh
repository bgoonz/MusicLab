#!/bin/sh
# Every model over its jobs, one after another (`scripts/heavy.sh tests/bench/specialists/run_all.sh [system...]`).
# Picks up where it stopped: a job with an answer is skipped. No sound, no network.
W=${SPECIALISTS:-"$HOME/Developer/Music Tool/scratch/split-specialists"}
ENVS="$HOME/.cache/practice-lab-note-models/envs"
here=$(dirname "$0")
for system in ${@:-muscriptor-medium tsumugi adtof bass-filo guitar-gaps guitar-fl kong transkun basic-pitch dettato}; do
  case $system in
    dettato) py="$ENVS/dettato/bin/python" ;;
    muscriptor-*) py="$ENVS/muscriptor/bin/python" ;;
    basic-pitch) py="$W/env-bp/bin/python" ;;
    *) py="$W/env/bin/python" ;;
  esac
  "$py" -I "$here/run_models.py" "$system" "$W/jobs/$system.json" "$W/out/$system" mps 2>&1 | grep "^$system \|Error\|error"
done
