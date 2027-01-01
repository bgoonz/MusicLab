# Song Studio: a template that matches or beats Moises

> **Archived 29 December 2026.** Finished, and much has changed since. Song Studio today is the [feature doc](../../../features/tools/song-studio.md): BS-RoFormer replaced Demucs, and separation is free with daily limits, no credits.

Queued 16 December 2026 at Bryan's request. **In progress since 16 December** (Bryan took it up himself; resume file
[song-studio](../../resume/done/songs-and-sound/song-studio-2.md)). Bryan's words: "a fully featured very accurate transcription tool": import
many ways, isolate tracks, the chord progression, the tempo, and a score. **The "no new template until the daily five
pass their bar" conflict is settled by his request**; don't ask again. Order: import and player, analysis, score,
then stems once he picks a route ([E27](../../../human-tasks.md#e27)).

Bryan: "build a template that replicates the functionality of this product [moises.ai]. It should match it or exceed
it." The tool copies **functions**, not Moises's name, look, wording, icons or sounds: our own design system and
words throughout, and Moises is never named in the product or in store text.

**Conflict to raise first:** [professional-tool.md](../../../plans/product/professional-tool.md) says "no new template until the daily five
pass their bar". Bryan asked for this one directly, so his request wins when he takes it up, but the Fable session
should say this in its first message and let Bryan confirm.

## What Moises does (to verify on its site at the start; [earlier notes](../../../plans/songs-and-scores/song-chord-map-robust.md#research-notes-6-december-2026-quick))

| Area | Moises | Ours today |
| --- | --- | --- |
| Stem separation | Vocals, drums, bass, other (free); finer splits paid: guitar (lead/rhythm, electric/acoustic), piano/keys, strings, wind, backing vocals. Per-stem volume, mute, solo, pan; export stems and mixes | None |
| Chords | Synced to playback; Easy / Medium / Advanced; guitar, ukulele and piano shapes; follow transposition | Loop a Passage's **Find the chords** (Basic Pitch + `chordTimeline`), being made dependable in [template-reduction Task 11](../tools-and-templates/template-reduction.md#task-11-transcribe-by-ear-gives-a-dependable-chord-chart) |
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
3. **Chords you can correct:** top-two chords on unsure beats with tap-to-pick ([chord map plan](../../../plans/songs-and-scores/song-chord-map-robust.md));
   your fixes are saved with the song.
4. **Hands-free:** the H2 remote keys, the media-session buttons and a foot pedal work in Song Studio.
5. **One place:** stems feed Loop a Passage, Looper, chord charts and Score Player instead of a separate app.
6. **Privacy:** analysis that can run on the device does; the file never leaves it unless separation needs the server
   (and the tool says so before uploading).

## The hard part: stem separation

Everything except stems is signal processing we can do in the browser (see the [chord map plan](../../../plans/songs-and-scores/song-chord-map-robust.md):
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
- **Phone app:** Song Studio is a Library tool, so it may appear in the apps ([mobile scope](../../../plans/phone-apps/professional-phone-app.md));
  any server separation calls must be add-only on the Worker, keeping iOS 1.0 (29) and 1.0.1 (37) working.
- **Tests:** silent and headless; fixture audio is our own (a synthetic C–G–Am–F loop at 92 BPM with separate drum,
  bass and keys tracks mixed in, so separation, BPM, key and chords can be scored against known answers).
- **Bars to pass before release:** BPM within ±1 on the fixtures, key right on 9/10 of Bryan's test songs, chords at
  least as good as Task 11's measured figures, stems audibly clean on the fixtures (SDR reported), first
  analysis of a 4-minute song under 30 s on a laptop, and golden path 21/21.

## Starting it

When Bryan says go: start a session with `model: "fable"` in its own worktree, brief "Read docs/plans/song-studio.md
and do phase 0; raise the 'no new template' conflict first", claim `templates/song-studio.html`, and keep a
[resume file](../../resume/README.md).

## Findings: stems, 16 December 2026

Research only (a subagent's web search, checked against the sources it cites; nothing bought or downloaded).

- **Licences.** Demucs code is MIT; its weights have no separate licence, and a question on Hugging Face asking whether
  the MIT tag on the weights is meant is unanswered ([thread](https://huggingface.co/adefossez/HTDemucs/discussions/1)).
  MUSDB18 is for "educational purposes" only ([Zenodo](https://zenodo.org/record/1117372)), and every strong open model
  (htdemucs, htdemucs_6s, BS-RoFormer) trained on it. **Verdict: unclear for all of them**, not "MIT". Open-Unmix
  UMX-L weights are CC BY-NC-SA: **can't ship**. No open model trained only on commercially licensed data was found.
- **Quality (SDR on MUSDB-HQ, published):** htdemucs about 9.0 dB overall (9.2 in the paper,
  [arXiv 2211.08553](https://arxiv.org/abs/2211.08553)); BS-RoFormer about 9.7 ([arXiv 2309.02612](https://arxiv.org/abs/2309.02612));
  htdemucs_6s informal: drums 9.5, bass 9.0, vocals 8.5, other 5.5, guitar and piano unpublished and weak.
- **Browser (route A):** htdemucs as mixed fp16 ONNX is 126 MB (fp32 173 MB,
  [monteslu/htdemucs-web-onnx](https://huggingface.co/monteslu/htdemucs-web-onnx)); 8–22× real time on one desktop
  GPU with WebGPU, about real time or slower on wasm; some nodes must stay on the CPU or WebGPU gives NaN.
  [demucs-web](https://github.com/timcsy/demucs-web) (MIT, 172 MB) has a wasm fallback. **No phone or Safari figures.**
- **Server (route B):** [Modal](https://modal.com/pricing) T4 $0.000150/s; htdemucs about 30 s per 4-minute song on a
  T4 ([Replicate's page](https://replicate.com/cjwbw/demucs), about $0.0064 a run) → **about $5.50 per 1,000 songs**
  (htdemucs_ft about 4× that). CPU only is about 6 minutes a song, about 50× dearer. Cold start not measured.
- **Hosted services:** [Fadr](https://fadr.com/docs/api-billing) $0.05/min (about $200 per 1,000 songs, chords and
  key included); [Music.ai](https://music.ai/pricing/) $0.07/min for vocals alone, files kept 48 h; LALAL.AI and
  AudioShake publish no API price. Their commercial and retention terms are still to read.
- **iPhone (route C):** Core ML conversions of htdemucs exist (about 400 MB fp32; fp16 reported to ruin the output);
  the Neural Engine rejects its inverse STFT and falls back to the CPU. No iPhone speed or memory figure anywhere.
- **Recommendation:** the server route (B, htdemucs on a T4) is cheapest per quality and works on every phone, but
  uploads the song and shares the licence question; the browser route (A) is free and private but desktop-only in
  practice. Either way the licence question goes to Bryan first. Decision: [E27](../../../human-tasks.md#e27).
  Until then Song Studio offers the player's existing low / mid / high band focus, and the score bench measures
  how much clean stems would help (transcribing each fixture's stems against the full mix).

## Findings: analysis on the song bench, 16 December 2026

Eight synthetic songs with known answers (`tests/bench/song/`: drums, bass, keys and a melody from the band's samples,
72–150 BPM, major and minor keys, two detuned), analysed as the app does it (`chord-features.ts`, then
`lab.theory.songMap`). Run `npx tsx tests/bench/song/report.ts`; add `--notes` for the score figures.

| | First run | After this round |
| --- | --- | --- |
| Tempo within ±1 BPM | 7/8 (150 read as 75) | **8/8**, each exact when rounded |
| Key | 8/8 | 8/8 |
| Beats F (±70 ms) | 94.8 % | 98.8 % |
| Bar lines F | 96.1 % | 100 % |
| Chord root, share of time | 95.9 % | **98.7 %** |
| Chord root and major/minor | 95.4 % | 98.2 % |
| Section boundaries F (±2 s) | 75.1 % | 96.9 % |
| Section names, share of bars | 30.4 % | 85.6 % |

What changed: the tempo prior moved from 100 to 120 BPM (150 was halved), the tempo figure is a line fitted through
all the beats (the median gap rounded 150 to 152), sections also start where the loudness changes, and a short
quieter opening on the verse's chords is the intro. The older chord set (`scripts/chord-accuracy.ts`, 12 recordings)
is unchanged at 97.2 % major/minor, 95.1 % sevenths. Still wrong: two songs whose verse and chorus share most chords
(names swapped or merged). **Bryan chose the server route for stems (Demucs on a pay-per-second GPU), 16 December.**

## Design: stems on a server (17 December 2026, not built)

Written since, never run: the Worker's ticket route (`POST /free/stems/ticket`, `apps/worker/src/stems.ts`,
migration 0021, tested) and the service (`services/stems/app.py`; its ticket check is tested against a Worker
token by `services/stems/test_ticket.py`). Modal answers a browser only within 150 seconds, so the service refuses
songs over six and a half minutes rather than polling. Not written: the app side (upload, keeping stems, mixer).

Bryan chose the server route. The Worker has no blob storage (D1 only) and its routes take small JSON bodies, so the
song never goes through it:

1. **Ticket.** `POST /free/stems/ticket` on the Worker (signed in, App Check, an allowance counted with
   `ledger.countHolds(uid, "stems:", …)` as help and the relay do). It answers `{ url, token, expires }`: the GPU
   service's address and a token signed with a shared secret (`STEMS_SECRET`: uid, expiry of a few minutes, a nonce).
2. **Separation.** The app posts the audio (the file as it is, at most six minutes) straight to the GPU service with
   the token. The service checks the signature and expiry, runs htdemucs (4 stems) and answers with the four stems in
   one response. It keeps nothing: the upload and the stems live only for that request.
3. **On the device.** The app keeps the stems with the file (OPFS or IndexedDB, by the file's name, size and length,
   as markers are), so the next visit needs no upload. The media player gains a mixer (volume, mute and solo per
   stem) and tools get `lab.media.stems` state and `setStem(...)`; `lab.media.analyze` and `transcribe` take
   `{ stem }` so chords come from everything but drums, the bass line from the bass stem, drum hits
   (`apps/web/src/sandbox/drum-hits.ts`) from the drum stem and the melody from vocals or other. All add-only:
   an older phone app simply has no stems.
4. **Says so first.** Before the first upload the player says the song leaves the device for separation and is not
   kept. Any failure (no ticket, service cold or down, too slow) leaves the full mix and everything else working.

Needs: the service itself (a small Python app for a pay-per-second GPU host, Modal by the research above), the
browser's CSP `connect-src` for its address (`firebase.json`, `apps/web/hosting-csp.test.ts`), a row in
`protected-requests.test.ts`, and from Bryan the account, a spending limit and the two secrets
([E27](../../../human-tasks.md#e27)). What stems buy, measured on the bench: see the score findings below.

## Findings: the score's notes on the song bench, 16 December 2026

How much of the written score is right: a note counts when its pitch is right and it starts within 70 ms of the
true note (F-measure, after the notes are put on the sixteenth grid). "Mix" is the whole song as the app hears it
today; "stem" is the instrument alone, which is what separation would give.

| Song | Melody, mix | Melody, stem | Bass, mix | Bass, stem |
| --- | --- | --- | --- | --- |
| ballad-eb-72 | 75.8% | 70.8% | 66.7% | 85.1% |
| drive-a-150 | 25.9% | 72.0% | 14.2% | 27.6% |
| folk-g-104 | 42.9% | 83.8% | 45.5% | 62.4% |
| jazzy-dm-132 | 44.2% | 86.2% | 64.5% | 83.0% |
| pop-c-92 | 44.1% | 89.3% | 35.3% | 67.0% |
| rock-em-120 | 24.1% | 82.7% | 32.6% | 51.3% |
| slow-bbm-80 | 70.4% | 91.0% | 73.5% | 73.1% |
| soul-fsm-88 | 22.4% | 90.8% | 40.0% | 71.9% |

Before the fix below the first five songs read: melody 10 to 24% from the mix and 28 to 82% from the stem; bass 19
to 34% and 34 to 54%.

What was wrong: the note model returns a held note as many short pieces that follow each other, with quiet blips a
semitone or an octave away between them, and the score took every piece as a note. `joinNotes` in
`packages/sdk/src/song/score.ts` now joins the pieces of a pitch, starts the note again where a piece is quieter
than both neighbours (the same note played twice), drops the blips, and for low notes drops a much quieter first
piece (the model hears a bass attack early). The bass line also ignores anything from middle C up.

What it means: from a whole mix the score is a sketch (melody about a quarter to three quarters right); from
separated tracks the melody is 71 to 91% right and the bass 51 to 85% (28% on the fastest song, 150 BPM). Stems are what make the score good, which
agrees with the drum figures. Still wrong on stems: fast repeated bass notes (rock, eighth notes at 120) and bass
notes heard an octave up.

## Decided: stems behind credits (Bryan, 17 December 2026)

**Replaced 21 December 2026** (Bryan: no Song Studio feature is paywalled any more): free for everyone, 2 songs a
day signed out, 10 a day per account, 50 a day for everyone together, nothing charged
([feature](../../../features/tools/song-studio.md#stems-live-17-december-2026)). The rest of this section is the old rule.

**Built 17 December** as decided, with the daily brake per account at 20 songs (free or paid) and failed songs
counted toward the brakes and the free pool (so failing on purpose can't run the GPU for free). How it works:
[feature](../../../features/tools/song-studio.md#stems-live-17-december-2026); the build: [log](../../../log/songs-and-sound/2026-12-17-stems-paywall.md).

Bryan: "If this service costs me... It should be behind the paywall of buying credits." And: "Make sure there are no
exploits of this system." His choices:

- **Signed out: 5 free separations per device, capped.** Counted per browser and per network (either reaching 5
  refuses), with a daily cap shared by all signed-out visitors (about 30 a day, about 60 cents). Signed-out tries can
  always be got round (new browser, private mode, VPN), so the shared cap is what bounds abuse. App Check required.
- **Signed in: 10 more free separations per account,** lifetime, not per day.
- **Then 5 cents of credit a song** from the existing credit balance (packs are cost plus 40%, so about 7 cents of
  money; a $5 pack is about 70 songs). It costs Practice Lab about 2 cents, 3 at most.
- **Until it is built** separation stays on as it is: 5 a day per signed-in account, 2,000 a month for everyone,
  under the $20 Modal spend limit.

Exploit notes for the build: charge (or count a free try) when the ticket is given, and give it back only when the
**service** reports a failure to the Worker (signed with the shared secret), never on the browser's word; a ticket
names its hold, and the service already spends a ticket once (`practice-lab-stems-spent`). Keep a daily rate cap per
account for paid use too. Paid use will meet the $20 Modal spend limit long before the 2,000 cap: raise the limit
before paid use grows.

## Findings: stems in the app, 17 December 2026

Built and tested without the service (which has never run): the player's **Instruments** (asks before the song
leaves the device, separates, keeps the four parts in the browser's private files, a level for each part, the mix
re-made as one WAV the player's own element plays so speed, loop, transpose and markers work unchanged),
`lab.media.stems / separate() / setStems()`, `transcribe({ stem })` and `analyze({ stem })` (with `drums` hits from
the drum stem), a drum part in `songScore` and in MusicXML and MIDI, and Song Studio's Instruments card. The browser
test puts stems where the player keeps them and checks a part can be silenced and the score gets a drum part.

**Chords stay on the whole mix.** On the bench, chords found without the drums are no better: seven songs within
0.2 points, drive-a-150 up 2.3 (96.6 to 98.9% root), jazzy-dm-132 down 3.7 (98.3 to 94.6%). Beats, bar lines and
sections did not change. So stems feed the score (melody, bass, drums), not the chord chart.

**Answered on 17 December (E27 live):** the stems line up to the sample, a cold start takes about 11 s, and a
6.5 min song takes 121 s from cold. Still open: how real separated stems (with bleed) score against the bench.

**Was not known until the service ran:** whether the AAC stems come back lined up with the song in every browser (the
encoder's lead-in), how long a cold start takes, and how real separated stems (with bleed) score next to the
bench's perfect ones. The site's CSP `connect-src` needs the service's address before a browser may post to it.
