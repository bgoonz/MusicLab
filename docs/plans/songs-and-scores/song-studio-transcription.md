# Song Studio transcription for practice

**Status, checked 29 December 2026: partly built.** The research and order of work for Song Studio. What is live now is the
[feature doc](../../features/tools/song-studio.md): MuScriptor writes the instruments a musician names (20 December), separation is
BS-RoFormer in seven parts and free with daily limits (21 December), and a separated song is written part by part. **Left:**
the Beat This! measurement ([E30](../../human-tasks.md#e30)), the one-guitar experiment ([E31](../../human-tasks.md#e31)), fixing a
single chord by hand, and a marker that follows the song on the lead sheet and full score. **Measured 30 December:** a
different note model for each separated part beats today's way ([results](../../../tests/bench/specialists/README.md)); **Decided the
same day (Bryan):** Auto uses one model for each part, chosen by ear, and Song Studio's settings may choose another; only
models whose licence allows it go live. It runs on Bryan's Mac only, for him to compare by ear ([how](../../../services/transcription/README.md#a-model-for-each-part-30-december-2026-never-deployed)).

*As written on 19 December:* proposed, no implementation or spending approved. Start with a local comparison and a
playable eight-bar passage. Decide on each model only after listening to the resulting written parts.
This plan covers Song Lab, now called Song Studio. Baseline reviewed at `eaa4a272`.

See also [Sheet music and practice ideas from Aria](aria-sheet-music.md) for the order of UI changes, chord corrections and note editing trials.

## Decision in brief

**Keep opening, recording, slowing down, looping, correcting and exporting free.** Start with the audio
already on the device. Give the player something useful immediately, even when all we can confidently
write is a chord chart. The first release should add **zero recurring transcription cost** and need
neither an account nor a new model download. Preserve today's separately requested stem service and
its existing limits. Never include a new GPU job in a free separation.

Build for a musician who wants to loop eight bars at 60%, hear the recording, check what the page says,
mute their part if available, play along and take the right chart or part away. Measure **time to that
first usable loop**, including corrections. A quick page that teaches the wrong rhythm is a failure.

| Priority | Decision | When to stop |
| --- | --- | --- |
| 1 | Fix what survives from performance to page, loop and export. Keep one instrument together. | Ship this alone if it solves the practice problem for the tested material. |
| 2 | Test Dettato on whole mixes offline early. In parallel with that research, compare one small local rhythm or pitch improvement at a time. | Keep a candidate out of the app if it cannot improve readable parts on real recordings. |
| 3 | Try optional, cached instrument models where the current model still fails. Use isolated parts selectively. | Offer only the winning route for each task. Keep the simpler route for weak devices. |
| 4 | Only if the best local path still fails, compare a paid enhancement for a selected passage. | If improvement, rights, bounded cost or reliable delivery cannot be demonstrated, leave it off. |

The musician chooses a musical task. The app chooses the engine. There is no reason to run every model,
introduce a universal upload, replace the player or put MusicXML behind a subscription.

[Current evidence](#evidence-and-its-limits) · [What to keep](#keep-change-and-defer) ·
[Design](#how-the-pieces-fit) · [Performance budgets](#weight-and-responsiveness) ·
[Cost controls](#money-and-privacy) · [Delivery order](#delivery-order-and-acceptance-tests)

## Evidence and its limits

### What works now

The [current feature description](../../features/tools/song-studio.md), [score experiment](../../archive/plans/songs-and-scores/song-studio-3.md)
and [six-model investigation](../../proposals/tools/note-models.md) measure different things. These are existing
results. The two small timing probes below are new. None estimates accuracy for arbitrary recordings.

| Evidence | What it supports | What remains unknown |
| --- | --- | --- |
| 36 rendered tunes and short pieces. Single-line pitch about 96% correct, exact written notes 53% on precise and 59% on humanized performances | Keep the existing single-line decoder as the control. Investigate meter, placement and length. | These are rendered performances. Real breath, vibrato, room noise and articulations may change the result. |
| 16 chord fixtures. Complete name correct 90.7% of the time | Keep the fast, deterministic chart. Replacing it wholesale risks losing extensions already recognized. | Performance on dense jazz, rootless voicings, slash chords, moving bass and anticipations. |
| Four rendered band scores. Mean over attempted lines 18% on open, 32% with timing fixes, 66% with ideal parts including drums. Even then melody 38%, bass 77%, drums 84%. | Timing and independent parts can help. The weak melody remains a problem. | The attempted parts differ across conditions. The bench omits many instruments. Isolated source tracks give no measure of real separator quality. |
| Eight synthetic mixes. FiloBass on actual Demucs bass output scored 0.74 onset F1 against Basic Pitch's 0.32. Whole-mix transcription sometimes beat transcribing separated tracks. | A targeted bass comparison is justified. | The metric ignores note ends, notation and readability. No reason to generalize to every stem. |
| One 36 s clean guitar take. GAPS gave 11 wrong pitches versus 34 with Basic Pitch, but retained 40 of 44 known chord tones versus 42. | Test the tradeoff between clutter and lost voicing tones. | One performance without reference onset times cannot establish rhythmic accuracy. |

**Two controlled checks at the score boundary.** I supplied exact note events to `songScore` and
inspected `toMidiTracks`. No microphone, separator or pitch model was involved.

1. At 120 BPM in 4/4, play MIDI 43, 52, 58 and 62 together for 180 ms on each beat. Auto makes
   Melody and Bass. One instrument playing chords emits **one attack instead of four**. Piano preserves
   all four. A syncopated pattern at 0, 0.75, 1.25 and 1.5 s also collapses to one attack in chord mode.
   Keeping the current reduction as an optional summary makes sense. The performance needs another path.
2. Across 16 beats at 120 BPM, play on the beat and 333 ms later. The score correctly identifies swing.
   MIDI track events place the second attack at 250 ms, **83 ms early**, before any synth or file player
   intervenes. Writing even eighths with a swing mark is appropriate. A performance export must retain
   those 333 ms attacks.

These are reproducible examples of information loss, not estimates of its frequency. Repeat them
through the actual MIDI writer and an independent reader in phase 1.

### What changes the recommendation

- [Musicians using Dettato](https://news.ycombinator.com/item?id=50526023) describe convincing complex
  mixes, alongside bass moving into guitar and pure piano turning into several instruments.
  [The project](https://github.com/kobimusic/dettato) separates note detection, repair, instrument
  assignment and percussion. That makes it a good first full-mix experiment. Its open output is timed
  performance MIDI. The hosted micro version with beat alignment is a different comparison.
- With [Klangio on Blue Monk](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review)
  a reviewer found a one-beat displacement partway through the solo. In a
  [Songscription test](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review)
  the solo guitar part was playable but two beats out. A single global BPM or initial bar adjustment cannot
  repair a later slip. Give players a local timing correction.
- [Jazz musicians](https://www.reddit.com/r/Jazz/comments/rn58pj/whats_a_good_app_to_use_for_solo_transcription/)
  value synchronized notation, slow playback and looping together.
  [Bass players](https://www.reddit.com/r/Bass/comments/1mpehfp/psa_logic_is_the_best_music_practice_aid_to_learn/)
  describe learning with bass and drums, then muting bass. These reports guide the workflow. They do
  not validate model accuracy. Independent listening evidence for SwingScribe and Tsumugi is still thin.

## Keep, change and defer

| Existing component | Keep | Change first |
| --- | --- | --- |
| [Song Studio](../../../templates/song-studio.html) | Open or record in one action, show chords early, a single player, three views, Fix timing, saved choices. | Separate the source description from the desired page. Stop a late analysis or cached separation from changing an active practice session. |
| [Media decoding](../../../apps/web/src/sandbox/transcription/media-transcribe.ts), [worker](../../../apps/web/src/sandbox/transcription/transcribe-worker.ts), [line decoder](../../../apps/web/src/sandbox/transcription/note-lines.ts) | Host owns audio, shared decode, worker on demand, bounded chunks, polyphonic notes and Viterbi single-line alternatives. | Retain original events. Request only the work needed. Keep raw samples and model tensors out of templates. |
| [Chord analysis](../../../packages/sdk/src/recordings/chord-beats.ts) and [names](../../../packages/sdk/src/chords/chord-names.ts) | Whole-mix pitch classes by range, spelling and extended chord vocabulary. | Give a chord change a measured time separate from its printed location. Add a single-chord correction. |
| [Rhythm](../../../packages/sdk/src/song/rhythm/rhythm.ts), [score](../../../packages/sdk/src/song/score.ts), [reduction](../../../packages/sdk/src/song/rhythm/reduce.ts) | Existing competing pulse and subdivision hypotheses, meter, pickup, drift, swing and `timeOf`. | Preserve attacks before joining or reducing. Stop assuming a fixed 45 ms cluster, half-bar harmony or one swing ratio covers all performances. |
| [MusicXML and track conversion](../../../packages/sdk/src/song/musicxml.ts), [MIDI writer](../../../packages/sdk/src/score/midi-file.ts) | Existing output formats, printable charts, 480 PPQ MIDI and 12 ticks per written quarter where adequate. | The meter is written now. Add performance tempo changes, preserve offbeats and independent voices. Current Song Studio MIDI call omits meter and the writer defaults to 4/4. |
| [Stem playback and cache](../../../apps/web/src/sandbox/media/stems/stems.ts), [ticketing](../../../apps/worker/src/song-studio/stems.ts) | Solo and mute, private reuse, explicit request, price check, quotas and settlement. | Decouple listening to a stem from replacing the score. New paid work, if justified, gets its own quote and budget. |

**Defer** a new full-score editor, live multitrack microphone transcription, six-way separation by
default, automatic fingering, an LLM on every song, a new subscription system and a catalog of model
choices. Where a player already has MIDI, MusicXML or original stems, align those sources before
trying to reconstruct them from stereo. Treat general score import as a separate follow-up if needed.

## How the pieces fit

### 1. Open once and choose the part

Keep the upload and microphone flow. No questionnaire. Show one compact, editable source hint near
**Written as** with Auto, One line, Guitar, Piano, Bass, Drums and Band. Retain a generic chord
instrument choice. Use the current Chords, Lead sheet and Full score views to specify the page.
A player can choose **Bass in a band** via Instruments without claiming the recording is solo bass.
Recording yourself does not imply one source. A phone can record a whole rehearsal.

Open on the last explicitly chosen view for that recording, otherwise show the chart while notes load.
If the user starts playing, editing or scrolling, announce new results without moving the page. Where
only melody and bass are inferred, describe the result as a reduction and name which parts are present.
Use **Uncertain** or a rest for insufficient evidence. Never invent backing parts. Allow the user
to select any short passage before analysis finishes, including one beyond the first six minutes.

| Input or intent | First pass | When another pass is useful |
| --- | --- | --- |
| Clean single line, voice, horn, humming | Original audio. Existing solo decoder. Test YIN plus attack evidence or SwiftF0. | Only when octave jumps, breaths or held notes fail. Keep vibrato and slides inside one note unless a new attack supports a split. |
| Solo guitar, even fingerstyle or percussive | Keep low and high notes on one instrument. Identify repeated strums, partial strums, muted strokes, independent thumb notes and runs. | Test GAPS or Tsumugi on the original. Multiple voices can share a guitar. Never label a thumb note as a separate bassist. |
| Solo piano | Whole recording, current piano layout. Distinguish key release from pedal resonance. | Compare Transkun with Kong on piano. Test hand crossings and repeated keys. No bass or percussion tracks inferred. |
| Bass alone or isolated kit | One bass line or drum hits only. | Test low E and B separately. A pitch tracker with a 46.875 Hz lower limit misses both fundamentals. For drums label only supported classes. |
| Voice plus guitar, two guitars, piano plus bass | Whole mix for pulse and harmony. Keep uncertain voices together initially. | Try a vocal or bass stem if the requested line is obscured. For original multitracks use synchronized sources directly. |
| Rock, jazz group, orchestral or live recording | Whole mix for form, pulse and harmony. Test direct multitrack notes. | Separate only for requested listening or a demonstrably better part. Use a clear rhythm section as extra timing evidence. A mixed “other” track is not an isolated guitar. |
| Noisy, distorted, very dense or free time | Keep audio playable. Offer a smaller range, pitch contour, chord candidates or time-based loops. | If meter is ambiguous, let the player supply two bar starts. Don't force a metered chart onto a cadenza. |

**Source selection rules, in order**

1. An explicit single instrument wins over all guesses, survives reopen and blocks automatic split parts,
   including from already cached stems. If the player changes a band to solo, rebuild from original
   notes. Changing the staff labels on a partial result cannot recover missing notes.
2. In Auto, consider independent note movements, attacks, timbre and repetition across multiple phrases.
   A low register, a picked transient or the mere presence of a bass stem is weak evidence. Quiet vocal
   and drum tracks alone cannot distinguish a duet from one guitar. Today's post-separation 3% level
   check is useful for disabling empty playback buttons, insufficient as the sole classification rule.
3. If uncertain, keep one editable group, show the chart and offer a one-tap correction. Do not pay
   to classify. If separation is requested for listening, let the player solo immediately without
   waiting for another score. Keep the original score available.
4. Align candidate parts to the original time axis, checking encoding delay, drift, duration and
   overlap. Reject a candidate that cannot be aligned. Compare phrase continuity, attack evidence in
   the original, register, rests and duplicate notes shared across stems. Prefer the existing part on
   a tie. Audition a disputed change over the same loop before replacing it. Never concatenate every
   detection or score by loudness alone. Validate these rules on withheld examples before auto-selecting.

### 2. Preserve performance information through the entire pipeline

Use three small representations, with player corrections stored separately. Keep new internals private
until an actual second consumer needs them. Extend [the protocol](../../../packages/protocol/src/media/transcribe.ts)
additively. Older phones, saved templates and tools must still receive today's valid result.

| Representation | Minimum contents | Recompute when |
| --- | --- | --- |
| Performance | Stable event ID, start and end in source seconds, pitch or drum, attack strength, source, optional part candidates and confidence. Preserve independent ends and repeated attacks. | New audio, range, source or engine. Never for key, tempo, display or loop changes. |
| Timing | Ordered anchors with source seconds, musical positions, meter, pickup, local feel, locks and uncertainty. Share one forward and inverse map. | A corrected beat, meter or source of rhythm evidence. Refit between locked anchors. |
| Written page | References to source events, rational musical positions, rests, ties, voices, harmony, sections and display key. Keep current ticks where representable. | Timing, corrections or view changes. Re-render only affected measures when possible. |

Start with pure conversions next to [the SDK score types](../../../packages/sdk/src/song/types.ts).
Keep the original note list before joining. Keep seconds absolute even when analysis starts halfway into
a song, add the range offset once, trim context at boundaries and deduplicate overlapped windows.
When a user changes key, store sounding pitches once and derive transposed display, capo and playback
from those. Avoid double transposition for B♭ and E♭ instruments. Leave transposing-part export
unsupported until verified.

**Save work without building another library.** Start with only the source lock and timing anchors.
Keep heavy analysis in a host worker, pure score conversions in the SDK and user controls in the
template. Capability checks must hide unsupported options cleanly. A selected range and a generation
number travel with every request so a late reply cannot replace a newer song or edit. Validate
event counts, finite timestamps, bounds and sorted order at the host boundary. Never pass through
arbitrary model-supplied markup. For a vendor pilot, validate and normalize any MusicXML offline
before considering an importer. Prefer bounded event data for production.

**Corrections survive model changes.** Store changed pitches, attacks, chord names, source locks and
anchors as small edits against source time and source identity. Use undo and reset by scope. Retain
existing tempo, meter, shift and title data. Current saved settings remember 40 songs by name and length.
Avoid using that alone for reusable paid results or personal corrections. Bind new local data to an opaque
host-owned content identifier, range, channel, engine and settings version. Keep identifiers off the
network. Migrate only unambiguous matches. If a corrected event cannot be matched, keep the prior page
and ask the user to review the conflict. Never silently discard an edit or attach it to another take.

### 3. Get the rhythm right

1. **Find attacks independently of pitch.** Measure short increases in spectral energy in several
   frequency bands. Combine with model onset strength and the existing loudness evidence. A fresh
   attack on a ringing chord matters even when no pitch changes. Group strings using attack shape,
   pitch order, tempo and surrounding repeats. Preserve each string's onset underneath a grouped strum.
   Distinguish a brushed chord from an arpeggio, flam, grace note or repeated sixteenth.
2. **Find the pulse from the original.** Compare existing beats against an optional
   [Beat This!](https://github.com/CPJKU/beat_this) proposal. Use reliable nearby transients to refine
   them without dragging every beat onto a syncopation. Compare half and double tempo, 3/4 and 6/8,
   pickups, missing beats and downbeat phase using the existing whole-phrase scoring. Weaken the
   kick-on-one and snare-on-two assumptions for brushes, funk and Latin music.
3. **Separate expressive delay from tempo.** Fit a smooth, increasing beat map with local changes.
   Estimate the offbeat fraction over repeated pairs and the soloist's delay relative to the band.
   Fall back to the simpler feel when evidence is sparse. Compare straight, swung, compound, true
   triplets and sixteenths across phrases. Preserve triplets within swing. A held note across a
   bar line gets a tie, a breath gets a rest. Do not move the whole band when the soloist lays back.
   [SwingScribe](https://github.com/elkayem/swingscribe) and
   [measured swing ratios](https://acoustics.org/pressroom/httpdocs/137th/friberg.html) give useful guidance.
4. **Make fixes local.** Keep tap, half and double tempo. Add a movable “Beat one here” at the playhead,
   an optional next bar anchor and a straight/swing override for the selected passage. Preview a count
   against the recording on demand. Respect speed and pickup. A correction at bar 17 should not move
   bars 1–16. If two anchors contradict the meter, show the conflict and allow undo. Support sections
   with different meters only after the page, player and exporters support them together.
   **Open point (30 December):** one marked bar now moves only the bar lines (`knownGrid` in `rhythm.ts`), so it
   can no longer correct a misread meter. On real guitar with simulated taps and one true bar marked
   (`tests/bench/guitarset/errors.ts`, mean page F1 before → after): exact notes, chords 84.0 → 86.5, solos
   59.9 → 61.2; Basic Pitch notes, chords 67.1 → 65.8, solos 60.8 → 59.1. A single mark could correct a meter
   that was clearly misread, as long as the tempo stays the tapped one. Leaving the meter free whenever the
   beats divide the same way was tried: Basic Pitch 67.1 and 59.1, exact notes 84.2 and 60.5, and a mark can
   then still turn 4/4 into 2/4. Not started.
5. **Use the same timing everywhere.** Source seconds govern playback position, loop boundaries and
   stored edits. Map score ticks to seconds with local tempo. Use the event mapping for swung and
   strummed onsets because one printed position can represent several actual starts. Schedule from
   an absolute audio clock and scale elapsed time once by speed. On seek, stop, speed change, source
   switch or new loop, cancel queued notes and stale loads. Sustain notes crossing a loop start, cut
   releases safely at its end, preserve the same passage after a timing fix and follow the active bar
   on the lead sheet and score. Keep the recording playable if instrument samples fail to load.

### 4. Write something worth practicing

- **Guitar.** Preserve the current held-chord reduction as a simple chart. For the part, show chord
  symbols once per change and rhythm slashes or grouped notes at each real attack. Retain rests, hits
  before beat one and single-note fills. Only show an up/down direction with evidence. Test two voices
  before claiming a faithful fingerstyle score. Today's one-voice staff normalization can shorten a
  held bass note at the next treble attack.
- **Jazz harmony.** Compare bass movement, middle voices and chord changes across repeated sections.
  G–B♭–D–E may be Gm6, Em7♭5 or a rootless C9. Offer ranked alternatives and let one tap override
  a span. Preserve the exact pitches underneath. Keep passing melody tones from becoming permanent
  extensions. Let an anticipated chord sound before the bar even when the simplified chart places it
  on beat one. Retain slash bass in playback and export. Never overwrite a varied repeat automatically.
- **Piano and bands.** Keep independent durations, rests and overlapping voices until engraving. For
  a reliable partial result, list the parts covered. A melody plus bass sketch should not promise every
  instrument. If the note density exceeds a format limit, offer a smaller range or selected part.
- **Exports.** Keep PDF and MusicXML tied to the selected written page, with correct meter, pickup,
  ties, triplets, swing text, chord degrees and bass. Retain **Written MIDI** at score positions. Add
  **Performance MIDI** only when verified, using original attack and end times, dynamics, a tempo
  track derived from beat intervals, a nonnegative pickup offset and a consistent origin for all tracks.
  Round absolute positions at 480 PPQ. Check cumulative drift. Support playback of the draft from the
  same timed events. Never change exported tempo merely because the player practiced at half speed.
  The current writer allows 15 tracks and 50,000 events counted as notes. Report limits before export.

## Model trials and performance budgets

Try each model outside the application first on the same audio and compare the resulting pages blindly.
Fix the timing interpretation during a note-model comparison, then swap only the timing source, then
evaluate end to end. Log exact checkpoints, hashes, runtime, preprocessing, alignment offsets, devices
and failure cases. Code, weights, dependencies and training-data terms need separate review before
distribution or hosting. A conversion does not grant new rights.

| Trial order | Compare | Adoption constraint |
| --- | --- | --- |
| First full-band experiment | [Dettato](https://github.com/kobimusic/dettato) direct on the mix versus current reduction. Compare pitched notes alone, then repair, grouping and drums. | Evaluate actual part assignment, rests and written scores. Apache-2.0 per author. [Four ONNX stages](https://huggingface.co/fpp-ableton/dettato-onnx) total about 182 MB with one transcriber variant. [Browser transcriber](https://huggingface.co/wesleiwpa/dettato-transcriber-onnx) alone omits the other stages. Keep full system off the default browser path. |
| First local improvements | Existing rhythm versus [Beat This! Small](https://huggingface.co/nilsbc/beat-this-onnx/tree/main). Existing line decoder versus [SwiftF0](https://github.com/lars76/swift-f0) plus attacks and existing [YIN](../../../packages/sdk/src/input/pitch.ts). | About 10.6 MB plus optional 4.47 MB preprocessing graph for beats. SwiftF0 has 14,386 parameters, but an inference runtime could dominate its download. Check a JS-only solution first. |
| Instrument-specific | [GAPS and FiloBass](https://huggingface.co/xavriley/midi-transcription-models), [Tsumugi](https://github.com/anime-song/tsumugi) guitar and bass, [Transkun](https://github.com/manh9011/TranskunWeb) against Kong on real piano. | Test one specialist per failure. About 100 MB for [converted GAPS](https://huggingface.co/baroned/musicnote-ondevice-models) and 60 MB for Transkun. Large desktop experiments only initially. Exclude Tsumugi's optional noncommercial SheetSage2 path. |
| Only if harmony or isolation remains weak | [ChordMini](https://huggingface.co/musetric/chordmini-onnx) with its required spectral front end, [SCNet](https://huggingface.co/square-zero-labs/scnet) on short passages versus four-stem Demucs. | A 12.9 MB SCNet file says little about memory, battery or quality. Judge separation for listening and transcription separately. Never install another engine just for an occasional tie. |

Borrow the idea of rendering and checking a disputed phrase from Tsumugi. Compare attacks and harmonic
content against source audio only on that short range. Different synthesizer timbres make sample-by-sample
matching unreliable. Keep this offline unless it makes audible improvements for little extra work.
Use [MuScriptor](https://github.com/muscriptor/muscriptor) and
[SheetSage2](https://huggingface.co/m-a-p/SheetSage2) as references subject to terms. Their published
noncommercial weights rule them out of this proposed commercial path without separate permission.
Skip OpenRouter in the first releases. Deterministic candidate selection is cheaper, repeatable and private.
Consider text-only ranking of existing alternatives later only if a blinded comparison justifies it.

### Weight and responsiveness

**Measured locally.** The existing Basic Pitch binary and JSON total 993,140 bytes. One existing web
build's transcription worker was 1,813,781 bytes. Separately gzipped at level 9 these three files total
711,972 bytes. This is a file-size check, not a live transfer, cache or RAM measurement. Verify the
release bundle and actual network waterfall before and after each change.

**Calculated memory floor.** Six minutes of mono 22,050 Hz float audio is 31.75 MB. Two dense
88-pitch arrays at 86 frames/s add about 21.8 MB. One decoded stereo 48 kHz float recording of that
length would be another 138.24 MB if retained. These estimates exclude tensor workspaces, GPU copies,
browser media buffers, output, notation and app memory. Today's whole-file decode can happen before a
range is sliced. Selecting 20 seconds alone does not bound the decode cost.

**Proposed release limits**, to validate on hardware before accepting a new dependency.

- **App shell:** zero new model, runtime, font or worker fetches outside Song Studio. No new synchronous
  dependency or model in the service worker precache or native bundle. Compare compressed chunks and
  cold launch on unrelated practice links. Aim for zero added shared bytes. Investigate any increase.
- **Default Studio:** no new automatic model downloads. Keep extra compressed application code below
  30 KB on the initial Studio path. First chart and first playable audio p95 should regress by at most
  10% against the same-device baseline. Never wait for transcription to play audio.
- **Optional engine:** propose a 20 MB total incremental transfer ceiling for a small enhancement,
  including WASM, glue, preprocessing and weights. Show the actual size and seek an explicit download
  above it. Do not ship a 60–180 MB desktop package to phones automatically. Avoid loading TensorFlow.js
  and ONNX simultaneously. Compare the entire cold and warm experience with the current worker.
- **Runtime:** one intensive job per device, bounded windows with context, transferable buffers, discard
  obsolete work on cancel or new audio. Prioritize the loop, pause background inference if playback
  stutters. Target UI response within 100 ms and cancellation feedback within 250 ms. Reject audible
  dropouts, ongoing memory growth across ten open/close cycles or tab reloads under the test workload.
  Reject more than 25% additional peak memory for the default route. Check OS memory as well as JS heap.
- **Fallback:** feature-test worker initialization, actual inference and output shape. Try a validated
  single-thread WASM path if WebGPU fails. No site-wide cross-origin policy changes just for threads.
  On memory pressure, unavailable assets, denied storage, offline use or unsupported codecs, keep the
  last good result, fall back to the current local route or audio only. Never fall through to an upload.
- **Cache:** self-host approved versioned assets on existing permitted origins. Verify size and integrity,
  cache on demand, evict optional weights before user data and offer removal. Reuse compact results,
  never raw tensors. Keep edits separate from recomputable caches. Check storage quota before promising
  offline reuse. Test private browsing and native app updates.
- **Limits:** retain the 150 MiB local file check, 90 s / 3,000-note ordinary request and 360 s / 12,000-note
  song limits initially. Label the covered range and truncation explicitly. Longer excerpts require a
  bounded decoder or a safe refusal. Test exact window boundaries, trailing silence and sustained endings.

## Release: a model for each part

**31 December 2026.** Bryan first prepared this without Tsumugi, then decided on the full Auto mix, Tsumugi included (typed to another chat, about 00:56): built on
`claude/dettato-notes`, switched off for everyone until he has tried it. On the cost, asked "Go on with the Auto mix at about 7 cents for a full song?", he answered "Go on"
(31 December, about 03:48), with 200 songs a month and 20 a day. **His go-ahead to put it live, the paid service included: 31 December, about noon** ("I give my go ahead", on a voice call, told that it waited for his try and his yes).

### Which models, and why each may be used

Auto as Bryan chose it by ear (`AUTO` in `services/transcription/part_models.py`): Tsumugi for keys, tune and bass, Dettato for the guitar, MuScriptor on the whole song for the
voice, with Dettato's voice when MuScriptor hears no singer. The drums are MuScriptor's, by our tests (below). If a model fails, is late (4 minutes) or doesn't start, MuScriptor writes its parts.

| Model | Terms | Conditions we keep |
| --- | --- | --- |
| MuScriptor | CC BY-NC 4.0, and Kyutai's permission of 20 December | The credit beside the notes |
| Dettato | Apache-2.0; its author said yes to free features (Bryan, 31 December) | **These notes stay free.** A credit and a link on the site. Its instrument-naming stage, trained partly on non-commercial sets, isn't used |
| Tsumugi | MIT; Bryan accepts it without asking its maker, who names [some non-commercial sets](https://github.com/anime-song/tsumugi/issues/1) among what it learned from | Its copyright and licence notice, in `apps/web/public/licences.txt` |

The credits (About, Sound credits, and beside "Notes by") show once the Worker says `NOTES_PARTS`.

### What was checked first

1. **Tsumugi's drums on a written page: worse than today's.** On the four short band scores, notes written exactly right are 60 % with MuScriptor's drums and 44 % with Tsumugi's, and right bar
   lines 99 % and 73 %. On 11 real songs the real drum hits sit on the page's grid at 0.87 and 0.81. As hits alone they are about equal or better (real songs 0.79 against 0.77, the four
   scores 0.69 against 0.84). Bryan chose Tsumugi's by ear before he had these numbers together; his rule is that Auto follows our tests,
   so **the drums are MuScriptor's since 31 December**. On the Hozier song that can write the page at twice the beat (124, not 62). Back to Tsumugi's: one line of `AUTO`, the order in `CHOICES`, and a deploy of the service.
2. **Dettato without its naming stage: nothing lost on a guitar or a voice** by the saved answers: the stage only names the notes, and drops one written twice (47 of 22,252). Without it, notes
   can't be filed from the leftover sound, which Auto does only for a song with no "other instruments" ticked. On songs that do have a tune, those notes took the keys from
   0.53 to 0.61 (7 real) and 0.48 to 0.65 (5 rendered, one song's doing); no bench song shows the real case. The service leaves them out.
   Run on Modal on the 5-minute song, it wrote the guitar and the voice as the whole Dettato did on the Mac (note F1 between them 1.00).
   On the Mac, on seven 75-second clips of real songs: the three voices are the same note for note, the four guitars 0.99 to 1.00, and against the true notes the guitars score the same or up to 0.004 better.
3. **MuScriptor's beat: 2.5 s**, on either song. Its voice from the whole 5-minute song is what takes long: 118 s, and it heard no singer there.

### The timed run (31 December, `bench --six`, T4)

| Song | Work | With a cold start | Notes against the Mac's |
| --- | --- | --- | --- |
| 2 minutes: keys, bass, drums | 37.5 s | 141.5 s | 1.00 on every part |
| 5 minutes, every part | about 122 s, at once: MuScriptor 121, Dettato's guitar 79 and voice 72, Tsumugi's four 42 | 230.7 s | 1.00 on every part |
| 5 minutes, every part, **the drums by MuScriptor** (as released) | 145.7 s: MuScriptor's voice 118 and drums 26, the others beside it | 189.5 s | 786 drum hits, no part fell back |
| 2 minutes, Tsumugi left out | 35.8 s | 137.3 s | MuScriptor wrote all three parts, and `fellBack` says so |

The cold start was about 100 s, against 14 s for MuScriptor alone on 20 December; it was each image's first day, so it may shorten. Not tried on Modal: stopping Dettato's voice
when a singer is heard. Billed for the three: 7.2, 2.2 and 0.9 cents, starts included.

### From the song to the score (31 December, on this Mac, nothing on Modal)

- **In the suite:** "A model for each part on the app's service" in `song-studio.spec.ts` (needs `E2E_FREE_API=https://free.test`): a song with its six parts, the offer with `parts`, a
  stand-in service that reads which channel each part came in, and every staff's notes on the finished score. Then Tsumugi fails on two parts: MuScriptor's notes are there and the page says so.
- **Once with the real models:** a minute of the Hozier song through the app, the service's own code (`app.py`, with a stand-in for Modal) and all three models. Voice 80 notes, guitar 236,
  keys 111, bass 96, drums: each staff has as many notes as its model wrote. With Tsumugi left out, MuScriptor wrote keys, bass and drums. The files are in `scratch/split-specialists/real-door`.
- **Faults it found, fixed:** the credit to Dettato and Tsumugi never reached Song Studio (the sandbox didn't pass it on; now also with a late offer), "Written down by MuScriptor" stood under a score it hadn't
  written alone, and a failed model went unsaid on the live path. **So the sandbox goes out too.**

### Cost and wait

- **A 5-minute song with every part: 7.2 cents, billed (8.1 with MuScriptor's drums, as released). A 2-minute one with keys, bass and drums: 2.2 cents**, against 0.9 with MuScriptor alone. Live, about 0.5 comes on top: MuScriptor's machine
  waits 30 s for the next song. Bryan first approved 3 to 4 cents, which was Dettato's and Tsumugi's work alone, then this (31 December).
- The 5-minute song had no singer that MuScriptor heard, so Dettato's voice ran to its end: the dear case. With one it is stopped early, up to about 1.2 cents less.
- All machines start together, so the wait is the longest of them, about 2 minutes instead of 5. Bryan asked for Dettato's voice to run beside its guitar; it is stopped as soon as MuScriptor hears a
  singer, which saves up to a cent. Starting it only when no singer is heard would save it always and make those songs about 90 s slower.
- **The monthly budget isn't raised.** With `NOTES_PARTS` on, every song counts as `NOTES_PARTS_COST` (11, in `apps/worker/src/settings.ts`): **181 songs a month and 18 a day for everyone**, instead of
  2,000 and 200. With MuScriptor's drums, as released, the 5-minute song was billed 8.1 cents (`ap-Um4YGH37psikKE4XHGQFwB`). The longest song allowed (6.5 minutes, every part, no singer) is then about
  10.7 cents, worked out from that bill with MuScriptor's idle 30 s, so 181 of them are about $19.40, under Modal's $20 limit, which separation shares. It was 10, for 200 songs, by the first bill (7.2 cents).
  Chosen because it needs no new data: it also counts a cheap song as a dear one. Counting by length and parts would allow more songs, but the ticket is given before the Worker
  knows either, so the app would have to say and the service check it. Worth building if 181 a month turns out too few.
  **12 with the guitar's check** (Bryan's yes, 31 December): **166 songs a month and 16 a day.** Tsumugi writes the guitar too, in the same call, about 10 s and 0.3 cents for the longest song by its times
  above; not timed on Modal yet. MuScriptor's hearing of the whole song was paid for already.
- **A piano alone (`NOTES_PIANO`), 31 December:** Dettato by itself, on Modal: 12 recordings, 18 minutes, 5.2 minutes of work, 6.8 cents (`ap-8nBGTxENMIRi5oJbAUL5kr`), so about 2 cents for 5 minutes.
  Its notes were as right as on the Mac (starts 0.986). The longest allowed (6.5 minutes), from a cold start: 112 s of work, model load included, of the 240 a call may take, 2.1 cents (`ap-KzQxFK0SRnD1zlLNcSwDQt`). Not tried: what the app says if Modal does stop a call there.
  The 12 are four classical pieces on one grand piano: "more accurate" is measured for that, not for an upright recorded on a phone. It counts as 3 (`NOTES_PIANO_COST`). To go live: Bryan's yes, the Modal service, then the app, sandbox and Worker, then `NOTES_PIANO = "1"`.
  **The service must go out first:** version 4 takes no piano alone, and the page needs the beats the new one hears (Beat This!). Without them, on the 54 pages kept aside, 24 % of the notes land in the right place instead of 54 % (the page live
  today: 21 %). The tracker adds about 2 s to Dettato's 159 s for 5 minutes on a Mac, so about 2 cents still (1.7 to 2.5); not measured on Modal yet.
- **Tests on Modal: $1.56 left** of Bryan's $2 (16.3 cents billed on 30 December, 27.4 on 31 December). Temporary `modal run` only.
- Six parts are twice today's upload, about 60 MB for a 4-minute song; sending 16 kHz would take off a quarter.

### Steps

1. ~~Build.~~ Done, with a stand-in for Modal (`test_door.py`). The two models' public weights are fetched into their images at a fixed version; Tsumugi's are checked by their sums.
2. ~~The timed run and the budget count.~~ Done, and Bryan goes on at that cost. The drums: MuScriptor's.
3. ~~`npm run checks`~~ and ~~the Song Studio browser tests~~ (31 December, on main's grouped folders); a rollback row.
4. ~~Bryan's yes~~ and ~~the service~~ (31 December, version 3; today's notes tried on the live site after it). Then the sandbox, Worker and app with it still off; and last, on its own, the Worker with `NOTES_PARTS = "1"` in `apps/worker/wrangler.toml`.
   Off again, or the old service back: [rollback](../../rollback.md#notes-models).

## Money and privacy

**Default policy for the proposed work.** Zero new owner-funded remote transcriptions, including trials,
failed attempts, previews and retries. No background calls to a paid provider. Keep current stem terms
unchanged. If a paid enhancement becomes worthwhile, use an explicit credit purchase per result behind
an account. Keep the complete free route available. No new recurring plan is necessary.

The [existing spend register](../../spend.md) records $30 monthly Modal credit, a $20 monthly spending
limit and up to 2,000 free separations. At the documented typical 2¢ each, those alone could consume
$40 of service usage. Paid separations draw from the same capacity. The 5¢ existing retail price is
neither a budget for transcription nor a measure of its cost. Reconfirm current limits before any trial.

| Illustrative incremental cost | 100 new jobs | 1,000 | 2,000 |
| --- | ---: | ---: | ---: |
| On-device inference | $0 | $0 | $0 |
| 1¢ each | $1 | $10 | $20 |
| 3¢ each | $3 | $30 | $60 |
| 5¢ each | $5 | $50 | $100 |
| 20¢ each | $20 | $200 | $400 |

On-device still has hosting costs. A 20 MB optional download for 1,000 new devices transfers 20 GB
before cache loss. Check the hosting allowance and monitor cache misses. The earlier 1–5¢ estimate
for new cloud inference is a hypothesis. At [Modal's listed T4 rate](https://modal.com/pricing) of
$0.000150/s, 30, 120 and 300 **billed** GPU seconds cost 0.45¢, 1.8¢ and 4.5¢ respectively before
CPU, memory, storage, transfer and failures. Never convert a desktop runtime directly into a T4 quote.

**Buy only as a controlled comparison.** [Klangio](https://klang.io/api/) needs a business quote.
[Music AI](https://music.ai/pricing/) chords alone at 4¢/min cost 16¢ for four minutes.
[Mureka](https://fal.ai/models/mureka/api/song/transcribe) lists 20¢ per song.
[Mirelo 2](https://mirelo.ai/blog/audio-to-midi-2-velocity) at 10 credits/s would consume 2,400
credits for four minutes, $2.40 at [$1 per 1,000](https://mirelo.ai/pricing). Prices are comparison
inputs, not offers. Verify minimums, usage rights, retention, deletion and training terms first.
A short clip saves money only if the billing unit and actual processing shrink.

**Conditions for even a paid pilot**

1. Get separate approval for paid testing and a fixed total cap. Test licensed material only. Time
   cold, warm, failed and cancelled jobs by duration. Divide all costs, including idle time, failed jobs
   and refunds, by delivered results. Track p95 and bounded worst case. Set a price only after net
   credit revenue covers this cost plus a margin. Disable a route whose worst case cannot be bounded.
2. Reserve a separate monthly dollar allowance atomically before starting a job. Enforce duration,
   size, per-account, daily and concurrent limits on the server. Apply a hard stop for stale metering
   or exhausted funds, including paid jobs. Never raise the current cap or consume the free stem pool.
3. Show the exact range, part, destination, deletion policy and fixed credit price. Crop locally before
   upload, disclose any necessary context, strip metadata and never send an entire file for an excerpt.
   Only the host or trusted built-in action may obtain a single-use ticket. Verify quote, user, operation,
   range, limits and expiry before compute. Keep audio and identifiers out of logs.
4. Reuse the credit hold and settlement pattern. Differentiate analysis from separation. Bind one
   idempotency key to a job, reject stale prices, reconnect to existing work after a lost response and
   never charge twice. Validate output and provide a recoverable delivery before settling. Refund or
   release a hold on failure or invalid output. Specify cancellation and short retrieval expiry before
   purchase. Keep the previous local page on all errors. Reopening a cached result costs nothing.
5. Avoid chaining inference after Demucs on the current 135 s service deadline and 150 s request path.
   Prefer bounded independent passages. If jobs still exceed that window, require a separate asynchronous
   design covering authorization, expiry, deletion and reconciliation before launch. Keep the service
   disabled until duplicate requests, crash recovery, disputed delivery and budget races pass tests.

## Delivery order and acceptance tests

Each row is independently reviewable. A successful local release can be the end of the project.
The first code work, if approved later, is phase 0. No model installs, credentials or production calls
are needed to reproduce the initial score checks.

| Phase | Deliverable and dependencies | Gate before proceeding |
| --- | --- | --- |
| 0. Establish the baseline | Freeze the current commit, fixtures, chosen ranges, export examples and device profiles. Add the two controlled examples to [score tests](../../../packages/sdk/src/song/song.test.ts). Record the current behavior before changing it. | Reproducible errors, correction counts, costs and resource baselines. Record unknowns as unknown. |
| 1. Free practice loop | On one guitar passage first, preserve raw events, source lock, distinct repeated attacks and rests. Give the lead sheet, score, recording and exports a common origin and looping range. | Four attacks survive. No extra bassist. Changing views, speed and key preserves the same passage. The current summary remains available. |
| 2. Rhythm and export | Local timing anchors, swing and real triplets, attack grouping, pickup, written versus performance MIDI, chord correction and undo. Extend one instrument family at a time. | Pass controlled timing and round-trip tests below. Release behind a reversible setting with no added inference dependency. |
| 3. Select local improvements | Offline comparisons can start once phase 0 is frozen. Test Dettato, specialist pitch and beat sources independently against phase 2. Port only demonstrated winners to optional workers. | Beat the best simpler alternative in the target task and pass the device budgets. Reject losers without touching other routes. |
| 4. Selective parts | Compare original, ideal parts, real derived parts and a hybrid on the same music. Keep listening independent. Start with requested bass or vocal. | Show real improvement over mix alone and avoid false splits on all solo controls. No change to billing or automatic upload. |
| 5. Optional paid evaluation | Only for a specific failure left after phase 4, with separate spending and data authorization. Use test doubles for billing development. | Meet both the musician and economic tests. Otherwise stop at the local release. |

### Evaluation protocol

**Start small.** Use existing fixtures for regression and twelve owned or appropriately licensed real
passages for discovery. Include the solo Gm6 example locally if available. Before promoting a model,
hold out at least 24 additional eight-bar passages from different recordings and players, four per
family below. Do not tune on the holdout. Four examples per family are a screening set. Expand any
family with mixed results to at least twelve independent held-out examples before generalizing.
Keep private recordings out of source control.

| Family | Include a case that can fool the system |
| --- | --- |
| Solo guitar | Repeated identical voicings, muted syncopated strokes, low thumb plus melody, open strings ringing. |
| Solo piano | Pedal down, crossed voices, a breath in rubato, repeated notes without a new harmony. |
| Single line | Hummed pickup, sax behind the beat, bent guitar note, low bass with a weak fundamental. |
| Jazz | Swing and a real triplet in one phrase, walking bass, rootless extensions, brushes, an altered repeat. |
| Band | Bass crossing guitar range, doubled guitars, vocal rest over a riff, sparse instrumental duet with no kit. |
| Difficult recordings | Phone room sound, audience noise, distorted audio, odd meter or a change in tempo. Include an unmetered case where abstaining is correct. |

For each clip, record known instrumentation, target part, agreed beat and chord times, acceptable alternate
spellings or rhythms and intended attacks. Where available use original multitrack sessions and aligned
MIDI as evidence, with musician review. Use multiple excerpts from long recordings to check late drift.
Include silence, speech and unsupported formats as negative controls.

**Compare equal tasks.** Use the same interval, requested part, playback speed and approved corrections.
Separate raw detection, assignment, timing interpretation, engraving, playback and export failures.
For each model test both automatic and one-correction results. Track missed attacks, spurious notes,
durations, wrong instruments, pulse doubling, downbeat slips, chord extensions and coverage. Count
abstentions and timeouts. Report per-family raw counts and per-clip changes alongside averages.
A blank page cannot win by avoiding wrong notes.

**Musician test.** Randomize anonymous alternatives. Use two musicians where possible. Let each hear
the source, read the part at 60% and full speed, loop it and identify corrections. Time from opening
the audio to a usable loop, including downloads. Record edit time separately. Grade each passage as
playable unchanged, playable after at most two small edits within a minute, or needs rewriting.
A wrong pulse, missing bar, invented instrument or materially different rhythm is a major error.
Record disagreements rather than forcing a single correct jazz spelling.

**Proposed decision thresholds**, fixed before comparing results.

- All deterministic examples must pass. A solo lock produces no phantom parts. No unexplained bar
  jumps or dropped attacks in the controlled suite. Exported performance events reconstruct known
  input times within one MIDI tick plus timestamp rounding, with no cumulative bar drift. Reopen MIDI
  and MusicXML independently, check measure sums, pickup, key, ties, chord symbols, drum channel,
  dynamic tempo, 3/4 and 6/8. Compare rendered sound as well as file validity.
- For a new local route, target at least 10 of 12 held-out passages in its family playable within the
  edit allowance and either two more playable passages or 25% less median correction time than the
  best free baseline. Examine every regression. Do not ship a slower or heavier model for a marginal
  change. Preserve the existing chord and single-line controls and report both precision and coverage.
- For a paid route, require at least three additional playable passages per twelve, at least 50% less
  median correction time and at least 10 of 12 playable. Count upload time in total time to practice.
  Require explicit musician preference at the actual quoted price. If local already clears the task,
  do not upsell it. These are product gates, not statistical guarantees or accuracy claims.

### Before each release

- Use the existing [band report](../../../tests/bench/roundtrip/band-report.ts),
  [round-trip suite](../../../tests/bench/roundtrip/report.ts) and [chord evaluation](../../../scripts/bench/chord-accuracy.ts).
  Keep offline fixtures separate from paid service runs. Continue to honor [E30](../../human-tasks.md#e30)
  and [E31](../../human-tasks.md#e31). This plan authorizes neither remote benchmarks nor model distribution.
- Extend [Song Studio browser tests](../../../tests/e2e/tools/songs/song-studio.spec.ts) and worker tests with fake
  network and billing. Assert zero uploads and ticket requests on normal analysis, reopen, retry and
  export. Check opening B while A loads, a separation completing during playback, old host capabilities,
  double taps, interrupted downloads, failed model initialization, offline reopening and exhausted quota.
- Profile cold/warm runs on desktop Chromium and Safari, a lower-memory Android, iPhone Safari and the
  native webview. Use 15 s, 4 min and 6 min clips, throttled network, background/resume and low storage.
  Collect p50/p95 over repeated automated runs, individual traces on hardware and the worst stall.
  Check 320–375 px layouts, large text, keyboard use, screen-reader labels and uncertainty without
  relying on color. Keep controls reachable while the score scrolls. Browser tests stay muted. Include
  a human listening and first-press playback check on real hardware, as in [C26](../../human-tasks.md#c26).
- Release optional engines separately, version results and retain the previous route. Roll back on
  phantom parts in locked mode, lost edits, playback failures, unexplained cost, privacy failures or
  resource overruns. Disabling a model must leave accepted results, exports and edits usable. Stop new
  paid tickets first, reconcile pending jobs and preserve access to delivered results.
- Record only aggregate duration buckets, route, error category, usage and cost when permitted.
  No audio, note sequences, filenames or stable song identifiers in analytics. Update the feature,
  spending and rollback records only when behavior actually ships.

**First review after the free prototype.** Review the same guitar bar as a held chart and as a rhythmic part,
a swung line as written and as performed, and a full-band passage with a known bass part. If improving
the page and time map already makes them playable, release that work before adding any model.
