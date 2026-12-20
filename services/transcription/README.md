# MuScriptor for Song Studio: private test on this computer

**Status (20 December 2026): private experiment. Not deployed, not offered to anyone, off by default.**

Song Studio can write a band's parts with [MuScriptor](https://github.com/muscriptor/muscriptor) (Kyutai and
Mirelo, 2026) running on the developer's own Mac, the musician naming the instruments in the song. On the eight
band songs that was the best of everything measured: whole-mix note F1 0.73 against 0.41 for Basic Pitch, and the
bass part 0.94, the melody 0.75 ([tests/bench/band/README.md](../../tests/bench/band/README.md)).

## Licence: why it stays here

|                                     | Licence                                                                                                             | Source                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Code (`muscriptor` package)         | MIT                                                                                                                 | [GitHub](https://github.com/muscriptor/muscriptor), commit `2d8f328` installed |
| Weights (small, medium, large)      | **CC BY-NC 4.0**, gated: accepting conditions that include having "all the necessary rights" to what is transcribed | [model card](https://huggingface.co/MuScriptor/muscriptor-medium)              |
| Beat tracker inside it (Beat This!) | MIT                                                                                                                 | its repo                                                                       |

A free feature inside a commercial product is not automatically non-commercial. Bryan wrote to
muscriptor@kyutai.org on 20 December 2026 asking for written permission to use it in a free Practice Lab feature.
Until that is a written yes:

- It runs only on a developer's computer (`local_server.py`, bound to 127.0.0.1), for the app served from
  localhost in a development build (`apps/web/src/sandbox/local-parts.ts` checks both). The live site, the
  phone apps and any preview never see it: the switch is compiled out of a production build.
- Nothing is deployed to Modal or anywhere else, and no money is spent.
- Only recordings we have the rights to: our own rendered test songs, Bryan's own takes, CC BY test sets.
- The audio of a request is held in memory for that request and never written to disk.

If Kyutai says yes: read the exact terms before anything public, then see "Making it real" below. If they say no:
follow "Removing it".

## Running it

Once: the Python environment and weights (done on Bryan's Mac on 19 December; the weights need Bryan's own Hugging
Face login and the conditions accepted on each model page):

```
uv venv --python 3.12 ~/.cache/practice-lab-note-models/envs/muscriptor
git clone https://github.com/muscriptor/muscriptor ~/.cache/practice-lab-note-models/src/muscriptor
uv pip install --python ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python ~/.cache/practice-lab-note-models/src/muscriptor
```

Each time:

```
~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I services/transcription/local_server.py --preload
```

(medium on the Mac's GPU; `--size small|large`, `--port`). Then in the app at `http://localhost:5173`, in the
browser's console: `localStorage.setItem("practice-lab:local-parts", "1")` and reload. Song Studio's Settings now has
**Instruments in the song**: tick what plays, and a band is written from MuScriptor, one part per instrument.
Leave them all unticked and Song Studio is exactly as before.

About 13 s of work per minute of audio on an M-series Mac once loaded (loading takes about 25 s), plus the beat
detection. Under heavy load on the Mac it was 40 s for 30 s of audio.

## Removing it (the rollback)

1. Stop the server (Ctrl-C) and, in the browser, `localStorage.removeItem("practice-lab:local-parts")`.
2. Delete the weights and environment:
   `rm -rf ~/.cache/huggingface/hub/models--MuScriptor--* ~/.cache/muscriptor ~/.cache/practice-lab-note-models/envs/muscriptor ~/.cache/practice-lab-note-models/src/muscriptor`
3. In the code: delete `services/transcription/`, `apps/web/src/sandbox/local-parts.ts` and its test, and the
   `parts` / `instruments` / `mediaParts` additions (protocol `transcribe.ts` and `messages.ts`, SDK `media.ts`,
   `media-transcribe.ts`, `ToolFrame.tsx`, `controller.ts`, Song Studio's "Instruments in the song"). All of them
   are optional on the wire; a tool or app without them behaves as before.
4. Keep the measurements (`tests/bench/band/`, `tests/bench/guitarset/muscriptor.md`): they are our own findings.

## Making it real (only after a written yes)

Not built: a Modal service beside `services/stems/` (medium on a GPU, the same ticket, size, length and spend
limits as stems, scale to zero, no audio kept), a Worker ticket route, the flag on for signed-in users, its cost
measured on Modal against the stems service's (not estimated here: GPU time per minute of audio on a T4 is not
known yet), and real-recording benchmarks first ([tests/bench/band/README.md](../../tests/bench/band/README.md)).
