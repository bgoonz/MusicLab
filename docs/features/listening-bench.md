# Listening bench

Two benches that let a session check the click and the tuner without ears: tasks 0.2 and 0.3 of the
[professional tool plan](../plans/professional-tool.md). They only measure; they change nothing in a tool,
the SDK or the app, and they make no sound. First baseline: 11 December 2026, branch
`claude/gallant-gates-e31af6`.

## Commands

| Bench | Short run (goes with the other tests)                                                                                 | Report run                                                                               | Results                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Tuner | `npx vitest run tests/bench/tuner.test.ts`, about 40 s; also part of the root `npx vitest run`                        | `npm run listen:tuner`, about 11 minutes                                                 | `.cache/listening-bench/tuner-report.md` (short: `tuner-report-short.md`) |
| Clock | `npx playwright test tests/e2e/listening-clock.spec.ts`, 12 runs of 12 s, about 3 minutes; also part of the e2e suite | `npm run listen:clock`, 12 runs of 10 minutes, about 2 hours, through `scripts/heavy.sh` | `.cache/listening-bench/clock/600s/report.md` (short: `clock/12s/`)       |

- Both write to the git-ignored `.cache/listening-bench/`. The reports are Markdown: copy tables from them.
- The clock bench starts the e2e dev servers. If another session's server holds 5173/5174, use spare
  ports, e.g. `E2E_APP_PORT=5447 E2E_SANDBOX_PORT=5448 npm run listen:clock`.
- Clock settings: `LISTEN_SECONDS` (run length, default 12), `LISTEN_CPU` (how much slower the slowed
  runs are, default 4), `LISTEN_TOOLS` and `LISTEN_CONDITIONS` (comma lists, to run fewer).
- The benches fail only when they are broken themselves (the tuner's reference isn't exact, a condition gave
  no readings, no click was asked for or heard). Misses against the targets are marked in the reports.

## Tuner bench

**What it feeds.** The real `detectPitch` (`packages/sdk/src/input/pitch.ts`), framed the way the app's
microphone worklet frames it (`apps/web/src/sandbox/input.ts`: the last 8192 samples every 1024, at 48 kHz,
readings kept at clarity 0.85 and above), named with the SDK's `tune()`. "Readings" are what
`lab.mic.onPitch` gets. "Shown" is what the Chromatic Tuner's display then shows: the same pitch follower,
note hold and idle timeout as `<lab-tuner>` (`packages/sdk/src/ui/elements/tuner.ts`).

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

## What misses the targets, worst first

Against the plan's proposed targets. Nothing here was fixed: the plan's later tasks decide what to change.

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

## What the bench found in the samples themselves

- **Every organ sample also sounds an octave lower.** Each organ note carries lines halfway between its
  partials (a 16-foot or quint rank), so its waveform repeats an octave below the key played, and the tuner
  names that lower octave on 87% of readings. Whether a tuner should name the key played or the octave it
  hears is a decision; the tables show the numbers with and without these samples. The piano's top C8 also
  has such a line (1½ times its pitch, 5 dB under it).
- **30 files are more than 10 cents off the note in their name.** The piano's ends follow stretch tuning
  (A0 −24, C1 −23, C7 +23, F#7 +24, A7 +38 and C8 +60 cents); the acoustic bass's D#1 is 23 to 30 cents
  flat in every layer and its soft A#1 23 flat; the electric bass's E1 is 16 to 17 sharp; the banjo's F#3
  and A3 16 flat; the bassoon's C#2 19 sharp. A tool that plays these notes as a reference pitch plays them
  that far off. The full list is in the report.
- **The piano's top C8 sounds at 4333 Hz**, above the pitch detector's 4200 Hz ceiling, so it is never read.
- **197 of the 546 notes have vibrato or a wandering pitch** (wobble over 3 cents): bowed strings,
  winds and the choir. Their true pitch is the centre of the vibrato.
- **The marimba's top five notes die away within a quarter second**, too short for a steady part.
