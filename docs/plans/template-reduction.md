# Template reduction (10 December 2026)

Status: **done except Task 11.** Tasks 1–10 and 12 merged and went live on 11 December (`85a64405`). The finished steps, the checklist, and the notes from the work are in [the archive](../archive/archive-template-reduction.md). Do not redo them.

Task 11 can run on its own. It needs a strong model. An earlier plan for the same problem is [song-chord-map-robust.md](song-chord-map-robust.md); its steps 1–6 still apply.

## Notes Bryan may still want to change

From the work, not new tasks. The detail is in the archive.

- Chord Play-Along dropped **Chord sound** from the manifest so **scale** could be a setting. It is still on screen. Fine, or should another setting have given way?
- On a phone, Key Signatures' grand staff is drawn slightly smaller so the Read/Write switch fits. Say if the switch should move instead.
- The drone's instrument crossfade was not heard (tests are muted). Listen once for a seam about every 2.7 seconds.
- Random progressions: two patterns were added (I–vi–iii–IV and I–iii–ii–V) and two common ones now roll only where they fit. Say if the old four should stay.
- `lab.voicings` is no longer in any curated example. A template that shows it could join the list.

## Task 11: Transcribe by Ear gives a dependable chord chart

Model: **strong only.** This is research plus engineering. Don't give it to a cheap model.

What Bryan wants: record yourself playing (or open a recording), and get an accurate chord chart back, on recordings of a decent length, every time.

Today: Loop a Passage's **My recording** (Transcribe by Ear until 12 December 2026, now a mode of `templates/video-loop-practice.html`; see [round 3](template-reduction-3.md#task-1-loop-a-passage-done)) has **Find the chords**. It sends up to 90 seconds to `lab.media.transcribe` (Spotify's Basic Pitch, in a Web Worker in `apps/web/src/sandbox/`), then `lab.theory.chordTimeline` (`packages/sdk/src/chord-timeline.ts`) scores chord shapes on the notes and smooths with Viterbi.

Limits that are already decided:

- It runs **in the browser**. There is no audio server. No model over a few tens of MB (Bryan, 9 December: no multi-GB models in users' browsers): nothing in the hundreds of MB or GB.
- **Licence must allow a paid product.** Essentia.js is AGPL: don't use it without Bryan's OK. madmom's trained models are non-commercial: don't use them. Check the licence of the code **and** of the trained weights for anything you pick, and write both in the plan.
- The music engine fails soft: if analysis fails, the tool still works as a player and says why.

Steps:

1. **Research (write it up before coding)** in a new section at the end of `song-chord-map-robust.md`: the open-source chord recognisers and transcribers that could run in a browser (as ONNX or TF.js), with size, licence, published accuracy (MIREX-style weighted chord symbol recall on majmin and sevenths), and whether it handles solo guitar or piano recorded on a phone. Candidates to look at: Basic Pitch (what we have), the BTC chord transformer, crema's chord model, Chordino/NNLS-Chroma (algorithmic, check licence), autochord, ChordMini's models, Omnizart. Recommend one of: a small chord model run with onnxruntime-web, or a better feature front end (chroma + bass + beats) feeding our own `chordTimeline`. Say what "most accurate that fits our limits" is, with numbers.
2. **Build a test set first:** at least 12 short recordings with the chords written by hand (solo guitar strummed, fingerpicked, piano, guitar and voice; clean and phone-quality; one in a detuned tuning; 30 s to 5 min). Use recordings we may keep in the repo (make them with the app's own instruments via `lab.render`, plus Bryan's own if he gives some). Put them in `tests/fixtures/chords/` with a JSON answer file each.
3. **Measure today's accuracy** on the set (share of time with the right root and quality), in a script under `scripts/`. This is the baseline.
4. **Implement** the recommended approach behind `lab.media.transcribe` / `lab.theory.chordTimeline` so the template's code barely changes. Requirements:
   - Works on recordings up to **6 minutes**: analyse in windows with overlap, in the worker, with a progress bar and a Cancel button. Memory stays flat (don't hold the whole analysis in one array).
   - Beats found first; one chord per beat or half bar; changes land on beats.
   - Tuning offset estimated, so a guitar tuned a little flat still names the right chords.
   - Every failure has a plain message and a way forward: too quiet, too short (under 4 s), no clear chords, unsupported file, ran out of memory, cancelled. No spinner that never ends: a time limit with a message.
   - The result is a **chord chart**: bars in rows of four, a chord per bar or half bar, the key ("Key: G major, likely"), and tempo. "Copy chart" as text, and "Open in Chord Play-Along" (the chart text goes into its `progression` setting through `lab.openLink` or the way templates link to each other today).
   - Low-confidence spots show the two best guesses ("C or Am7?") instead of a blank.
5. **Record → chart in one go.** The tool's first screen offers "Record yourself" beside "Open a recording". After you stop recording, it finds the chords without another press.
6. **Measure again.** Ship only if accuracy on the set went up and every recording produced a chart. Put the before and after numbers in the plan doc.
7. Update the description, instructions, `seo.ts` page and `search-details.ts` so the tool's first promise is "play it, get the chords". Raise `version`.
8. e2e: a test that opens a fixture recording, finds the chords, and checks the chart has the right number of bars and at least 80% of the hand-written chords. A second that a 4-minute file finishes and can be cancelled.

Commit in steps (research; test set and baseline; engine; template; tests).

### Progress (16 December 2026, Claude, branch `worktree-agent-a1bd7ab383937c7da`)

- **Step 1, research:** done, in [song-chord-map-robust.md](song-chord-map-robust.md#research-chord-recognisers-that-could-run-in-the-browser-16-december-2026-task-11-step-1). Recommendation: our own chroma, bass, beat and key front end feeding `chordTimeline` (no download, no new dependency).
- **Step 2, test set:** 12 recordings in `tests/fixtures/chords/` (2.8 MB of MP3, mono 22 kHz 32 kbps), made with the app's own samples by `scripts/render-chord-fixtures.ts`: strummed steel and electric guitar, fingerpicked nylon guitar, piano chords and arpeggios, guitar and voice, piano and voice with two chords a bar; four of them phone-quality (band-limited, room, hiss, squashed), one tuned 35 cents flat; 35 s to 3 min 53 s. Each has a `.json` answer file: the chart, the tempo and the timed chords. No recordings of Bryan's yet; real phone recordings would be a better test (see below).
- **Step 3, baseline** (`npx tsx scripts/chord-accuracy.ts --engine basic-pitch`: Basic Pitch → `chordTimeline`, in 90 s passages as the tool allows): **majmin 85.6%, sevenths 83.0%** of the time (weighted by length), **12 of 12** recordings charted. Weak spots: the detuned guitar 15.2%, fingerpicking on a phone 57.7%, piano arpeggios on a phone 57.8%, fingerpicked nylon 76.8%, piano and voice in half bars 77.6%. Round 2 of the template reduction is a separate plan and is already in flight; don't mix this task into it.
