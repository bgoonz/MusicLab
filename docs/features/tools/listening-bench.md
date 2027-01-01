# Listening bench

Benches that let a session check the click, the tuner, taps and chords without ears: tasks 0.2, 0.3 and
0.4 of the [professional tool plan](../../plans/product/professional-tool.md). They only measure; they change nothing in a tool,
the SDK or the app, and they make no sound. First baseline: 11 December 2026, branch
`claude/gallant-gates-e31af6`; taps and chords the same day, branch `claude/affectionate-snyder-06332e`.

## Commands

| Bench   | Short run (goes with the other tests)                                                                                     | Report run                                                                               | Results                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Tuner   | `npx vitest run tests/bench/tuner.test.ts`, about 20 s; also part of the root `npx vitest run`                            | `npm run listen:tuner`, about 11 minutes                                                 | `.cache/listening-bench/tuner-report.md` (short: `tuner-report-short.md`)   |
| Clock   | `npx playwright test tests/e2e/tool-page/mic-and-sound/listening-clock.spec.ts`, 4 runs of 12 s (slowed + hidden), about 1.5 minutes; also part of the e2e suite     | `npm run listen:clock`, 12 runs of 10 minutes, about 2 hours, through `scripts/heavy.sh` | `.cache/listening-bench/clock/600s/report.md` (short: `clock/12s/`)         |
| Tap     | `npx vitest run tests/bench/tap.test.ts`, about 2 s; also part of the root `npx vitest run`                               | `npm run listen:tap`, about 10 seconds                                                   | `.cache/listening-bench/tap-report.md` (short: `tap-report-short.md`)       |
| Chords  | `npx vitest run tests/bench/chords.test.ts`, about 20 s; also part of the root `npx vitest run`                           | `npm run listen:chords`, about 15 minutes, through `scripts/heavy.sh`                    | `.cache/listening-bench/chords-report.md` (short: `chords-report-short.md`) |
| Latency | `npx playwright test tests/e2e/tool-page/mic-and-sound/listening-latency.spec.ts`, 2 outputs (wired, bluetooth-250), under 2 minutes; also in the e2e suite | `npm run listen:latency`, 60 s phases, about 13 minutes, through `scripts/heavy.sh`      | `.cache/listening-bench/latency/60s/report.md` (short: `latency/12s/`)      |

- Both write to the git-ignored `.cache/listening-bench/`. The reports are Markdown: copy tables from them.
- The clock bench starts the e2e dev servers. If another session's server holds 5173/5174, use spare
  ports, e.g. `E2E_APP_PORT=5447 E2E_SANDBOX_PORT=5448 npm run listen:clock`.
- Clock settings: `LISTEN_SECONDS` (run length, default 12), `LISTEN_CPU` (how much slower the slowed
  runs are, default 4), `LISTEN_TOOLS` and `LISTEN_CONDITIONS` (comma lists, to run fewer).
- Latency settings: `LISTEN_SECONDS` (each play phase after the count-in, default 12) and `LISTEN_OUTPUTS`
  (comma list, to run fewer). `npm run accuracy:data` turns the 60 s run and the tuner's full run into
  `apps/web/src/accuracy/accuracy-data.json`, the public accuracy page's numbers (below).
- The tuner, clock and chord benches fail only when they are broken themselves (the tuner's reference isn't exact, a condition gave
  no readings, no click was asked for or heard). Misses against the targets are marked in the reports. The
  latency bench checks the timing feature’s tolerance. The [tap bench](#tap-results-19-december-2026) also checks accuracy when recorded sounds can be decoded.

Wide vibrato has its own test, `tests/bench/vibrato.test.ts`: made-up voices of known pitch
(`tuner/sung.ts`) through the same listening path, about 4 s. Its table is in
[better listening](../../proposals/tools/better-listening.md#the-vibrato-fault-li1).

## Tuner bench

**What it feeds.** The real `detectPitch` (`packages/sdk/src/input/pitch.ts`), framed the way the app's
microphone worklet frames it (`apps/web/src/sandbox/input.ts`: the last 8192 samples every 1024, at 48 kHz,
readings kept at clarity 0.85 and above), named with the SDK's `tune()`. "Readings" are what
`lab.mic.onPitch` gets. "Shown" is what the Chromatic Tuner's display then shows: the same pitch follower,
note hold and idle timeout as `<lab-tuner>` (`packages/sdk/src/ui/elements/instruments/tuner.ts`).

**What it plays.**

- Made-up tones on every semitone from A0 to C8, each detuned by a different amount (up to ±40 cents), in
  five timbres: a sine, a bright tone (12 harmonics), a weak fundamental (the fundamental at a tenth of the
  second harmonic, like a bassoon or a low guitar string), odd partials only (a clarinet), and a stretched
  string (a piano's stiff-string partials).
- The band's recorded notes in `apps/sandbox/public/sounds/ms-basic`: 551 files of 30 pitched instruments,
  with both velocity layers where an instrument has them (drums, grooves and phrases left out). 546 have a
  steady part to measure; the other five, the marimba's top notes, die away within a quarter second.

**True pitch.** Measured from each file, not taken from its name: a slow, precise measurement of the
steady part (from 150 ms after the attack until it falls 20 dB, at most 2 s). A Blackman-Harris window and a
4× zero-padded FFT give every partial to a fraction of a hertz; they are fitted to
f<sub>k</sub> = k·f<sub>0</sub>·√(1 + B·k²), where B is the string's stiffness, so a piano's stretched
upper partials don't pull it. On made-up tones the measurement is exact to 0.01 cent (the bench's own test,
from A0 to C8 in every timbre). The same fit on 60 ms windows gives the note's **wobble**: over 3 cents is
vibrato or a wandering pitch. For those notes the true pitch is the centre of the vibrato, and they are
left out of the median, 95th and worst columns, which measure the detector, not the player.

**Conditions** (`tests/bench/tuner/conditions.ts`, the same noise for the same file on every run):

- clean: as recorded;
- room noise: pink noise 20 dB below the note's steady level;
- click: the SDK's own metronome beep (1175 Hz, 1760 Hz on the accent) at 120 BPM, its peaks as loud as
  the note's, as when the metronome plays through the speaker next to the microphone;
- phone mic: little below 150 Hz and little above 7 kHz. This is a stand-in until the real-device sitting
  (plan task 1.3) measures a phone.

**Decoding the mp3 files.** Once, with macOS's own `afconvert` (to 48 kHz mono float WAV, its best
resampler), into `.cache/listening-bench/pcm/`; later runs read the WAV. `ffmpeg` is used instead where
there is no `afconvert` (its 32-bit float WAV is the "extensible" kind, which the reader handles: `tests/bench/wav.test.ts`), and the recorded-note test is skipped where there is neither. Chosen because it
needs no new dependency (nothing for the main checkout to `npm install`) and every Mac here has it. A file
is decoded again only when its mp3 changes.

**What each column means.**

| Column                        | Meaning                                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| Heard %                       | Share of the frames where the note sounds (RMS at least a tenth of its steady level) that gave a reading |
| Right note %                  | Readings that name the true note                                                                         |
| Octave slips %                | Readings a whole number of octaves off                                                                   |
| Other wrong %                 | Readings naming any other note                                                                           |
| Median, 95th, worst ¢         | Cents from the true pitch: right-note readings in the steady part of steady notes (wobble up to 3 cents) |
| Median ¢, all                 | The same over every right-note reading, attacks and vibrato included                                     |
| Shown right %, shown median ¢ | The same for what the Chromatic Tuner's display shows                                                    |

## Clock bench

**What it runs.** Standard Metronome (at 120 BPM), Timing Trainer (`gap-click-ramp`, its defaults), Chord
Play-Along with only its click on (drums, chords and bass switched off with the tool's own controls, so every
attack heard is a click), and the Looper Pedal's click (a first loop recorded from Chromium's fake microphone,
then played). Each tool is opened on its practice page in muted headless Chromium (`--mute-audio` and
`--disable-audio-output`) and started with Play, as a musician would. Three runs each:

- plain;
- slowed: Chrome DevTools CPU throttling (4×) on the page and on the tool's own frame; the run measures how
  much slower a fixed loop really became in the frame and the report shows it;
- slowed + hidden: as slowed, and from 40% of the way in the page is hidden for a minute (40% of a short
  run). **Headless Chromium cannot hide a tab:** another page in front or a minimised window leaves
  `document.visibilityState` "visible" and timers at full speed (tried in both headless modes). So the bench
  sends the page-visibility signal itself, to every frame: the SDK's sound recovery, the app's looper and its
  wake lock run their hidden-tab code, but Chrome's own background-tab throttling does not happen.

**How it hears.** `tests/bench/clock/tap.ts` is loaded into the sandbox's run page before the tool. Every
connection to the speakers goes through one gain per audio context, with a recorder worklet on it. The
worklet runs on the audio thread (so the slowed page doesn't slow it), finds each attack, and sends a 10 ms
snippet with its audio-clock frame. Each attack is then timed to the sample: within 0.15 ms from silence and
0.6 ms on another sound's tail (`tests/bench/clock-analysis.test.ts`). The sound still reaches the muted
output. A spy records every `lab.sound.click` the tool asks for (the time, the volume, and the audio clock when
it asked) and every clock beat. Each run's JSON file keeps every click asked for and every attack heard, so
a run can be scored again, and the tap's snippets of the attacks next to each problem.

**How it scores** (`tests/bench/clock/analyse.ts`). Every click asked for is a slot; each attack goes to the
nearest slot within half the gap to its neighbour.

| Column           | Meaning                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Missing          | A click asked for, no attack heard                                                        |
| Doubled          | Two attacks for one click                                                                 |
| Stacked          | One attack 1.6 times as loud as the usual click of its kind (two clicks sounding at once) |
| Extra            | An attack where no click was asked for                                                    |
| Early            | Attacks more than 1 ms before the time asked for                                          |
| Late             | Attacks more than 2, 10 or 50 ms after the time asked for                                 |
| Offset           | Attack heard minus time asked for                                                         |
| Gaps within 2 ms | Time between two attacks against the time between the two clicks asked for                |
| Asked late       | The tool asked for a time the audio clock had already passed                              |
| Bar              | No missing, doubled or stacked click, and 95% of gaps within 2 ms                         |

**What it can't see.** What happens after the browser: the device's output latency, Bluetooth, the operating
system's mixer (the real-device sitting, plan task 1.3, measures a phone). Chrome's background-tab throttling
(above). The Looper's recorded loop, which plays in the app's own audio context, not the tool's frame: only
the Looper's click is scored. The timing of drums, bass and chords in Chord Play-Along.

## Tap bench

**What it feeds.** The SDK's `OnsetDetector` (`packages/sdk/src/input/analysis.ts`) in 128-sample blocks at
48 kHz, as the app's microphone worklet feeds it (through `detectAll` in `input/clap-audio.ts`).

**What it plays** (`tests/bench/tap/signals.ts`). A tap every half second (120 BPM), each up to 60 ms off the
beat by a known amount, at three levels (peaks of 0.5, 0.2 and 0.06): the SDK's beep and wood clicks, the
synthetic clap the SDK's tests use, and the kit's recorded clap, claves, rim and high woodblock. Four
conditions: quiet room (a little pink noise), noisy room (ten times that), the metronome's beep running on the
beat (percussion only), and the phone-mic stand-in. 144 taps a case in the full run.

**True time.** The first sample that reaches a tenth of the attack's own peak: one rule for made and recorded
sounds. **Offset** is the time the detector reported minus that. "95th from median" is what a calibration
can't remove. An onset within 30 ms of a tap counts as that tap; the rest are "extra".

## Chord bench

**What it plays** (`tests/bench/chords/build.ts`). Nine kinds of triad and seventh on all twelve roots, built
by adding the band's recorded notes: a six-string barre shape strummed 15 ms a string (nylon, steel and
electric guitar, the loud layer), or a piano voicing struck together (root low, chord above). 1.45 s a clip,
all at one level. Conditions are the tuner bench's. Sampled notes added together are cleaner than a strummed
instrument in a room, and every note here is equally loud.

**Two paths, as the app runs them.**

- **Mic** (`lab.mic.start({ chords: true })`, what Chord Change Minute listens with): an 8192-point spectrum
  every 80 ms through `chordPitches` (`apps/web/src/sandbox/chord-chart/chord-spectrum.ts`), then the tool's vote of two
  readings in three. "Right" is exactly the chord's pitch classes, which is close to the tool's own rule (it
  also lets a fifth the shown shape leaves out be missing). Readings are judged from 0.25 s in.
- **Recording** (the old "Find the chords", and "Guess the notes"). **Find the chords now uses `lab.media.analyze`, which
  this path does not test.** Basic Pitch with the worker's
  settings, run in Node, then `lab.theory.chordTimeline` ("chart", the name over most of the clip) and
  `lab.theory.chordsIn` ("guess", the name of the fullest group of notes). Clean and phone mic only.

The bench's own tests hold the pieces that copy the app (FFT size, 80 ms, the note settings, the vote) to the
app's source.

## Latency bench

**What it checks.** The output timing feature (`lab.timing`, `packages/sdk/src/timing/timing.ts`): every speaker
or pair of headphones plays some time L late, which the browser may not report. The app's automatic sound
check (`apps/web/src/sandbox/sound-check/sound-check.ts`) plays a few chirps and finds them in what the microphone hears;
on headphones what it finds beyond the browser's figure becomes that output's offset, and on a speaker
(where a round trip can't tell the speaker's unreported delay from the microphone's) the browser's own
figure is kept and the rest goes to the microphone's latency. From then on beat lights wait for it (`info.ui()` runs at beat time + offset) and taps are
read back by it (`lab.clock.inputTime()` = audio clock − offset), and the app keeps one offset per output.

**What it runs** (`tests/e2e/tool-page/mic-and-sound/listening-latency.spec.ts`). The Timing Trainer (`gap-click-ramp`) on its
practice page in muted headless Chromium (`--mute-audio`, `--disable-audio-output`), Silent bars, tap
input, 80 BPM, one bar of clicks and one silent (so the tool scores a cycle even in a short run). Five
simulated outputs, each in a fresh page (the microphone's own delay stored as 0): speaker 30 ms, wired 12 ms, Bluetooth 150,
200 and 250 ms (typical figures, not measured devices). For each:

1. before checking: Play for `LISTEN_SECONDS`, tapping every beat (silent ones too) when it is heard;
2. press the tool's own Check timing in Advanced, then Check again (the second is kept). The browser names
   the output ("MacBook Pro Speakers", "External Headphones", "AirPods Pro"), so the app knows its kind;
3. after checking: Play again, exact taps;
4. reload the page: the app must hand the kept measurement back.

**How it "hears".** It doesn't. The outputs are simulated: nothing delays the audio, and the bench has no
speakers. A listener on an output L late is assumed to hear each click at its scheduled audio time + L.
`tests/bench/clock/tapper.ts`, injected into the tool's frame, polls the audio clock (the playing
context's `currentTime`) on a 1 ms interval and on a MessageChannel loop from 20 ms before each target,
and when the clock reaches beat + L dispatches what a musician does: `pointerdown` on the tool's pad. The sound check's chirps reach the app's microphone L late the same way
(`tests/bench/clock/room.ts`: the microphone is a node in the chirps' own audio context, delayed by L plus
the input latency the app allows for). Taps timed from Playwright would carry tens of
milliseconds of jitter between processes; in the frame, a tap goes out within one step of the audio clock
(128 samples, 2.7 ms) of its target, and the bench reports its own dispatch lateness. It also records, in
the frame: what the tool computed for each tap (`lab.clock.inputTime` is wrapped), every beat's light (a
`ui()` callback registered with `lab.clock.onBeat`, stamped with the audio clock when it ran), the tool's
own per-beat offsets (`lab.score.drift` is wrapped) and each measurement's result.

**How it scores** (`tests/bench/clock/latency.ts`, unit-tested in `tests/bench/latency-analysis.test.ts`).
Each beat takes the nearest tap within half a beat; the tap error is the tool's computed time minus the
beat. Each light's error is when it ran minus (beat + L). Drift is the least-squares slope of the light
error over time. The tolerance it asserts, the feature's own claim:

| Check                        | Limit                                      | Why                                                                                        |
| ---------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Sound check, both times      | within 10 ms of L                          | leaves most of a tool's ±30–50 ms "good" window to the player                              |
| After: tap error             | median \|error\| 10 ms, 95th 20 ms         | the offset is the only correction                                                          |
| After: beat lights           | median \|error\| 20 ms, 95th 35 ms         | a light changes on a 60 Hz frame (16.7 ms) and Tone.Draw fires up to 8 ms early            |
| After: light drift           | 2 ms/min plus 3 standard errors of the fit | a short run's slope is uncertain; the allowance shrinks toward 2 ms/min as runs get longer |
| Reload                       | measured, same offset                      | the app keeps one offset per output                                                        |
| Before, L = 200 ms           | tap error at least 100 ms                  | proves the bench sees the fault the feature fixes                                          |

**What it can't see.** Real outputs: what a speaker, wired or Bluetooth output really adds, and Bluetooth
delay that changes during a session. Real people: their scatter, and their habit of tapping early. A real
microphone's unreported delay (the bench's is exactly what the app allows for). The screen: a light is "shown" when its
callback runs, not when the display lights it. Other browsers and phones: Safari reports no output delay
at all, which is the case the feature exists for, and is not run here. The app's notice when the output
changes. The microphone path (`lab.timing.unreported`).

## Baseline, 11 December 2026

### Tuner

Full run, 3 s of each note. ✗ marks a miss against the plan's proposed target (right note at least 99%, octave
slips under 0.5%, median within 2 cents). Right note % and octave slips count every reading of every note,
attacks, tails and vibrato included, which is stricter than the bar's "steady recorded notes". The full report,
with every instrument by register in each condition, is `.cache/listening-bench/tuner-report.md`.

All 546 recorded notes:

| Condition  | Notes | Readings | Heard % | Right note % | Octave slips % | Other wrong % | Median ¢ | 95th ¢ | Worst ¢ | Median ¢, all | Shown right % | Shown median ¢ |
| ---------- | ----: | -------: | ------: | -----------: | -------------: | ------------: | -------: | -----: | ------: | ------------: | ------------: | -------------: |
| clean      |   546 |    63393 |    94.5 |      94.72 ✗ |         5.17 ✗ |          0.11 |     0.68 |    9.0 |    37.2 |          1.98 |         94.65 |           0.73 |
| click      |   546 |    62938 |    91.6 |      92.28 ✗ |         5.80 ✗ |          1.91 |     0.70 |   10.0 |    55.0 |          2.09 |         92.53 |           0.76 |
| phone mic  |   546 |    61707 |    94.0 |      94.44 ✗ |         5.37 ✗ |          0.19 |     0.73 |   10.3 |    44.1 |          2.10 |         94.41 |           0.75 |
| room noise |   546 |    60986 |    86.3 |      94.68 ✗ |         5.22 ✗ |          0.11 |     0.86 |   11.2 |    34.4 |          2.35 |         94.68 |           0.81 |

Without the 22 samples that also sound an octave lower (all 21 organ notes and the piano's top C8, see
[the samples](#what-the-bench-found-in-the-samples-themselves)):

| Condition  | Notes | Readings | Heard % | Right note % | Octave slips % | Other wrong % | Median ¢ | 95th ¢ | Worst ¢ | Median ¢, all | Shown right % | Shown median ¢ |
| ---------- | ----: | -------: | ------: | -----------: | -------------: | ------------: | -------: | -----: | ------: | ------------: | ------------: | -------------: |
| clean      |   524 |    60492 |    94.4 |      98.63 ✗ |         1.25 ✗ |          0.12 |     0.67 |    9.0 |    37.2 |          1.99 |         98.57 |           0.73 |
| click      |   524 |    60038 |    91.4 |      96.14 ✗ |         1.85 ✗ |          2.01 |     0.69 |   10.0 |    55.0 |          2.10 |         96.41 |           0.76 |
| phone mic  |   524 |    58804 |    93.7 |      97.70 ✗ |         2.17 ✗ |          0.14 |     0.71 |   10.4 |    44.1 |          2.10 |         97.67 |           0.74 |
| room noise |   524 |    58105 |    86.0 |      98.73 ✗ |         1.16 ✗ |          0.11 |     0.86 |   11.2 |    34.4 |          2.36 |         98.75 |           0.81 |

The same without them, by register: right note % / octave slips %.

| Octave | clean          | room noise     | click          | phone mic      |
| ------ | -------------- | -------------- | -------------- | -------------- |
| 0      | 100.0 / 0.0    | 100.0 / 0.0    | 100.0 / 0.0    | –              |
| 1      | 97.0 ✗ / 3.0 ✗ | 98.2 ✗ / 1.7 ✗ | 94.4 ✗ / 2.4 ✗ | 98.6 ✗ / 1.2 ✗ |
| 2      | 96.1 ✗ / 3.7 ✗ | 96.2 ✗ / 3.7 ✗ | 95.3 ✗ / 3.9 ✗ | 89.9 ✗ / 9.9 ✗ |
| 3      | 98.7 ✗ / 1.1 ✗ | 98.7 ✗ / 1.2 ✗ | 95.9 ✗ / 1.5 ✗ | 98.7 ✗ / 1.2 ✗ |
| 4      | 99.7 / 0.3     | 99.6 / 0.2     | 97.0 ✗ / 1.4 ✗ | 99.7 / 0.3     |
| 5      | 99.8 / 0.1     | 99.9 / 0.1     | 95.8 ✗ / 1.5 ✗ | 99.8 / 0.1     |
| 6      | 99.9 / 0.1     | 100.0 / 0.0    | 97.6 ✗ / 0.4   | 99.9 / 0.0     |
| 7      | 99.7 / 0.3     | 99.7 / 0.3     | 99.6 / 0.4     | 99.7 / 0.3     |
| 8      | 100.0 / 0.0    | 100.0 / 0.0    | 100.0 / 0.0    | 100.0 / 0.0    |

By instrument, clean:

| Instrument      | Notes | Readings | Heard % | Right note % | Octave slips % | Other wrong % | Median ¢ | 95th ¢ | Worst ¢ | Median ¢, all | Shown right % | Shown median ¢ |
| --------------- | ----: | -------: | ------: | -----------: | -------------: | ------------: | -------: | -----: | ------: | ------------: | ------------: | -------------: |
| acoustic-bass   |    44 |     3218 |    80.2 |      95.56 ✗ |         4.29 ✗ |          0.16 |   2.39 ✗ |   17.4 |    28.1 |          4.36 |         95.56 |           2.31 |
| alto-sax        |    12 |     1661 |   100.0 |        99.40 |           0.18 |          0.42 |        – |      – |       – |          5.70 |         99.04 |              – |
| banjo           |    13 |      554 |    78.2 |       100.00 |           0.00 |          0.00 |     1.64 |    3.3 |     6.2 |          2.06 |        100.00 |           0.94 |
| baritone-sax    |    12 |     1650 |    99.6 |        99.70 |           0.30 |          0.00 |     1.31 |    9.0 |    31.5 |          2.08 |         99.52 |           0.74 |
| bassoon         |    15 |     2067 |    99.9 |      93.08 ✗ |         6.68 ✗ |          0.24 |   2.49 ✗ |   13.1 |    22.8 |          3.85 |         93.03 |           0.70 |
| cello           |    13 |     1696 |    94.1 |       100.00 |           0.00 |          0.00 |   5.59 ✗ |   20.5 |    29.3 |          5.87 |        100.00 |           2.78 |
| choir           |    13 |     1728 |    96.8 |        99.19 |         0.64 ✗ |          0.17 |        – |      – |       – |          7.33 |         99.19 |              – |
| clarinet        |    10 |     1355 |   100.0 |        99.85 |           0.00 |          0.15 |     1.03 |    3.5 |     6.8 |          1.47 |         99.70 |           0.87 |
| contrabass      |    13 |     1726 |    96.1 |        99.42 |           0.46 |          0.12 |   2.12 ✗ |   12.0 |    26.1 |          2.87 |         99.25 |           1.12 |
| electric-bass   |    52 |     6369 |    93.6 |        99.97 |           0.02 |          0.02 |     0.47 |    7.5 |    28.0 |          0.55 |         99.94 |           0.52 |
| electric-guitar |    48 |     5345 |    91.0 |       100.00 |           0.00 |          0.00 |     0.64 |    2.1 |     6.8 |          0.72 |        100.00 |           0.74 |
| electric-piano  |    22 |     2537 |    98.6 |       100.00 |           0.00 |          0.00 |     0.15 |    6.0 |    27.3 |          0.17 |        100.00 |           0.06 |
| flute           |    13 |     1792 |   100.0 |       100.00 |           0.00 |          0.00 |        – |      – |       – |          4.04 |        100.00 |              – |
| french-horn     |    16 |     2169 |    98.3 |        99.40 |         0.60 ✗ |          0.00 |   3.66 ✗ |   14.2 |    28.5 |          4.99 |         99.40 |           2.86 |
| marimba         |    13 |      426 |    99.0 |        99.53 |           0.00 |          0.47 |     0.05 |    0.2 |     0.5 |          0.08 |         99.53 |           7.46 |
| nylon-guitar    |    16 |     1540 |    88.8 |      87.92 ✗ |        12.08 ✗ |          0.00 |     0.64 |    5.3 |    13.9 |          0.70 |         87.86 |           0.57 |
| oboe            |    12 |     1666 |   100.0 |       100.00 |           0.00 |          0.00 |     1.88 |    2.8 |     4.6 |          3.87 |        100.00 |           0.26 |
| organ           |    21 |     2901 |    99.7 |      13.13 ✗ |        86.87 ✗ |          0.00 |     1.41 |    4.1 |     5.0 |          1.57 |         12.93 |           0.60 |
| piano           |    30 |     2560 |    69.3 |      98.95 ✗ |         1.02 ✗ |          0.04 |     1.89 |   17.9 |    37.2 |          1.72 |         98.87 |           2.33 |
| piccolo         |    13 |     1800 |   100.0 |       100.00 |           0.00 |          0.00 |        – |      – |       – |          6.93 |        100.00 |              – |
| soprano-sax     |    12 |     1664 |   100.0 |        99.76 |           0.24 |          0.00 |     1.66 |    2.9 |     4.5 |          3.26 |         99.58 |           0.39 |
| steel-guitar    |    16 |     1525 |    96.0 |      84.79 ✗ |        13.97 ✗ |          1.25 |     0.61 |    7.8 |    25.7 |          0.61 |         84.85 |           0.69 |
| strings         |    21 |     2861 |    99.0 |       100.00 |           0.00 |          0.00 |   5.67 ✗ |   13.8 |    16.5 |          5.21 |        100.00 |           4.88 |
| tenor-sax       |    12 |     1658 |   100.0 |        99.34 |         0.66 ✗ |          0.00 |     1.45 |    4.4 |     5.7 |          2.37 |         99.16 |           0.69 |
| trombone        |    14 |     1929 |    99.9 |        99.64 |           0.00 |          0.36 |     0.01 |    4.8 |    22.4 |          0.01 |         99.48 |           0.37 |
| trumpet         |    12 |     1665 |   100.0 |       100.00 |           0.00 |          0.00 |     1.61 |    3.9 |     4.7 |          2.20 |        100.00 |           0.78 |
| tuba            |    14 |     1925 |    99.6 |       100.00 |           0.00 |          0.00 |     0.01 |    1.3 |    28.8 |          0.01 |        100.00 |           0.25 |
| vibraphone      |    13 |     1146 |    96.0 |      98.87 ✗ |           0.00 |          1.13 |     0.02 |    0.1 |    29.9 |          0.03 |         98.43 |           1.68 |
| viola           |    15 |     2057 |    99.8 |        99.76 |           0.05 |          0.19 |        – |      – |       – |          6.98 |         99.56 |              – |
| violin          |    16 |     2203 |   100.0 |       100.00 |           0.00 |          0.00 |        – |      – |       – |          8.61 |        100.00 |              – |

The ten worst notes without them, each in its worst condition:

|   # | Note                    | Condition | True pitch | Readings | Right % | Wrong readings (semitones off ×count) | Median ¢ | Wobble ¢ |
| --: | ----------------------- | --------- | ---------- | -------: | ------: | ------------------------------------- | -------: | -------: |
|   1 | piano/21                | phone mic | A0 -23.6¢  |        0 |       – | –                                     |        – |      0.3 |
|   2 | piano/24                | phone mic | C1 -22.6¢  |        0 |       – | –                                     |        – |      0.1 |
|   3 | bassoon/58              | clean     | A#3 -1.0¢  |      138 |     0.0 | +12 st ×138                           |        – |      6.7 |
|   4 | piano/102               | click     | F#7 +23.9¢ |        5 |     0.0 | -12 st ×5                             |        – |      2.8 |
|   5 | electric-bass/soft/42-2 | phone mic | F#2 -8.2¢  |      114 |    16.7 | +12 st ×94, +63 st ×1                 |     0.17 |      0.4 |
|   6 | steel-guitar/43         | clean     | G2 -2.8¢   |      130 |    16.9 | +12 st ×108                           |     7.70 |      1.1 |
|   7 | steel-guitar/40         | clean     | E2 -3.0¢   |      129 |    18.6 | +12 st ×105                           |     6.92 |      1.4 |
|   8 | electric-bass/soft/42-1 | phone mic | F#2 -8.1¢  |      116 |    19.0 | +12 st ×93, -12 st ×1                 |     0.30 |      0.5 |
|   9 | nylon-guitar/43         | clean     | G2 -2.1¢   |      131 |    28.2 | +12 st ×94                            |     3.48 |      1.8 |
|  10 | nylon-guitar/40         | clean     | E2 -1.6¢   |      131 |    32.1 | +12 st ×89                            |     3.38 |      1.8 |

Made-up tones, every semitone from A0 to C8, clean:

| Timbre           | Notes | Readings | Heard % | Right note % | Octave slips % | Other wrong % | Median ¢ | 95th ¢ | Worst ¢ | Median ¢, all | Shown right % | Shown median ¢ |
| ---------------- | ----: | -------: | ------: | -----------: | -------------: | ------------: | -------: | -----: | ------: | ------------: | ------------: | -------------: |
| bright           |    88 |     3976 |    98.2 |       100.00 |           0.00 |          0.00 |     0.00 |    0.1 |     1.5 |          0.00 |        100.00 |           0.01 |
| odd partials     |    88 |     3979 |    98.3 |       100.00 |           0.00 |          0.00 |     0.00 |    0.2 |     0.2 |          0.00 |        100.00 |           0.02 |
| sine             |    88 |     3983 |    98.4 |       100.00 |           0.00 |          0.00 |     0.00 |    0.5 |     0.7 |          0.00 |        100.00 |           0.06 |
| stretched string |    88 |     3976 |    98.2 |       100.00 |           0.00 |          0.00 |     0.52 |    0.5 |     1.5 |          0.52 |        100.00 |           0.50 |
| weak fundamental |    88 |     3972 |    98.1 |      97.26 ✗ |         2.32 ✗ |          0.43 |     0.00 |    3.8 |    25.8 |          0.00 |         97.68 |           0.09 |

### Tuner after the fixes, 11 December 2026

Branch `claude/lucid-gauss-a67699`: the detector fixes in `packages/sdk/src/input/pitch.ts` and the
sample fixes from `scripts/sounds/samples/retune-samples.ts` ([below](#what-was-fixed)). Full run, all 546 recorded notes
(the organ now counts like any other instrument); the baseline's all-546 figure in brackets.

| Condition  |  Right note % | Octave slips % | Other wrong % |    Median ¢ | 95th ¢ |     Heard % | Shown right % |
| ---------- | ------------: | -------------: | ------------: | ----------: | -----: | ----------: | ------------: |
| clean      | 99.79 (94.72) |    0.15 (5.17) |   0.07 (0.11) | 0.73 (0.68) |    9.3 | 93.7 (94.5) | 99.74 (94.65) |
| click      | 99.06 (92.28) |  0.63 ✗ (5.80) |   0.32 (1.91) | 0.75 (0.70) |    9.8 | 91.5 (91.6) | 99.50 (92.53) |
| phone mic  | 99.64 (94.44) |    0.25 (5.37) |   0.11 (0.19) | 0.77 (0.73) |   10.4 | 93.2 (94.0) | 99.58 (94.41) |
| room noise | 99.63 (94.68) |    0.27 (5.22) |   0.10 (0.11) | 0.93 (0.86) |   11.3 | 85.4 (86.3) | 99.66 (94.68) |

Right note now meets the 99% bar in every condition, and octave slips meet the 0.5% bar in every condition
but the click (0.63%). By register, right note % / octave slips %:

| Octave | clean       | room noise     | click          | phone mic    |
| ------ | ----------- | -------------- | -------------- | ------------ |
| 0      | 100.0 / 0.0 | 100.0 / 0.0    | 100.0 / 0.0    | –            |
| 1      | 99.7 / 0.2  | 99.4 / 0.5 ✗   | 99.4 / 0.5     | 99.7 / 0.2   |
| 2      | 99.8 / 0.2  | 99.0 ✗ / 0.9 ✗ | 99.1 / 0.7 ✗   | 99.1 / 0.8 ✗ |
| 3      | 99.8 / 0.1  | 99.8 / 0.1     | 99.2 / 0.4     | 99.8 / 0.1   |
| 4      | 99.8 / 0.1  | 99.7 / 0.1     | 99.1 / 0.7 ✗   | 99.9 / 0.1   |
| 5      | 99.8 / 0.2  | 99.9 / 0.1     | 99.0 ✗ / 0.7 ✗ | 99.7 / 0.2   |
| 6      | 99.6 / 0.3  | 99.9 / 0.1     | 98.5 ✗ / 1.0 ✗ | 99.6 / 0.4   |
| 7      | 100.0 / 0.0 | 100.0 / 0.0    | 98.1 ✗ / 1.7 ✗ | 99.9 / 0.0   |
| 8      | 100.0 / 0.0 | 100.0 / 0.0    | 100.0 / 0.0    | 100.0 / 0.0  |

**The medians.** Each condition's median is 0.04 to 0.07 cents higher than the baseline's. That is not a
loss of precision: the same readings are measured as before, and more of them now count. The organ's 2,900
readings now name the right note, at a median of 1.7 cents (the comb changes its waveform a little). The
guitars' fading tails were octave slips before and now count as right notes, and those tails are noisier.
Instrument by instrument, clean medians are the baseline's within 0.1 cents, except the bassoon
(2.5 → 2.7) and the contrabass (2.1 → 2.4). One setting did cost precision, a click cut that fired on a
soprano sax's own swells (1.7 → 2.1 cents); it was raised before this run, and the soprano sax is back at
1.7.

#### What was fixed

- **Octave choice** (`octaveBelow` in `pitch.ts`): when YIN's dip at two, three or four times its lag is
  much deeper (by at least 0.013 in its normalised difference, and to under 0.6 of it; three times takes
  0.039), the lower note is read. A click or other short sound in part of the window can fake that, so each
  half of the window must show it too, where the halves are long enough (notes above about 47 Hz). The
  bassoon's A#3 went from 0% to 90% right clean; the low guitar strings, the made-up weak-fundamental tones
  and the electric bass through the phone-mic stand-in are read at their period.
- **The click** (`withoutBurst`): energy is measured in blocks of at least one period of what was heard.
  A burst that rises to twice the level before it and is back near that level within 64 ms is cut out, and
  the longer piece before or after it is read (nothing if both are under 2048 samples). A burst still
  sounding at the window's end is read around until the next windows show whether it went on, so a new
  note reaches the tuner up to 64 ms later than before. With a click running, "other wrong" fell from
  1.91% to 0.32%.
- **Range:** the detector reads up to 4500 Hz (was 4200), so a C8 at its true pitch is in range.
- **The samples:** every organ note and 30 notes more than 10 cents off ([the samples](#what-the-bench-found-in-the-samples-themselves)).

#### Not fixed

1. **Octave slips with a click running, 0.63%.** Mostly bassoon A#3, the low guitar strings E2 and G2 and a
   few wind notes. The click spoils one half of the window, the half-window check can't confirm the octave,
   and the reading stays an octave high (or, on a note with faint lower lines, goes low). Reading only the
   click-free part of every window would cost low notes their reading, so it is left for the next pass,
   together with a spectral check of the lines halfway between the partials (another session's
   measurements found that such a check holds under room noise and on looped samples).
2. **Room noise in octaves 1 and 2** (99.0% right and 0.9% slips in octave 2). The noise fills both
   dips, so the low guitar strings' weak fundamental loses its margin late in the note.
3. **The piano's A0 still reads 12.7 cents sharp.** Its fundamental is 40 to 50 dB down, so the spectral
   refinement finds nothing and YIN's estimate (the stretched partials' spacing) stands. A fit over the
   partials with a stretch term, as `reference.ts` does, should fix it, and the cello's and strings'
   wander (medians 5.6 and 5.7 cents, unchanged) too.
4. **Through the phone-mic stand-in the piano's A0 and C1 still give no reading.** Under 150 Hz is gone,
   and their upper partials are too weak for the detector's level and clarity limits.
5. **The piano's C8 gives no reading.** It is now in range at 4186 Hz, but its steady RMS (0.003) is under
   the detector's minimum level (0.01).
6. **Made-up weak-fundamental G#7 and C8 read an octave low**, as before (2.3% octave slips on that timbre).

### Clock

Report run: each tool for 10 minutes in each condition, one after another (about 2 hours, 14:01 to 16:01, on
a machine shared with other sessions). Slowed asked for 4×; the measured slowdown is in brackets. The hidden
stretch was the minute from 4 minutes in; its own row scores just that minute.

| Tool                          | Run                                               | Clicks | Missing | Doubled | Stacked | Extra | Early >1 ms | Late >2 / >10 / >50 ms | Median offset ms | Worst offset ms | Gaps within 2 ms | 95th gap error ms | Worst gap error ms | Asked late | Bar  |
| ----------------------------- | ------------------------------------------------- | -----: | ------: | ------: | ------: | ----: | ----------: | ---------------------: | ---------------: | --------------: | ---------------: | ----------------: | -----------------: | ---------: | ---- |
| Standard Metronome            | plain                                             |   1199 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Standard Metronome            | slowed (3.1× measured)                            |   1199 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Standard Metronome            | slowed + hidden (3.3× measured)                   |   1199 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
|                               | … while hidden (hidden)                           |    120 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.08 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Timing Trainer                | plain                                             |    403 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.00 |                0.0 |          0 | pass |
| Timing Trainer                | slowed (3.0× measured)                            |    403 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Timing Trainer                | slowed + hidden (3.0× measured)                   |    403 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.00 |                0.0 |          0 | pass |
|                               | … while hidden (hidden)                           |     40 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Chord Play-Along (click only) | plain, 2 audio contexts                           |    899 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Chord Play-Along (click only) | slowed (3.2× measured), 2 audio contexts          |    899 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Chord Play-Along (click only) | slowed + hidden (2.6× measured), 2 audio contexts |    899 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
|                               | … while hidden (hidden)                           |     89 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Looper Pedal's click          | plain                                             |    899 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Looper Pedal's click          | slowed (3.0× measured)                            |    899 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
| Looper Pedal's click          | slowed + hidden (3.0× measured)                   |    899 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.02 |                0.0 |          0 | pass |
|                               | … while hidden (hidden)                           |     90 |       0 |       0 |       0 |     0 |           0 |              0 / 0 / 0 |             0.06 |             0.1 |           100.0% |              0.00 |                0.0 |          0 | pass |

Every run meets the bar, and by a wide margin: no click missing, doubled, stacked or extra in 10,200 clicks;
every attack 0.04 to 0.1 ms after the time asked for; every gap within 0.04 ms of ideal. The tools schedule
each click on the audio clock ahead of time, at least 37 ms ahead (typically 70 to 75 ms) in every run,
slowed ones included, so a slow page only delays the asking, and it never came close to too late. The
0.06 ms offset is the click's own attack shape, not lateness.

To find the margin, one more run slowed the page 20× (13.5 to 15.6× measured), a minute per tool
(`LISTEN_SECONDS=60 LISTEN_CPU=20 LISTEN_CONDITIONS=slowed`): still no problem of any kind, every attack
within 0.1 ms, and each click asked for at least 27 ms ahead. Chord Play-Along's second audio context is an
`OfflineAudioContext` (it renders sound ahead, nothing from it is heard); only the context that plays is
scored.

In the first 10-minute run, stopped before the bench kept raw timings, one Standard Metronome attack came
2.6 ms early: exactly 128 samples, one audio block. It did not happen again in the 12 runs above, so it is
not explained; the bench now lists any attack more than 1 ms early and keeps the audio around it.

### Tap results, 19 December 2026

The shared detector hears quieter beginnings, requires a larger rise above room noise and checks for a
new attack before counting a ringing sound again. A bright attack can follow a fading, less bright
click even when the new attack is quieter. The detector still reports the click itself. Each exercise
decides how to score it. Timing Trainer, Rhythm Reading and Trade Fours pass microphone attacks on
to their timing logic. Polyrhythm Trainer also compares them with its own notes.

Full run against the same seeded inputs and matcher as the [original run](#tap). Each pair is before → after.
Timing is the 95th percentile absolute error among matched hits.

| Simulated condition | Expected hits | Found | Extra attacks | Timing (ms) |
| --- | ---: | ---: | ---: | ---: |
| Quiet | 3,024 | 100% → 100% | 639 → 4 | 18.79 → 3.90 |
| Noise | 3,024 | 75.2% → 74.1% | 500 → 35 | 8.96 → 8.92 |
| With a click | 2,160 | 71.8% → 86.1% | 230 → 19 | 23.81 → 8.87 |
| Phone filter | 3,024 | 96.8% → 100% | 678 → 30 | 18.92 → 3.38 |

The quietest hits over a click improved from 54.4% to 79.2%. In noise the stricter floor lost some
quiet hits (25.7% → 22.4%) while removing 465 extra attacks overall. Both louder levels in noise
still had 100% recall. Timing with noise or a click remains above 5 ms. The recorded clap's quiet
lead-in still causes late readings. These are simulated signals, with no physical microphone or speaker.

A backing-click-only control expects exactly one onset per click. With a decoder the tests also set
regression limits for each condition, allowing 12 ms in noise and over a click until those meet the
5 ms goal. The separate clap tests cover repeated hits 80 ms apart at 44.1, 48 and 96 kHz.

### Tap

Full run. ✗ marks a 95th percentile past the bar's 5 ms.

| Attack | Condition     | Taps | Found % | Extra | Median offset ms | SD ms | 95th from median ms | 95th ms | Worst ms |
| ------ | ------------- | ---: | ------: | ----: | ---------------: | ----: | ------------------: | ------: | -------: |
| all    | quiet room    | 3024 |   100.0 |   639 |            -0.08 |  6.37 |               18.88 | 18.79 ✗ |    24.56 |
| all    | noisy room    | 3024 |    75.2 |   500 |             0.02 |  4.61 |                8.94 |  8.96 ✗ |    24.73 |
| all    | click running | 2160 |    71.8 |   230 |             0.06 |  7.48 |               23.75 | 23.81 ✗ |    24.87 |
| all    | phone mic     | 3024 |    96.8 |   678 |             0.00 |  5.75 |               18.92 | 18.92 ✗ |    24.65 |

By attack:

| Attack      | Condition     | Taps | Found % | Extra | Median offset ms | SD ms | 95th from median ms | 95th ms | Worst ms |
| ----------- | ------------- | ---: | ------: | ----: | ---------------: | ----: | ------------------: | ------: | -------: |
| beep click  | quiet room    |  432 |   100.0 |     0 |            -0.21 |  0.49 |                0.98 |    1.06 |     1.23 |
| beep click  | noisy room    |  432 |    69.9 |    34 |            -0.21 |  1.33 |                0.92 |    1.02 |    20.46 |
| beep click  | phone mic     |  432 |   100.0 |     0 |            -0.18 |  0.48 |                0.93 |    0.98 |     1.19 |
| wood click  | quiet room    |  432 |   100.0 |     0 |            -0.29 |  0.48 |                0.94 |    1.10 |     1.25 |
| wood click  | noisy room    |  432 |    67.8 |    41 |            -0.21 |  1.74 |                0.85 |    1.02 |    20.46 |
| wood click  | phone mic     |  432 |   100.0 |     0 |            -0.08 |  0.54 |                1.04 |    1.04 |     1.21 |
| clap (made) | quiet room    |  432 |   100.0 |     0 |            -0.06 |  0.96 |                2.06 |    2.00 |     5.44 |
| clap (made) | noisy room    |  432 |    72.0 |    32 |             0.04 |  1.83 |                1.92 |    1.96 |    20.46 |
| clap (made) | click running |  432 |    71.3 |     0 |             0.05 |  1.14 |                2.32 |    2.37 |     8.23 |
| clap (made) | phone mic     |  432 |    99.8 |     0 |             0.06 |  1.07 |                2.31 |    2.37 |     5.44 |
| clap (kit)  | quiet room    |  432 |   100.0 |   225 |             0.54 | 11.09 |               23.79 | 24.33 ✗ |    24.56 |
| clap (kit)  | noisy room    |  432 |    80.8 |   171 |             8.23 |  8.65 |               16.21 | 24.42 ✗ |    24.73 |
| clap (kit)  | click running |  432 |    72.0 |    35 |             7.73 | 11.29 |               16.81 | 24.54 ✗ |    24.87 |
| clap (kit)  | phone mic     |  432 |   100.0 |   217 |             0.76 | 10.84 |               23.66 | 24.42 ✗ |    24.65 |
| claves      | quiet room    |  432 |   100.0 |     0 |            -0.10 |  0.57 |                1.10 |    1.08 |     1.21 |
| claves      | noisy room    |  432 |    99.8 |    21 |             0.10 |  1.35 |                2.00 |    2.10 |    20.46 |
| claves      | click running |  432 |    75.5 |     0 |            -0.06 |  0.59 |                1.13 |    1.10 |     1.69 |
| claves      | phone mic     |  432 |   100.0 |     0 |            -0.06 |  0.56 |                1.08 |    1.08 |     1.17 |
| rim         | quiet room    |  432 |   100.0 |     0 |            -0.02 |  8.77 |               18.73 | 18.71 ✗ |    19.00 |
| rim         | noisy room    |  432 |    67.6 |    15 |             0.07 |  2.17 |                2.51 |    2.58 |    20.46 |
| rim         | click running |  432 |    69.9 |     0 |             0.04 |  8.26 |               18.56 | 18.60 ✗ |    18.90 |
| rim         | phone mic     |  432 |    77.8 |    53 |            -0.06 |  6.56 |               18.85 | 18.79 ✗ |    18.96 |
| woodblock   | quiet room    |  432 |   100.0 |   414 |            -0.04 |  1.55 |                3.35 |    3.31 |     3.54 |
| woodblock   | noisy room    |  432 |    68.5 |   186 |            -0.19 |  1.52 |                1.00 |    1.10 |    20.46 |
| woodblock   | click running |  432 |    70.1 |   195 |             0.02 |  1.81 |                4.00 |    4.02 |     4.56 |
| woodblock   | phone mic     |  432 |   100.0 |   408 |             0.04 |  1.55 |                3.35 |    3.40 |     3.71 |

By level, all attacks:

| Level     | Condition     | Taps | Found % | Extra | Median offset ms | SD ms | 95th from median ms | 95th ms | Worst ms |
| --------- | ------------- | ---: | ------: | ----: | ---------------: | ----: | ------------------: | ------: | -------: |
| peak 0.5  | quiet room    | 1008 |   100.0 |   288 |            -0.62 |  0.45 |                0.77 |    1.35 |     2.60 |
| peak 0.5  | noisy room    | 1008 |   100.0 |   311 |            -0.25 |  0.45 |                0.85 |    1.02 |     1.23 |
| peak 0.5  | click running |  720 |    94.2 |   127 |            -0.33 |  6.91 |               24.12 | 23.79 ✗ |    24.83 |
| peak 0.5  | phone mic     | 1008 |   100.0 |   302 |            -0.44 |  0.39 |                0.67 |    1.10 |     1.27 |
| peak 0.2  | quiet room    | 1008 |   100.0 |   225 |            -0.10 |  1.96 |                7.60 |  7.50 ✗ |     8.67 |
| peak 0.2  | noisy room    | 1008 |    99.9 |    81 |             0.21 |  3.16 |                8.71 |  8.92 ✗ |    20.46 |
| peak 0.2  | click running |  720 |    66.7 |   103 |            -0.02 |  2.60 |                7.94 |  7.92 ✗ |     8.87 |
| peak 0.2  | phone mic     | 1008 |   100.0 |   232 |             0.02 |  2.04 |                7.58 |  7.60 ✗ |     8.69 |
| peak 0.06 | quiet room    | 1008 |   100.0 |   126 |             1.12 |  9.27 |               22.96 | 24.08 ✗ |    24.56 |
| peak 0.06 | noisy room    | 1008 |    25.7 |   108 |             1.71 | 10.52 |               22.75 | 24.46 ✗ |    24.73 |
| peak 0.06 | click running |  720 |    54.4 |     0 |             2.58 |  9.69 |               21.73 | 24.31 ✗ |    24.87 |
| peak 0.06 | phone mic     | 1008 |    90.4 |   144 |             1.02 |  8.89 |               23.12 | 24.15 ✗ |    24.65 |

What it shows:

- **The detector adds no fixed delay** (median offset within 0.1 ms over all attacks, within 0.6 ms for
  each sound in a quiet room) and places clicks, claves and a made clap within 5 ms in a quiet room. Loud
  taps (peak 0.5) are within 1.4 ms except over the running click.
- **The kit's clap and rim miss by 19 to 24 ms.** Each has a quiet lead-in with the main burst 18 to 26 ms
  later, so a quiet one is first heard at the burst, and a loud clap is often counted twice (the lead-in, then
  the burst). Real claps are not these samples; a phone sitting should check real ones.
- **One hit can count twice:** the woodblock's own second knock, about 54 ms on, gives almost every hit an
  extra onset (414 extra for 432 taps).
- **Quiet taps get lost.** At a peak of 0.06 a noisy room hides three in four. Over the running click
  (its peak 0.15), 28% of all taps go unheard, and 46% of the quietest.

### Chords

Full run: 432 chords, four conditions on the mic path, two on the recording path, on the samples as fixed on
11 December (main `c93bce59`: the one electric guitar note these chords use that changed moved the figures by
under 3 points).

| Instrument      | Condition  | Chords | Mic right % | Mic ever right % | Mic tone missing % | Mic extra tone % | Chart right % | Chart root right % | Chart empty % | Guess right % |
| --------------- | ---------- | -----: | ----------: | ---------------: | -----------------: | ---------------: | ------------: | -----------------: | ------------: | ------------: |
| nylon-guitar    | clean      |    108 |        33.1 |             81.5 |               22.8 |             45.2 |          88.0 |               98.1 |           0.0 |          75.0 |
| nylon-guitar    | room noise |    108 |        33.1 |             83.3 |               22.6 |             46.1 |             – |                  – |             – |             – |
| nylon-guitar    | click      |    108 |        33.7 |             82.4 |               21.7 |             46.2 |             – |                  – |             – |             – |
| nylon-guitar    | phone mic  |    108 |        19.0 |             50.9 |               20.2 |             66.9 |          88.0 |               98.1 |           0.0 |          74.1 |
| steel-guitar    | clean      |    108 |         7.7 |             24.1 |                0.0 |             92.3 |          91.7 |              100.0 |           0.0 |          64.8 |
| steel-guitar    | room noise |    108 |         7.7 |             24.1 |                0.0 |             92.3 |             – |                  – |             – |             – |
| steel-guitar    | click      |    108 |         7.8 |             24.1 |                0.0 |             92.2 |             – |                  – |             – |             – |
| steel-guitar    | phone mic  |    108 |         7.5 |             22.2 |                0.0 |             92.5 |          90.7 |              100.0 |           0.0 |          59.3 |
| electric-guitar | clean      |    108 |         1.7 |             11.1 |                0.0 |             98.3 |          96.3 |              100.0 |           0.0 |          44.4 |
| electric-guitar | room noise |    108 |         1.4 |             10.2 |                0.0 |             98.6 |             – |                  – |             – |             – |
| electric-guitar | click      |    108 |         1.6 |             10.2 |                0.0 |             98.4 |             – |                  – |             – |             – |
| electric-guitar | phone mic  |    108 |         0.8 |              4.6 |                0.2 |             99.2 |          93.5 |              100.0 |           0.0 |          42.6 |
| piano           | clean      |    108 |        42.3 |             83.3 |               35.6 |             33.5 |          67.6 |              100.0 |           0.0 |          92.6 |
| piano           | room noise |    108 |        42.5 |             82.4 |               34.0 |             34.4 |             – |                  – |             – |             – |
| piano           | click      |    108 |        41.2 |             83.3 |               35.6 |             35.9 |             – |                  – |             – |             – |
| piano           | phone mic  |    108 |        42.0 |             83.3 |               34.6 |             34.8 |          68.5 |              100.0 |           0.0 |          96.3 |
| all             | clean      |    432 |        21.2 |             50.0 |               14.6 |             67.3 |          85.9 |               99.5 |           0.0 |          69.2 |
| all             | room noise |    432 |        21.2 |             50.0 |               14.1 |             67.9 |             – |                  – |             – |             – |
| all             | click      |    432 |        21.1 |             50.0 |               14.3 |             68.2 |             – |                  – |             – |             – |
| all             | phone mic  |    432 |        17.3 |             40.3 |               13.8 |             73.3 |          85.2 |               99.5 |           0.0 |          68.1 |

By kind of chord, clean (Right %, guitar: mic, chart, guess; piano: mic, chart, guess.):

| Kind                   | guitar mic | guitar chart | guitar guess | piano mic | piano chart | piano guess |
| ---------------------- | ---------: | -----------: | -----------: | --------: | ----------: | ----------: |
| major (no suffix)      |       23.1 |        100.0 |         83.3 |      38.3 |       100.0 |        91.7 |
| minor (m)              |       23.1 |        100.0 |         69.4 |      38.9 |       100.0 |        91.7 |
| diminished (dim)       |        5.4 |        100.0 |         47.2 |      45.6 |        91.7 |       100.0 |
| augmented (aug)        |        4.4 |         97.2 |         58.3 |      45.0 |        66.7 |       100.0 |
| major 7 (maj7)         |       15.4 |         33.3 |         33.3 |      32.2 |        25.0 |        66.7 |
| dominant 7 (7)         |       21.1 |        100.0 |         61.1 |      57.8 |        66.7 |       100.0 |
| minor 7 (m7)           |       23.7 |        100.0 |         55.6 |      40.0 |        33.3 |        91.7 |
| half-diminished (m7b5) |        4.8 |        100.0 |         77.8 |      41.7 |        66.7 |       100.0 |
| diminished 7 (dim7)    |        6.5 |         97.2 |         66.7 |      41.7 |        58.3 |        91.7 |

Chord by chord, mic path, clean: readings right %, guitar / piano.

| Root |     maj |       m |    dim |     aug |    maj7 |        7 |      m7 |   m7b5 |    dim7 |
| ---- | ------: | ------: | -----: | ------: | ------: | -------: | ------: | -----: | ------: |
| C    | 20 / 53 | 22 / 73 | 4 / 27 |  0 / 27 | 16 / 27 |  20 / 47 | 29 / 87 | 4 / 27 |  2 / 27 |
| C#   | 27 / 80 | 24 / 60 | 4 / 27 |  0 / 27 | 20 / 33 |  29 / 53 | 27 / 60 | 4 / 27 |  4 / 27 |
| D    | 24 / 27 | 20 / 27 | 4 / 67 |  0 / 47 | 20 / 27 |  22 / 27 | 27 / 27 | 7 / 40 |  7 / 53 |
| Eb   | 33 / 27 | 33 / 27 | 4 / 53 |  0 / 47 | 22 / 27 |  22 / 27 | 29 / 27 | 4 / 40 |  4 / 47 |
| E    |  0 / 13 |  4 / 20 | 7 / 60 | 11 / 40 |  0 / 20 |   0 / 20 |  0 / 20 | 0 / 53 |  4 / 47 |
| F    |  29 / 0 |  20 / 7 |  2 / 0 |  16 / 0 |   4 / 0 | 22 / 100 |  20 / 7 |  0 / 0 |   0 / 0 |
| F#   |  27 / 0 |  20 / 7 | 16 / 0 |   9 / 0 |   2 / 0 |  20 / 93 |  20 / 7 | 16 / 0 |  16 / 0 |
| G    |  29 / 0 |  27 / 7 | 11 / 0 |   9 / 0 |  16 / 0 |  27 / 80 |  27 / 7 | 13 / 0 |  20 / 0 |
| Ab   | 22 / 73 | 29 / 73 | 7 / 73 |  4 / 73 | 18 / 80 |  22 / 67 | 27 / 73 | 9 / 73 | 18 / 67 |
| A    | 20 / 80 | 22 / 73 | 2 / 73 |  0 / 80 | 20 / 80 |  22 / 80 | 24 / 80 | 0 / 80 |  0 / 67 |
| Bb   | 22 / 60 | 27 / 47 | 0 / 80 | 4 / 100 | 22 / 60 |  22 / 60 | 24 / 47 | 0 / 80 |  0 / 80 |
| B    | 24 / 47 | 29 / 47 | 2 / 87 | 0 / 100 | 24 / 33 |  24 / 40 | 31 / 40 | 0 / 80 |  2 / 87 |

Chord by chord, chart, clean: guitars named right of three; piano ✓, or what it was named.

| Root |     maj |       m |      dim |      aug |     maj7 |        7 |        m7 |        m7b5 |        dim7 |
| ---- | ------: | ------: | -------: | -------: | -------: | -------: | --------: | ----------: | ----------: |
| C    | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ |  1/3 · C |  3/3 · C |  3/3 · Cm |     3/3 · ✓ |  3/3 · Cdim |
| C#   | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ | 2/3 · Db | 3/3 · Db | 3/3 · Dbm |     3/3 · ✓ | 3/3 · Dbdim |
| D    | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · D |  1/3 · D |  3/3 · D |  3/3 · Dm |  3/3 · Ddim |     3/3 · ✓ |
| Eb   | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ | 2/3 · Eb |  1/3 · ✓ | 3/3 · Eb | 3/3 · Ebm | 3/3 · Ebdim |   2/3 · Ebm |
| E    | 3/3 · ✓ | 3/3 · ✓ | 3/3 · Em |  3/3 · E |  1/3 · ✓ |  3/3 · ✓ |   3/3 · ✓ |     3/3 · ✓ |    3/3 · Em |
| F    | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · F |  1/3 · ✓ |  3/3 · ✓ |   3/3 · ✓ |     3/3 · ✓ |     3/3 · ✓ |
| F#   | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ | 1/3 · F# |  3/3 · ✓ |   3/3 · ✓ |     3/3 · ✓ |     3/3 · ✓ |
| G    | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ |  1/3 · G |  3/3 · ✓ |   3/3 · ✓ |  3/3 · Gdim |     3/3 · ✓ |
| Ab   | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ | 0/3 · Ab |  3/3 · ✓ | 3/3 · Abm |     3/3 · ✓ |     3/3 · ✓ |
| A    | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ |  0/3 · A |  3/3 · ✓ |  3/3 · Am |     3/3 · ✓ |     3/3 · ✓ |
| Bb   | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ | 1/3 · Bb |  3/3 · ✓ | 3/3 · Bbm |     3/3 · ✓ | 3/3 · Bbdim |
| B    | 3/3 · ✓ | 3/3 · ✓ |  3/3 · ✓ |  3/3 · ✓ |  2/3 · B |  3/3 · ✓ |  3/3 · Bm |  3/3 · Bdim |     3/3 · ✓ |

What the chart says instead, all conditions: Abmaj7 → Ab ×8, Amaj7 → A ×8, Cmaj7 → C ×7, Bbmaj7 → Bb ×6, Dmaj7 → D ×6, F#maj7 → F# ×6, Gmaj7 → G ×6, Ebmaj7 → Eb ×5, Bmaj7 → B ×4, C#maj7 → Db ×4, Emaj7 → E ×4, Fmaj7 → F ×4, Abm7 → Abm ×2, Am7 → Am ×2, Bbdim7 → Bbdim ×2, Bbm7 → Bbm ×2, Bm7 → Bm ×2, Bm7b5 → Bdim ×2, C#7 → Db ×2, C#dim7 → Dbdim ×2, C#m7 → Dbm ×2, C7 → C ×2, Cdim7 → Cdim ×2, Cm7 → Cm ×2, D7 → D ×2

What the mic path hears wrong, clean:

- guitar: tones that don't belong (share of readings) 9 36.7%, 5 34.3%, b9 23.7%, 4 22.3%, 3 21.2%; chord tones not heard 3 4.0%, b3 3.6%, maj7 0.2%, b7 0.2%, 6/bb7 0.0%.
- piano: tones that don't belong (share of readings) b7 18.8%, 5 16.7%, 3 11.7%, maj7 2.9%, b9 1.5%; chord tones not heard 5 14.9%, b3 7.4%, b5 6.2%, b7 4.8%, 3 2.8%.

## Latency, 16 December 2026

Report run (`npm run listen:latency`): 60 s play phases, one output at a time, branch
`claude/rhythm-timing-headphones-aa8f33` at `d0b1f1d8` plus the uncommitted accuracy page, Chromium 159 muted
headless on macOS. **The outputs are simulated** (see [the bench](#latency-bench)). Errors are signed
(positive = late) unless marked |…|. Every check passed. The wired output's first attempt lost its browser
page mid-run (Playwright: "Target page, context or browser has been closed", while another session's heavy
run was queued); it was rerun alone and passed, and the other four are from the full run.

| Output        | L ms | Browser reports, output / base ms | SDK used before ms | Before: tap, visual ms | Measured, exact taps ms | Measured, ±15 ms taps ms (spread) | After: tap \|median\| / 95th ms | After: visual \|median\| / 95th ms | Light drift ms/min (± SE) | Kept after reload | Bench dispatch median / 95th ms |
| ------------- | ---: | --------------------------------: | -----------------: | ---------------------: | ----------------------: | --------------------------------: | ------------------------------: | ---------------------------------: | ------------------------: | ----------------- | ------------------------------: |
| speaker       |   30 |                        16.0 / 5.3 |               16.0 |            +16.7, −8.0 |                 32 (+2) |                     41 (+11, 2.7) |                       1.3 / 2.7 |                         8.0 / 11.3 |            +6.45 (± 2.01) | yes, 32 ms        |                     1.33 / 2.67 |
| wired         |   12 |                        16.0 / 5.3 |               16.0 |             −2.0, +7.3 |                 15 (+3) |                      15 (+3, 9.3) |                       1.7 / 3.0 |                         9.3 / 13.3 |            +3.77 (± 2.01) | yes, 15 ms        |                     1.33 / 2.10 |
| bluetooth-150 |  150 |                        16.0 / 5.3 |               16.0 |         +136.7, −134.3 |                152 (+2) |                    161 (+11, 5.3) |                       1.3 / 2.7 |                         4.7 / 14.7 |            +4.80 (± 2.23) | yes, 152 ms       |                     0.75 / 2.00 |
| bluetooth-200 |  200 |                        16.0 / 5.3 |               16.0 |         +186.7, −180.7 |                203 (+3) |                     201 (+1, 4.0) |                       1.7 / 3.0 |                         9.3 / 14.0 |            +3.76 (± 2.36) | yes, 203 ms       |                     1.33 / 2.00 |
| bluetooth-250 |  250 |                        16.0 / 5.3 |               16.0 |         +236.7, −239.3 |                253 (+3) |                     251 (+1, 6.7) |                       1.0 / 3.0 |                         4.0 / 16.0 |            +3.05 (± 2.75) | yes, 253 ms       |                     1.33 / 2.00 |

81 beats tapped per play phase, 85 lights, 180 bench taps per output. The tool's own score
(`lab.score.drift`) agrees with the bench's to a millisecond: after measuring, median |offset| 1 to 2 ms and
95th 3 ms on every output. Before measuring, the tool paired none of the 81 beats on the 250 ms output (its
window is 200 ms): unmeasured, that player is told they missed every beat.

What it shows:

- **Measuring works as claimed on every simulated output.** Exact taps land 2 to 3 ms over L, which is the
  bench's own lateness (each tap goes out on the first audio-clock step at or after its target, 0 to
  5.3 ms late, and the tool reads the same clock), not the feature's. A steady person's ±15 ms scatter
  moves the median of 8 taps by 1 to 11 ms (the same seeds every run). After measuring, an on-time tap reads
  within 3 ms; a light lands within 16 ms of the heard click, with no fixed lead or lag (signed medians
  −3.3 to +9.3 ms, inside the −8 to +17 ms a 60 Hz frame and Tone.Draw's 8 ms anticipation allow).
- **Light drift is the screen's phase, not the SDK.** Each light's error is a slowly sliding pattern
  bounded by one frame: the screen's refresh and the audio clock run tens of parts per million apart, so
  over 60 s the fitted slope reads up to 6.5 ms/min either way and wraps back within the frame. Nothing in
  the SDK accumulates (each light is `draw.schedule(update, time + offset)`), so the drift check allows
  2 ms/min plus 3 standard errors; a run long enough to wrap (5 minutes or more) is needed to test 2 ms/min
  itself.
- **Two presses of ten were lost** in the report run (the 150 ms and wired outputs; the earlier run
  lost three): no click event reached the frame and no dialog opened; a second press opened it. It
  happens right after the tool's content changes height (Advanced just opened, or the
  timing line rewritten after a measurement). The app's page had only the tool's iframe at the button's
  centre, so nothing covered it. The likely cause: the app resizes the iframe to the tool's reported height a
  moment later, so the press and release land on different spots and no click fires. A person pressing within
  that moment would see the same; the bench presses again and records it.

## What misses the targets, worst first

Against the plan's proposed targets, as found by the baseline. The tuner items were worked on 11 December:
see [after the fixes](#tuner-after-the-fixes-11-december-2026) for what is fixed and what is not.

**Click.** Nothing misses: every tool meets the bar in every run, including the 10-minute runs with the
processor slowed and a hidden minute. What the bench could not test, so is not yet shown to meet it:

1. **Chrome's own background-tab throttling.** Headless Chromium cannot hide a tab, so the hidden runs send
   only the visibility signal. The clocks should not mind a real hidden tab: Tone's transport ticks from a
   Web Worker (its default `clockSource`), about every 50 ms, and asks about 70 ms ahead, and Chrome spares
   workers and pages playing sound from its background-timer throttling. Measuring it needs a headed browser
   (heard, so not in these tests) or plan task 1.3's real-device sitting.
2. **After the browser:** output latency, Bluetooth and the system mixer, on a real phone and laptop (1.3).
3. **The Looper's loop and Chord Play-Along's band** are not scored, only their clicks.
4. **One unexplained early click** (2.6 ms, exactly one audio block) in a run before the bench kept raw
   data; not seen again in 10,200 clicks since.

**Tuner.** Without the organ samples, right note is 98.6% clean (target 99%), 96.1% with a click running,
97.7% through the phone-mic stand-in; octave slips 1.25%, 1.85% and 2.17% (target under 0.5%). The median
error meets its target in every condition (0.67 to 0.86 cents), and from octave 4 up the right-note figure
does too, except with a click. Worst first:

1. **Low notes with a weak fundamental read an octave high.** The bassoon's A#3 on every reading (its
   fundamental is 25 dB under its second harmonic); the low E2 to A#2 of the nylon and steel guitars on 47%
   and 56% of readings (on the nylon E2, from about a second into the note, as the fundamental fades); the
   electric bass through the phone-mic stand-in on 9.6% (the band limit takes away its fundamental); the
   made-up "weak fundamental" tones. Octave 2 is 96.1% right clean and 89.9% through the phone mic. The
   bassoon's third harmonic is still strong, so its period is not ambiguous; the detector likely stops at
   the first dip under its threshold, the second harmonic's period.
2. **A running click is read as the note.** With the SDK's beep at the note's level, 2.0% of readings name
   another note, mostly D6 or A6, the beep's own two pitches (counted on three notes), on notes that die
   away under it: vibraphone 12.5%, banjo 11.7%, acoustic bass 10.4%, marimba 7.5%, electric guitar 4.3%,
   electric piano 3.5%. The
   display follows them (shown right 96.4%). Octaves 3 to 6 drop to 95.8–97.6% right.
3. **The organ is read an octave low** on 87% of readings, because every organ sample also sounds an octave
   lower (see below). A decision more than a bug: name the key played, or the octave the waveform repeats at.
4. **Low and bowed notes wander by several cents from frame to frame.** On a steady cello C2 the readings
   swing ±20 to 30 cents between frames while the note's partials together hold within 3 cents: the reading
   follows the fundamental's own spectral peak, which wanders. Steady-note medians: strings 5.7, cello 5.6,
   French horn 3.7, bassoon 2.5, acoustic bass 2.4, contrabass 2.1 cents; octave 1 as a whole 2.2. The
   display's smoothing brings the cello to 2.8 but leaves the strings at 4.9.
5. **The piano's lowest notes read sharp of the string**: A0 by 12.8 cents (its fundamental is almost silent
   and its upper partials stretched; what a tuner should call the pitch of A0 is partly a definition). The
   made-up weak-fundamental tones in octave 0 read 13 to 17 cents off (the A#0, made 36 cents flat, is then
   named A on 32% of readings).
6. **Through the phone-mic stand-in the piano's A0 and C1 give no reading at all.**
7. **Nothing above 4200 Hz is read** (the detector's ceiling): the piano's top C8 sample, at 4333 Hz, never.
   Made-up weak-fundamental G#7 and C8 read an octave low, and with a click the piano's F#7 does too.
8. **In a noisy room plucked notes go blank sooner** (not a target, but felt): readings on the tail drop,
   so heard falls from 78 to 39% on the banjo, 69 to 51% on the piano and 80 to 56% on the acoustic bass.

**Tap** (11 December, before the [19 December fix](#tap-results-19-december-2026) for soft taps and double counts). Over every attack the 95th percentile is 19 ms in a quiet room, so the bar's 5 ms is missed; it
is met for clicks, claves and the made clap, and for loud taps without a running click. Worst first:

1. **A click running at the same time**: 28% of taps unheard, more the quieter the tap.
2. **Sounds with two bursts** (the kit's clap and rim, the woodblock): timed up to 25 ms late, or counted twice.
3. **A noisy room** hides most quiet taps.

**Chords.** No target exists yet. Worst first:

1. **The live mic path rarely names a chord on guitar.** Every chord tone is heard on steel and electric
   guitar, but over 90% of readings also name a note that isn't in the chord (mostly the 9th, the 5th and the
   b9, which look like the strings' own overtones), so Chord Change Minute would seldom say "That's C". Nylon:
   33% of readings right; piano: 42%, where a quiet chord tone is often missed under the bass.
2. **The recording path calls a major 7th plain major**: a third of guitar maj7s and a quarter of piano ones
   are named right.
3. **The recording path on piano** also drops the seventh of most minor sevenths and of some dominant and
   diminished ones (chart 68% right, the guess 93%). On guitar the chart (88 to 96%, root 98 to 100%) does
   far better than the guess from the fullest group of notes (43 to 75%).

## What the bench found in the samples themselves

Fixed on 11 December by `scripts/sounds/samples/retune-samples.ts` (`npx tsx scripts/sounds/samples/retune-samples.ts --dry` lists
anything left). Bryan has not listened to the changed notes yet.

- **Every organ sample also sounded an octave lower: fixed.** Each organ note is a drawbar registration on
  the key played. Partials 1, 2, 3, 4, 5, 6 and 8 are strong and the 7th is missing, plus lines at ½ and
  1½ times the key, the 16-foot and 5⅓-foot drawbars, as loud as the partials. Those two lines made the
  waveform repeat an octave down, so the tuner named that octave on 87% of readings. They are a separate
  stop, not the note's fundamental, so they were taken out with a comb (the note plus itself one period
  later, halved) instead of moving every file down an octave in the manifest. The 8-foot series is
  untouched and each note keeps its loudness, but the low organ sounds lighter (in C2 the two lines carried
  about 40% of the energy). The tuner now names the key on 99.9% of organ readings. The piano's top C8 had a
  line at 1½ times its pitch and was combed the same way. So were seven notes whose fainter lines of the same
  kind (within 27 dB) pulled the tuner down: tuba B1 and D2, trombone E3 and E4, piano F#7, upright bass soft
  G3, double bass G1. The bench's reference now reports each note's share of such lines (`lowerLine`).
- **30 files were more than 10 cents off their name: fixed.** They were resampled by the measured cents,
  keeping their loudness and the time of their attack: the piano's stretch-tuned ends (A0 −24, C1 −23,
  C7 +23, F#7 +24, A7 +38 and C8 about +100 cents, once its lower line was gone), the acoustic bass's D#1,
  A#1 and C1, the electric bass's E1 and C2, the banjo's F#3 and A3, the bassoon's A#1 and C#2, and the
  electric guitar's A#2 and A#5. One stays listed: the upright bass's loud D#1 (`acoustic-bass/loud/27-2`)
  wanders, and where the bench measures it depends on how long its steady part is (−23 cents over its first
  second, −27 over the first quarter). It was moved by +23 cents and left there.
- **197 of the 546 notes have vibrato or a wandering pitch** (wobble over 3 cents): bowed strings,
  winds and the choir. Their true pitch is the centre of the vibrato.
- **The marimba's top five notes die away within a quarter second**, too short for a steady part.
