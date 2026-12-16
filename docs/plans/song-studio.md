# Song Studio: a template that matches or beats Moises

Queued 16 December 2026 at Bryan's request. **Not started; for a Fable session (`claude-fable-5-2`) when Bryan says to
take it up.** Don't start it from a check-in or another session's suggestion.

Bryan: "build a template that replicates the functionality of this product [moises.ai]. It should match it or exceed
it." The tool copies **functions**, not Moises's name, look, wording, icons or sounds: our own design system and
words throughout, and Moises is never named in the product or in store text.

**Conflict to raise first:** [professional-tool.md](professional-tool.md) says "no new template until the daily five
pass their bar". Bryan asked for this one directly, so his request wins when he takes it up, but the Fable session
should say this in its first message and let Bryan confirm.

## What Moises does (to verify on its site at the start; [earlier notes](song-chord-map-robust.md#research-notes-6-december-2026-quick))

| Area | Moises | Ours today |
| --- | --- | --- |
| Stem separation | Vocals, drums, bass, other (free); finer splits paid: guitar (lead/rhythm, electric/acoustic), piano/keys, strings, wind, backing vocals. Per-stem volume, mute, solo, pan; export stems and mixes | None |
| Chords | Synced to playback; Easy / Medium / Advanced; guitar, ukulele and piano shapes; follow transposition | Loop a Passage's **Find the chords** (Basic Pitch + `chordTimeline`), being made dependable in [template-reduction Task 11](template-reduction.md#task-11-transcribe-by-ear-gives-a-dependable-chord-chart) |
| Key and pitch | Key detection; change key by semitones without changing speed; fine tune in cents | Transpose in the media player |
| Tempo | BPM, bar and beat grid, a "smart" metronome that follows the song's tempo drift, count-in | Speed change; separate metronome tools |
| Practice | Speed without pitch change, A–B loops, song sections (verse/chorus), markers | Loop a Passage: loops, markers, speed |
| Lyrics | Transcribed lyrics synced to playback | None |
| Library | Songs, setlists/playlists, offline on phone, video files | Library and Practice pages; offline phone app |
| Extras | Recording over the track, mastering, AI voice and "studio" features | Looper, recorder, Audio Practice |

## How we exceed it

Moises is a player. Ours is a player **inside a practice app**, and that is where we win:

1. **Practice, not just playback:** tempo ramps (start at 70 %, +5 % after each clean pass), loop counts, and each
   session written to the practice log and routines.
2. **Listen back to yourself against the stem:** mute the bass stem, play along, and see pitch and timing against
   the separated stem (our pitch tracker and the latency-corrected recorder already exist).
3. **Chords you can correct:** top-two chords on unsure beats with tap-to-pick ([chord map plan](song-chord-map-robust.md));
   your fixes are saved with the song.
4. **Hands-free:** the H2 remote keys, the media-session buttons and a foot pedal work in Song Studio.
5. **One place:** stems feed Loop a Passage, Looper, chord charts and Score Player instead of a separate app.
6. **Privacy:** analysis that can run on the device does; the file never leaves it unless separation needs the server
   (and the tool says so before uploading).

## The hard part: stem separation

Everything except stems is signal processing we can do in the browser (see the [chord map plan](song-chord-map-robust.md):
chroma, beats, key, sections). Stems need a neural model. Options to spike and compare (**Fable measures, Bryan decides**):

| Route | Model | Cost | Limits |
| --- | --- | --- | --- |
| A. In the browser (onnxruntime-web, WebGPU, wasm fallback) | Demucs v4 (htdemucs, 4 stems; htdemucs_6s adds guitar and piano), quantised | Free to run | Weights about 80 MB fp32 (less quantised): under Bryan's "no multi-GB" rule but large; download only on first use, cache, show size first. Minutes per song on phones; must run in a worker and survive the app going to the background |
| B. Server GPU (a pay-per-second host) | Demucs v4 or a RoFormer-class model (better vocals) | Cents per song; **needs Bryan's OK on spend and a key he adds himself** | Uploading the user's audio: privacy notice, delete after processing, quota per account like free builds |
| C. On the iPhone (Core ML) | Same models converted | Free to run | Native code in the Capacitor app; only after A or B works |

Check before choosing: **the weights' licence** (Demucs code and weights are MIT, to confirm; many community RoFormer
weights are trained on MUSDB18, whose licence is non-commercial, so they may not fit a paid product), separation quality
(SDR on a few MUSDB-style test files and on Bryan's own recordings), time per 4-minute song on Bryan's iPhone and a
mid-range laptop, and memory use. The music engine fails soft (Bryan, 9 Dec): if separation fails or is too slow,
every other feature still works on the full mix.

## Phases (each ends merged and deployed by the Fable session itself, under the new roles)

0. **Research and decisions (no code):** check Moises's current feature list and free/paid split; spike route A (load
   time, speed, memory) and price route B; write the findings at the end of this file. **Bryan decides:** the route
   for stems, any spending, the model's download size, and whether stems stay free.
1. **Player core (no AI):** `templates/song-studio.html`, open a local audio or video file; speed without pitch change
   and pitch shift without speed change (a phase vocoder or WSOLA in an AudioWorklet, or a small permissive library
   such as Signalsmith Stretch, MIT, to confirm); A–B loop, markers, count-in, tempo ramp, keyboard map, H2 keys;
   saves per song through `lab.save`. Default tempo rules (≤70 BPM click) apply to its metronome.
2. **Analysis:** BPM and beat grid, key, tuning offset, sections and chords with Easy / Medium / Advanced, all on one
   shared analysis in a worker (reuse `chord-worker.ts`, `chordTimeline`, and Task 11's recogniser), a click that
   follows the beats, chord shapes for guitar, ukulele and piano, transposition-aware.
3. **Stems:** the chosen route; a mixer (volume, mute, solo, pan per stem), "practice mode" presets (no vocals; no
   bass; click + drums only), export of a stem or the current mix as WAV/M4A to the device.
4. **Exceed:** play-along scoring against a stem, practice-log and routine integration, top-two chords with saved
   corrections, setlists in the Library.
5. **Lyrics (optional, last):** speech-to-text on the vocal stem, synced lines. Only with an on-device or approved
   server model, and lyrics stay private to the user (never shared to Community).

## Rules that apply

- **Rights:** users only process files they have; stems and lyrics of songs stay on their device or account, and
  never go to Community, templates, share links or AI prompts. Store text must not suggest downloading songs from
  YouTube or streaming services (the YouTube player in Loop a Passage can't be separated, and the tool doesn't try).
- **Phone app:** Song Studio is a Library tool, so it may appear in the apps ([mobile scope](professional-phone-app.md));
  any server separation calls must be add-only on the Worker, keeping iOS 1.0 (29) and 1.0.1 (37) working.
- **Tests:** silent and headless; fixture audio is our own (a synthetic C–G–Am–F loop at 92 BPM with separate drum,
  bass and keys tracks mixed in, so separation, BPM, key and chords can be scored against known answers).
- **Bars to pass before release:** BPM within ±1 on the fixtures, key right on 9/10 of Bryan's test songs, chords at
  least as good as Task 11's measured figures, stems audibly clean on the fixtures (SDR reported), first
  analysis of a 4-minute song under 30 s on a laptop, and golden path 21/21.

## Starting it

When Bryan says go: start a session with `model: "fable"` in its own worktree, brief "Read docs/plans/song-studio.md
and do phase 0; raise the 'no new template' conflict first", claim `templates/song-studio.html`, and keep a
[resume file](../resume/README.md).
