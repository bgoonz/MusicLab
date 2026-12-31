#!/bin/sh
# The trial of a model for each part, on this Mac (30 December 2026; README.md beside this file): separation, the note
# models and the page to compare them. Everything stops with Ctrl-C.
cd "$(dirname "$0")/../.." || exit 1
MODELS="$HOME/.cache/practice-lab-note-models/envs"
trap 'kill 0' INT TERM EXIT
"$HOME/.cache/practice-lab-stems/env/bin/python" -I services/stems/local_server.py --port 8791 &
"$MODELS/muscriptor/bin/python" -I services/transcription/local_server.py --trial --preload --port 8790 &
wait
