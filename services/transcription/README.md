# Notes by MuScriptor: Song Studio's transcription service

**Status (20 December 2026): live on Modal, free for everyone up to a monthly budget.** Kyutai gave permission the
same day.

Song Studio writes a band's parts with [MuScriptor](https://github.com/muscriptor/muscriptor) (Kyutai and Mirelo,
2026), the musician naming the instruments in the song. On the eight band songs that was the best of everything
measured: whole-mix note F1 0.73 against 0.41 for Basic Pitch, and the bass part 0.94, the melody 0.75
([tests/bench/band/README.md](../../tests/bench/band/README.md)). What the musician sees: the Song Studio doc,
[docs/features/song-studio.md](../../docs/features/song-studio.md) (Notes by MuScriptor).

## Licence and permission

|                                     | Licence                                                                                                             | Source                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Code (`muscriptor` package)         | MIT                                                                                                                 | [GitHub](https://github.com/muscriptor/muscriptor), commit `2d8f328` installed |
| Weights (small, medium, large)      | **CC BY-NC 4.0**, gated: accepting conditions that include having "all the necessary rights" to what is transcribed | [model card](https://huggingface.co/MuScriptor/muscriptor-medium)              |
| Beat tracker inside it (Beat This!) | MIT                                                                                                                 | its repo                                                                       |

A free feature inside a commercial product is not automatically non-commercial, so Bryan wrote to
muscriptor@kyutai.org on 20 December 2026. **Kyutai replied the same day giving permission: a plain yes, with no
conditions** (Bryan). The page credits it anyway: "Notes by MuScriptor (Kyutai, Mirelo)", in Song Studio's
question when a song opens and in Settings.

## How it runs

- **`notes.py`**: the MuScriptor code both places share (the notes, the drums' hits, the beats and bar lines).
- **`app.py`**: the Modal app `practice-lab-notes`. A front door on a small CPU (`notes_web`) checks the Worker's
  ticket, spends it once and starts a job on a T4 GPU (`Notes`); the app asks after the job every few seconds
  (`GET /transcribe/<job>`) and takes the notes once. The GPU tells the Worker how each song ended
  (`POST /notes/settle`). The tickets come from the Worker's `apps/worker/src/notes.ts`, signed with a key made
  from the separation service's secret (the Modal secret `stems`), so no new secret was needed and neither
  service takes the other's tickets. Its code never keeps the recording: it lives in memory for the job.
- **Modal's own copies:** Modal keeps what goes in and out of any Function, a web one too, up to 7 days, encrypted ([its data retention table](https://modal.com/docs/guide/security)). That is the recording, the parts and the notes, here and in the separation service.
- **Finished notes stay 10 minutes** (Bryan, 31 December 2026), so that a dropped connection doesn't lose a song: in a
  Modal Queue that clears them by itself. The app asks the Worker (`POST /free/notes/again`, with the `song` its ticket
  named), which gives a second ticket only to the account or browser that asked for the song, and then
  `GET /transcribe/again` as often as it needs. That counts no song and runs no model. No notes or ids are logged by the service; Modal's own request log, which only Bryan sees, has the one-use job address.
- **Weights**: on the Modal volume `practice-lab-notes-weights`, laid out as a Hugging Face cache (`/hub/...`),
  loaded offline, so Modal needs no Hugging Face login. Put there from Bryan's Mac on 20 December 2026: the
  `models--MuScriptor--muscriptor-medium` and `models--MuScriptor--assets` folders, with `refs/main` and the
  `snapshots/<revision>/` files copied as plain files (`cp -L`), then
  `~/.local/bin/modal volume put practice-lab-notes-weights <folder>/hub /hub`.
- **`local_server.py`**: the same on a developer's own computer, for a development build (below).

### Cost and speed (measured 20 December 2026, the 2-minute neo soul backing track)

| GPU | Weights                   | Work | With a cold start |
| --- | ------------------------- | ---- | ----------------- |
| T4  | float16                   | 36 s | 50 s              |
| L4  | float16                   | 42 s | 55 s              |
| L4  | MuScriptor's CUDA default | 43 s | 58 s              |

The T4 is the cheapest: about a cent a song (a T4 is about $0.59 an hour). It ran in float16 until 31 December 2026, and
no longer does: with the notes carried over from each five seconds to the next, MuScriptor then wrote other notes than on
a Mac, and on 5-minute songs could fall into a loop that ran to the 10-minute limit (once on the live service, once in a test). In its own precision the same song
came out as on the Mac, about 15 % slower. `notes.py` (`hear`) also stops a loop and hears the sound again without the carried notes. The beat
tracker runs on the GPU there; on the CPU it added 13 s. A 6.5-minute song is about 2 minutes of work, which is
why it is a job the app asks after, not one long request (Modal's web limit is 150 s).

### The budget and the brakes (the Worker's `config.ts`, vars in `apps/worker/wrangler.toml`)

| Var                   | Default | What                                                       |
| --------------------- | ------- | ---------------------------------------------------------- |
| `NOTES_MONTHLY_MAX`   | 2000    | Songs for everyone in 30 days: the budget. 0 turns it off. |
| `NOTES_DAILY_MAX`     | 200     | Songs for everyone in 24 hours.                            |
| `NOTES_PER_DAY`       | 15      | Songs per account or per signed-out browser in 24 hours.   |
| `NOTES_NETWORK_DAILY` | 30      | Songs per network signed out in 24 hours (`settings.ts`).  |

Every ticket counts, failed songs too (the GPU's time costs the same).

## A separated song: each part on its own

When the musician has separated the song and named a band with a bass and something else, the app sends the song
as **takes**: one WAV with a channel per part, and `takes=electric_bass|acoustic_piano,organ|drums` saying which
instruments each holds (`apps/web/src/sandbox/transcription/media-transcribe.ts`, `separatedTakes`):

| Channel | Separated parts  | Instruments                                                            |
| ------- | ---------------- | ---------------------------------------------------------------------- |
| 1       | bass             | the basses named                                                       |
| 2       | vocals and other | every other instrument named but the drums                             |
| 3       | drums            | `drums`, or `-` (heard for the beat only) when the drums weren't named |

`notes.py` writes each channel on its own, finds the beats in the three together, and leaves out a separated part's
stray notes (under 30 ms, and bass notes above G4). On the eight test songs the keys went from note F1 0.63 to 0.80
and the whole band from 0.73 to 0.85 ([bench](../../tests/bench/band/README.md#separated-first-then-each-part-named-20-december-bryans-question)),
and on 20 December Bryan heard the same on his own neo-soul track. It is still one song and one ticket; the GPU time
is about a quarter more (a 2-minute song: 20.7 s against 16.6 s on a Mac). Any other band, or a song not separated,
is sent whole as before. A service from before takes reads only `instruments` and mixes the channels back into the
song, so the app and the service can be deployed in either order. Song Studio writes a band's notes again from its
parts once the song is separated; if that fails, the notes it wrote from the whole song stay.

The numbers were measured with BS-RoFormer's parts (services/stems), not Demucs's.

### Its six parts, a model for each (31 December 2026, only with `NOTES_PARTS`)

`POST /transcribe?instruments=…&parts=bass|vocals|guitar|piano|rest|drums` with a WAV of six channels, for `AUTO` in `part_models.py`: `Notes` starts `Tsumugi` (keys, tune,
bass, and the guitar as a check) and `Dettato` (the guitar; the voice, on a second machine) at once, each on a T4 of its own, writes the voice, the drums and the beat itself meanwhile, and joins the parts. Dettato's voice is stopped
once MuScriptor hears a singer. A model that fails or takes over 4 minutes is replaced by MuScriptor. Dettato runs without its instrument-naming stage (`load_dettato_notes`).
**The guitar's check** (`CHECKS`, `checked` and `Song.check` in `part_models.py`): with a singer named, a guitar note of Dettato's stays only if Tsumugi, or MuScriptor in its hearing of the whole song, has the same pitch
within 50 ms. Every note stays when either fails, is late or has nothing, or when under half would stand; the log says which, and `fellBack` doesn't. A note that a false one cut short then lasts as long as Dettato heard it. [Off](../../docs/rollback.md#guitar-check).
The app sends six parts only when the Worker's offer says so (`NOTES_PARTS = "1"`), so deploy the service first. The two models' weights are in their images; nothing goes on the volume.
**These notes stay free:** Dettato's author allows it for free features. What is left: [the plan](../../docs/plans/song-studio-transcription.md#release-a-model-for-each-part).
Tests: `test_door.py`, `test_part_models.py` (both in MuScriptor's environment) and `test_ticket.py`.

### A piano playing alone (31 December 2026, only with `NOTES_PIANO`)

`POST /transcribe?instruments=acoustic_piano&piano=1` with a WAV of one channel, on a ticket whose `use` is `"piano"` (that ticket starts nothing else, and no other starts this): `Dettato.piano_job`
writes it alone, with no MuScriptor machine. The answer also has `beats` and `downbeats` (seconds, from Beat This!), or empty lists when those fail. One line is logged for each piano: its
length, notes, model, beats and time, never the file's name. Here: `local_server.py --trial` answers the same way. Measured on Modal with `bench --piano --path a.wav,b.wav --out folder`.

## Changing it, turning it off

- **Deploy the service**: `~/.local/bin/modal deploy services/transcription/app.py` (from the repo root). Its
  address, `https://bryan-guner--practice-lab-notes-notes-web.us-east.modal.run`, is `NOTES_URL` (plus
  `/transcribe`) in `apps/worker/wrangler.toml` and in the app's Content Security Policy (`firebase.json`).
- **The models for each part off, or the version before them back**: [rollback](../../docs/rollback.md#notes-models).
- **Measure on Modal**: `cd services/transcription && ~/.local/bin/modal run app.py::bench --path song.wav
--instruments electric_bass,drums --gpu T4` (no ticket, no front door).
- **A test copy with its own secret**: `NOTES_SECRET_NAME=<a Modal secret with STEMS_SECRET, STEMS_ORIGINS and
NOTES_REPORT_URL> modal serve app.py`, then make a ticket with that secret's notes key (`notes_key` in `app.py`).
- **Off for everyone**: set `NOTES_MONTHLY_MAX = "0"` in `apps/worker/wrangler.toml` (or remove `NOTES_URL`) and
  deploy the Worker: its offer no longer has `notes`, the app no longer asks which instruments play, and songs are
  written the usual way. `~/.local/bin/modal app stop practice-lab-notes` stops the service itself.
- **Removing it entirely**: the above, then `modal volume delete practice-lab-notes-weights`, and in the code
  `services/transcription/`, `apps/worker/src/notes.ts` and its routes, `apps/web/src/sandbox/transcription/hosted-parts.ts`.
  The `parts` / `instruments` / `mediaParts` wire fields are all optional; a tool or app without them behaves as
  before.

## Running it on a developer's computer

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
browser's console: `localStorage.setItem("practice-lab:local-parts", "1")` and reload: Song Studio uses MuScriptor
on this computer instead of the service. About 13 s of work per minute of audio on an M-series Mac once loaded
(loading takes about 25 s).

### A model for each part (30 December 2026, never deployed)

Bryan: Auto uses one model for each part, chosen by ear on the Hozier song, and Song Studio's settings may choose another.
On Bryan's Mac only. It needs the environment above, Dettato's (`envs/dettato`), the specialists' (`scratch/split-specialists`
in the main checkout, as [tests/bench/specialists](../../tests/bench/specialists/README.md) set it up) and the
separation's ([services/stems](../stems/README.md)); nothing is downloaded. One command starts all of it:

```
services/transcription/trial.sh
```

| Part                       | Auto                                                                                                   | May be chosen instead                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Piano and keys             | Tsumugi (0.53 on real songs, Dettato 0.55)                                                             | Dettato, Transkun, MuScriptor             |
| Guitar                     | Dettato, checked by Tsumugi and the whole song where there is a singer                                 | Guitar-FL, Tsumugi, MuScriptor            |
| Tune and other instruments | Tsumugi (0.59, Dettato 0.60)                                                                           | Dettato, MuScriptor                       |
| Bass                       | Tsumugi (Bryan, 30 December, by ear; 0.83 on real songs, MuScriptor 0.78)                              | MuScriptor                                |
| Voice                      | MuScriptor on the whole song (0.69), and Dettato (0.54) when it hears no singer, as on the Hozier song | MuScriptor on the parts, Dettato, Tsumugi |
| Drums                      | Tsumugi (0.79, MuScriptor 0.76; it can shift the bar lines)                                            | MuScriptor, ADTOF                         |

- **A new measurement changes one line:** `AUTO` in `part_models.py` (and that model goes first in `CHOICES`, which
  `test_part_models.py` checks). `model_workers.py` loads a model the first time it is asked for. The beat is always MuScriptor's.
- **When one fails:** a chosen model is replaced by Auto's, and one of Auto's by MuScriptor; the answer's `fellBack` says which
  and Song Studio's status tells the musician. A choice no longer offered goes back to Auto, and Settings says so.
- **<http://127.0.0.1:8790/>** plays the recording and the ten likeliest of all the versions in step: press one and it changes at the
  same moment. The first is the likeliest and each after it changes one part, or two when those run out ([how they are picked, and the test](../../tests/bench/specialists/README.md#picking-ten));
  **Change one part yourself** makes any other, and **Listen to** plays one part alone. A song is written with every model the first
  time it is opened (some minutes) and kept in the main checkout's `scratch/song-studio-compare`; delete songs there.
- **In Song Studio** (`npm run dev`, then `localStorage` keys `practice-lab:local-parts` and `practice-lab:local-stems`
  set to `"1"`): Settings, **Who writes each part**, once a song is separated. The app offers what the server's `/health`
  lists (`choices`), so the live site shows nothing of it.
- **Time, a two-minute song:** 77 s for every version of a three-part song on a quiet Mac, each model run once a part.
- **Known:** when the splitter leaves an electric piano or organ out of the piano part, Dettato may write the keys
  worse than today. Not solved.

**For a release, only what its licence allows.** MuScriptor: yes, Kyutai's permission. Dettato (Apache-2.0): its author says
commercial use is fine. Tsumugi (MIT): not until its author answers. Transkun (MIT): an open question about its training music. The version for a
release and what it needs: [the plan](../../docs/plans/song-studio-transcription.md#release-a-model-for-each-part). Guitar-FL: its authors say further use may
need permission, asked on 20 December. ADTOF: no, CC BY-NC-SA 4.0. The research is
`docs/investigations/instrument-transcription-models.md` on `claude/awesome-goldberg-lc10sw`.
