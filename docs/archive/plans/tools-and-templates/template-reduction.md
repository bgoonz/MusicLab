> Finished 16 December 2026. Moved from `docs/plans/`. Tasks 1–10 and 12 were already in [the archive](template-reduction-tasks-1-12.md); Task 11 shipped on main (`e6a4cf78`, `eaae554c`). Not a task list.

# Template reduction (10 December 2026)

Status: **done.** Tasks 1–10 and 12 merged and went live on 11 December (`85a64405`); the checklist is in [the archive](template-reduction-tasks-1-12.md). Task 11 shipped on 16 December (`e6a4cf78`, `eaae554c`): majmin 85.6% → 97.2% on the test set, 12 of 12 recordings charted. The research is in [song-chord-map-robust.md](../../../plans/songs-and-scores/song-chord-map-robust.md).

Limits, not tasks: the test set is the app's own samples, recording was not checked on a phone, and a sparse take can lock the tempo to double or half.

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

- **Step 1, research:** done, in [song-chord-map-robust.md](../../../plans/songs-and-scores/song-chord-map-robust.md#research-chord-recognisers-that-could-run-in-the-browser-16-december-2026-task-11-step-1). Recommendation: our own chroma, bass, beat and key front end feeding `chordTimeline` (no download, no new dependency).
- **Step 2, test set:** 12 recordings in `tests/fixtures/chords/` (2.8 MB of MP3, mono 22 kHz 32 kbps), made with the app's own samples by `scripts/render-chord-fixtures.ts`: strummed steel and electric guitar, fingerpicked nylon guitar, piano chords and arpeggios, guitar and voice, piano and voice with two chords a bar; four of them phone-quality (band-limited, room, hiss, squashed), one tuned 35 cents flat; 35 s to 3 min 53 s. Each has a `.json` answer file: the chart, the tempo and the timed chords. No recordings of Bryan's yet; real phone recordings would be a better test (see below).
- **Step 3, baseline** (`npx tsx scripts/chord-accuracy.ts --engine basic-pitch`: Basic Pitch → `chordTimeline`, in 90 s passages as the tool allows): **majmin 85.6%, sevenths 83.0%** of the time (weighted by length), **12 of 12** recordings charted. Weak spots: the detuned guitar 15.2%, fingerpicking on a phone 57.7%, piano arpeggios on a phone 57.8%, fingerpicked nylon 76.8%, piano and voice in half bars 77.6%.
- **Step 4, engine:** `lab.media.analyze` (the app's worker: `apps/web/src/sandbox/chord-features.ts`, `chord-worker.ts`, `chord-analysis.ts`) gives tuning, tempo, beats and per-beat treble and bass pitch classes for up to 6 minutes, with progress, Cancel and a 2-minute limit; `lab.theory.chordTimeline(analysis)` and `lab.theory.chordChart(analysis)` (`packages/sdk/src/chord-beats.ts`) name a chord a beat with a key prior and changes on the bar or half bar, keeping the runner-up where unsure. Host↔sandbox only grew: `media.analyze`, an `analysis` progress event, init's `mediaAnalyze`, the media offer's `record` and state's `recorded`. The 1.0 iPhone app doesn't say `mediaAnalyze`, so it is never asked, and the template falls back to the 90-second Basic Pitch chart there.
- **Steps 5 and 7, template:** Loop a Passage v7. My recording's first screen has **Record yourself** (the app's player records the microphone) beside **Open a recording**; after Stop the chords come by themselves. The chart: bars in rows of four, a chord a bar or two, "Key: C major" (", likely" when unsure) and tempo, "C or Am7?" where unsure (a tap picks), Copy chart, and Open in Chord Play-Along (the chart, up to its 200-character `progression`, and the tempo, through `lab.openTool`; `open-template.ts` now lets this template open that one). Failures say what to do and add "The player still works." Description, instructions, `seo.ts` and `search-details.ts` lead with "Play it, get the chords".
- **Step 6, measured again** (`npx tsx scripts/chord-accuracy.ts --engine both`): **majmin 85.6% → 97.2%, sevenths 83.0% → 95.1%**, every recording charted (12 of 12) before and after. Per recording after: 97.6, 99.2, 98.7, 99.3, 98.7, 99.6, 97.8, 99.2, 97.7 (detuned, was 15.2), 97.3, 82.9 (piano and voice in half bars, was 77.6), 97.5. Analysis takes 0.3–2 s a recording in Node (the 4-minute one 2 s); Basic Pitch took 21–140 s. The charts have the written number of bars on 11 of 12 (the fingerpicked phone one gets one more bar for its last chord ringing) and the tempo within 1 BPM.
- **Step 8, e2e:** `tests/e2e/chord-chart.spec.ts`: the strummed fixture gives 16 bars, at least 80% of the written chords, C major and 96 BPM; the 3 min 53 s song can be cancelled and then finishes with its 96 bars.
- **Not done or uncertain:** the test set is synthetic (the app's samples, rendered); real phone recordings of Bryan playing would be the honest test, and the numbers above are likely higher than real-world ones. Recording yourself was checked by code and unit tests only, not on a phone with a real microphone (MediaRecorder: webm in Chrome, mp4 in Safari). Two chords a bar with a sung line is the weakest case (83%). The tempo can lock to double or half on sparse playing; the chart then has twice or half the bars. Rounds 2 and 3 have since shipped.
