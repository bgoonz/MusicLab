# Better listening: what the microphone could understand next

Researched 29 December 2026. Nothing built. Covers rows 3, 8, 16 and 23 of the [ranked list](../README.md#ranked) and
the misses in the [listening bench](../../features/tools/listening-bench.md). Some numbers come from throwaway scripts run
outside the repo, on the bench's own sounds and on real guitar recordings already on this Mac. They are marked
**Tried**. They show what is possible; they are not bench results. Other labels: **Checked** (source or code read),
**Reported** (someone's claim, or read only in a search extract), **Estimate** (working shown).

## Short answer

Ranked by value for effort:

1. **Fix wide vibrato first.** The app listens in windows of about 170 ms, as long as one whole vibrato swing. A
   singer with a wide, normal vibrato can get no pitch reading at all, and no bench tests it. Small job.
2. **Change the chord check to ask an easier question.** Today it asks "which notes do I hear?" and wants exactly
   the chord's notes. Ask "does this sound more like the chord I expected than like any other?" On 65 plain chords
   in real guitar recordings, that said yes to 95% of the right ones and to 0.13% of the wrong ones. No model, no
   licence, no download.
3. **Make the bench test the right things:** real guitar, vibrato, and the chord chart the app uses now.
4. **Then a small "steady tone" view** for long notes: pitch, loudness and brightness as three lines. Never a "good
   tone" mark, vowel chart or noise score.
5. **Drum hits: one cheap recording test, no build.** It could work, but nobody has asked for it yet.
6. **Hearing yourself in headphones: don't build.** The delay is too long in a browser and hopeless on Bluetooth.

## Decisions for Bryan

| ID | Question | Recommendation | Cost |
|---|---|---|---|
| LI1 | Fix the pitch reading for vibrato? | **Yes** | S, no money |
| LI2 | Build the "did they play this chord?" check, promising plain major and minor chords only? | **Yes** | About a week, no money, and 15 minutes of you playing guitar into your iPhone |
| LI3 | Where does the chord check show? (a) Chord-Change Minute's page and tools people make, or (b) also a "listen to me" switch in Chord Play-Along | **(a) first**, (b) after it passes on your phone | (b) adds S |
| LI4 | Add the steady-tone view to the Tuner and Drone, with no overall grade? | **Yes, after LI1 and LI2** | S to M |
| LI5 | Drop "hearing yourself" (row 16) from the list? | **Yes**: offer record and play back, which exists | None |

Drums need no decision now: ask the drum teachers in [F1](../../human-tasks.md) whether they would use it.

## What exists today

All **Checked** in code.

| Piece | Where | Note |
|---|---|---|
| Raw microphone: echo cancelling, noise suppression and auto gain off | `apps/web/src/services/sound/raw-mic.ts` | The iPhone app also uses Apple's `.measurement` mode (`apps/mobile/ios/App/App/AudioSessionPlugin.swift`) |
| Pitch, about 40 readings a second, from 8192-sample windows | `apps/web/src/sandbox/input.ts`, `packages/sdk/src/input/pitch.ts` | Readings under 0.85 clarity become "silence" |
| Attacks, with time, level and `bright` | `OnsetDetector` in `packages/sdk/src/input/analysis.ts` | Reworked 19 December |
| Live chord notes every 80 ms | `apps/web/src/sandbox/chord-chart/chord-spectrum.ts`, `lab.mic.onChordPitches` | No chord name or confidence. This mode finds no attacks and no single pitch |
| A better chord front end, for recordings only | `apps/web/src/sandbox/chord-chart/chord-features.ts` | Removes overtones before counting notes. Our own code |
| Steadiness, vibrato, range | `packages/sdk/src/input/trace.ts` | Steadiness and range are used by the tuner and Vocal Warm-Ups; no listed tool uses `vibrato` |
| Spectrum or tone features, drum classes, playing the mic back live | Nowhere | The looper's `monitor()` only shows a level |

Decisions already made, not reopened: the Vibrato and Range Coach was removed (10 December) and Chord-Change Minute
was taken off the list (19 December, "kept for tools people make"). So the live chord mode is used by no *listed*
tool today, which lowers row 8's value until it earns a place (LI3).

## 1. Live chords

**How good is it?** The bench's live path names exactly the right notes on 21% of readings: nylon 33%, steel 8%,
electric 2%, piano 42% (**Checked**, 11 December run). On steel and electric every chord note is heard, but over
90% of readings also include a note that isn't in the chord.

**What limits it:**

- **Overtones, not noise.** Room noise and a click barely change the score. A string's third overtone is a fifth
  above it, so a chord's own fifth produces its ninth. `chordPitches` subtracts a guess at these and leaves too
  many.
- **The question.** "Exactly these notes, no others" fails on one stray overtone.
- **Inversions.** The lowest note heard has to be the bass. A phone microphone hears little of a low E string.
- **Strums.** Chord mode finds no attacks, so a tool cannot tell a new strum from the last one still ringing.

**Tried: the easier question.** Take the overtone-removing front end from `chord-features.ts`, average its 12
pitch-class strengths over the chord, and compare that shape with all 24 major and minor chords. Say yes if the
expected chord scores at least 0.7 (1 is a perfect match) and is within 0.03 of the best.

| Test | Today's check | The easier question |
|---|---|---|
| Bench guitars, major and minor barre chords, 4 conditions | 0% to 83% exactly right on one reading | 100% yes; a wrong chord accepted in 0% |
| Bench piano | 42% to 58% | 100% yes; wrong chord 1.3% |
| Real guitar (GuitarSet, 12 accompaniment clips): 65 chords played as plain triads | right at least once in 86% | **95% yes; wrong chord 0.13%** |
| The same clips: 71 chords with added notes (funk, jazz) | 24% | best guess right in only 42% |

What to learn from that:

- **Made-up chords flatter any method.** A perfect score on the bench's sounds fell apart on real jazz and funk.
  Real recordings must be part of the pass mark.
- **It works for what beginners practise:** plain open and barre chords, one strum, let ring. In the made-up tests
  it also worked right after a chord change: the new chord was accepted every time and the old one never.
- **It cannot check each finger.** With one string of an open chord on a wrong fret, it still said yes 82% of the
  time. With one of the chord's three notes left out altogether, it nearly always said yes. A stricter threshold
  (0.85) cuts those to about 45% and 5%, but then refuses many right chords on real recordings. So the words must
  be "That sounds like C", never "clean" or "every string right".
- **A seventh usually passes as its plain chord** (C7 as C). That is acceptable if we say so. Checking for sevenths
  is not proven here, so don't promise it.
- **Speed.** One reading took about 1 ms in Node on this Mac. **Estimate:** a mid-range phone is 5 to 10 times
  slower, so 5 to 10 ms every 120 ms, under a tenth of one core. It needs measuring on a phone. An answer comes
  about 0.4 s after the strum, mostly because low notes need a long window.
- The thresholds were chosen on these same clips, recorded with a studio microphone. Expect a little worse.

**Options.** *Tune today's note finder:* small, but it keeps the wrong question. *Basic Pitch live:* already in the
app (Apache-2.0), but on real accompaniment clips only 40% of the notes it reports are right (**Checked**, [our own
bench](../../../tests/bench/guitarset/report.md)), and it is heavier. *A trained chord model:* already compared in
[the chord map
plan](../../plans/songs-and-scores/song-chord-map-robust.md#research-chord-recognisers-that-could-run-in-the-browser-16-december-2026-task-11-step-1);
the licences are unclear and it isn't needed for this. **Recommended: our own front end plus the expected chord.**

**What rivals have taught people to expect** (all **Reported**; their help pages refused to open, so these come
from search extracts, except Chordify's):

Yousician marks strings it didn't hear in red, and tells people to lower the volume, use headphones, use its own
tuner and turn off effects. Fender Play calls its Feedback Mode a beta; it scores notes and rhythm with technology
licensed from MatchMySound. Simply Guitar asks for a quiet room and strings left to ring. JustinGuitar's users
complain that clean changes aren't counted. Chordify has offered live detection since July 2023
([MusicRadar](https://musicradar.com/news/chordify-lyrics-live-chord-detection)).

I found no accuracy figure from any of them. We can: "Hears plain major and minor chords. It can't check each
string."

**Pass before shipping (LI2).** All of these:

1. Bench sounds, major and minor, each guitar and each condition: at least 95% yes, wrong chords at most 1%. Piano:
   90% and 2%.
2. GuitarSet: plain triads from clips *not* used to set the thresholds, at least 60 chords: at least 90% yes, wrong
   chords at most 1%.
3. Bryan's iPhone: nine open chords, five strums each. At least 41 of 45 yes; asked for a different chord, at most
   1 of 45 yes; 60 s of talking and room noise, no yes.
4. An answer within 0.5 s of the strum, and under 10 ms of work per reading on a mid-range Android phone.

## 2. Tone features

### The vibrato fault (LI1)

**Tried** on made-up voice-like tones through the app's `detectPitch`, with its 8192-sample window at 48 kHz:

| Vibrato, each way from the note | Readings lost today | With a short window as a back-up |
|---|---|---|
| up to 71 cents | 0%, but the swing is measured far too small (±60 at 6 Hz reads as ±17 to ±19) | 0% |
| 100 cents | 62% | 0% |
| 112 cents | 96% | 0% |
| 130 cents | 100% | 0% |

These widths are normal in classical singing: one study found about ±112 cents in Lieder at about 6.4 swings a
second (**Reported**). So a trained singer may see a blank tuner. No bench note has wide vibrato, so nothing caught
it.

**Fix.** When the long window gives no clear pitch, try its last 2048 samples. Give `lab.analysis` traces the
short-window pitch always, so a swing keeps its true size. Keep the long window for steady notes, where its fine
precision comes from. This is a correctness fix, not a new vibrato coach.

**Pass:** a new bench row with rates of 4 to 7 Hz, widths of 30 to 130 cents, and notes from A2 to A5. At most 2%
of readings blank, rate within 0.3 Hz, width within 12%. The full tuner bench loses no more than 0.1 points of
"right note" in any condition. Then one real singer.

**Built 30 December, a little differently** (`claude/tuner-vibrato`, `wavering` in `pitch.ts`). When the long
window gives nothing, it reads short pieces across the window and gives their average: the note being sung, not
the swing. Measured on made-up voices (82 Hz to 1047 Hz, 4 to 8 Hz, 44.1 and 48 kHz, light noise):

| Vibrato, each way | Windows read: before | after | Right / wrong / no name on the tuner: before | after | One short window (the plan) |
|---|---|---|---|---|---|
| none, 30 cents | 100% | 100% | 100 / 0 / 0 | 100 / 0 / 0 | 100 / 0 / 0 |
| 60 cents | 74% | 99% | 86 / 0 / 14 | 100 / 0 / 0 | 100 / 0 / 0 |
| 100 cents | 50% | 96% | 53 / 1 / 47 | 100 / 0 / 0 | 69 / 31 / 0 |
| 130 cents | 34% | 94% | 34 / 3 / 63 | 94 / 6 / 0 | 48 / 52 / 0 |
| 160 cents | 33% | 91% | 29 / 5 / 66 | 83 / 15 / 1 | 40 / 60 / 0 |
| 200 cents | 12% | 85% | 8 / 18 / 74 | 71 / 25 / 4 | 15 / 85 / 0 |

- **Why not the last 2048 samples:** it follows the swing, so the tuner names the notes either side by turns, and tools
  that judge notes would mark a good singer wrong. Taken from the window's end it is also 85 ms ahead of its date.
- **Not met, on purpose:** the swing's true width in `lab.analysis.vibrato` (it still reads far too small). That needs a
  second pitch in every reading and more work on every window, steady ones too. No template uses it today.
- **Not met:** at most 2% blank. At 4 Hz a swing can go one way through a whole window, like a slide, and is skipped
  for a window or two (the tuner holds its note for 400 ms). A low E2 at the widest swings still loses most readings.
- **Nothing else moved:** 22,428 readings of the band's recorded notes, clean, in noise, under a click and through the phone
  filter, are the same to the last digit. So are still notes down to a bass low B, slides, steps, and how soon a first reading comes.
- **Loud noise:** the first version guessed wrong notes for a still note under loud noise (11% of windows, where the
  old code said nothing). It now needs a swing of 80 cents and clearer pieces; 2,855 such windows gave no guess.
- **Slightly worse:** a fast trill of a whole tone or a minor third gives a pitch between its notes in 80 of 300
  windows, 54 before.
- **Processor time per window** (cloud machine): a still note 4.3 ms, as before; wide vibrato 1.3 to 3.3 ms; loud
  noise 1.3 to 2.5 ms. The busiest window costs what it did.

### Which measures are worth having

| Measure | Means something? | Survives a phone microphone? | Verdict |
|---|---|---|---|
| Pitch steadiness | Yes, basic to every long-tone exercise | Yes. Pitch agrees best between phones and studio microphones | Built |
| Loudness steadiness | Yes, same exercise | Only as change over one note, phone not moved, auto gain off | **Add** |
| Brightness (spectral centroid, the balance point of the overtones) | Somewhat: it matched listeners' "brightness" at r = 0.51 | Yes for the *same note, same phone, same place* | **Add, only against yourself** |
| Vibrato rate and width | Yes for singers and strings | Yes once LI1 is fixed | Fix only |
| Harmonic-to-noise ratio | Breathiness, roughly | No. Studies found a phone bias in it, and it also falls with room noise and distance | Skip |
| Formants and vowel charts | Yes for singers | Poor on high notes: the overtones are too far apart to show the shape | Skip |
| One "tone quality" score | Music teachers' ratings can be roughly predicted, per instrument | Needs trained examples per instrument | Skip |

**Tried:** on recordings of nine orchestral instruments, the bench's phone filter moved brightness by 0.6 semitones
or less (the median for each instrument), but it differed by 3.5 to 8.4 semitones from note to note on the same
instrument. So comparing two different notes, or two players, would mostly measure the notes. Real phones differ
more than one filter: a study of smartphones found their low-to-high energy ratio off by 0.9 to 4.9 dB, mostly from
each phone's own frequency response.

**What phone processing destroys.** Auto gain flattens a swell, so loudness lines become fiction. Noise suppression
can treat a held note as noise. Echo cancelling removes whatever the speaker plays too. We already turn all three
off, and WebKit says it stopped using Apple's voice processing when echo cancelling is off (July 2023). A phone or
a Bluetooth headset may still process sound without telling the page. If the browser reports auto gain as on, hide
the loudness line.

**Does showing it help people?** The evidence is thin, so keep the build small. A wind-player app with similar
steadiness lines was tried by only three people. Twelve beginning violinists showed no significant gain in
intonation from live feedback, and rarely looked at the screen. Hence: show the picture *after* the note, not a
flashing meter.

**Drills that would benefit, in the Tuner and Drone:**

1. **Steady note.** Hold 8 s, then see three lines: pitch, loudness, brightness, and where each started to drift.
2. **Swell and fade.** Grow, then fade, while pitch stays inside a band.
3. **Match your own.** Keep your best take of a note; the next one is drawn over it. Same note, same day only.

**Shape of the API:** `lab.mic.onTone(cb)`, 20 times a second: `{ time, hz, levelDb, brightness, harmonics }` with
eight overtone strengths. No raw sound, so the privacy rule holds. This replaces the wider `onSpectrum` idea in row
3.

**Pass:** on a steady note, brightness varies under 0.5 semitones between readings, clean and through the phone
filter. A made-up 6 dB swell reads within 1 dB, and a 2-semitone brightness change within 0.5. Then five holds of
one note on an iPhone: the drift lines agree with what Bryan hears on at least four.

## 3. Drum hits: "learn my hits"

**Method.** Record several hits of each drum. For each new hit, describe the sound in about 16 frequency bands and
pick the closest recorded hits (nearest neighbour). No trained model, no dataset, nothing leaves the phone. The
*time* comes from the attack, so the name can arrive 50 to 80 ms later without hurting the timing score.

| Evidence | Result |
|---|---|
| Melodics, on sale today with a similar calibration | "At least 90% accuracy for most setups", headphones advised (**Checked**, 16 November 2026) |
| Smart cajón, about 50 hits per sound to learn from | About 96% for the player it learned from; much worse for another player |
| Vocal percussion, nearest neighbour, learned per person | 84%; 90% with learned features |
| Fraunhofer real-time drum transcription in full songs, 2024 | F-measure 0.65, 43 ms average delay: a harder task, but no solved problem |

**Tried** on the app's own kit samples, learning loud hits and testing soft ones through the phone filter:

| Sound used after the attack | Kick, snare, hat | 5 drums | 8 drums and cymbals |
|---|---|---|---|
| 10 ms | 42% | 23% | 12% |
| 23 ms | 94% | 56% | 35% |
| 46 ms | 100% | 83% | 80% |
| 80 ms | 100% | 94% | 88% |

This is only three recordings per drum, so it shows the trend (wait at least 46 ms, keep to three classes), not
real accuracy. The hard cases are untested: two drums at once, cymbals ringing over the next hit, a moved phone,
and the app's own backing in the room.

**On a practice pad** every hit sounds alike, so there is little to classify. Timing, which we already have, is the
useful measure.

**Licences for a paid product:** our own method needs none. If we ever train a model, E-GMD is CC BY 4.0, though it
was played on an electronic kit. MDB Drums (non-commercial, share-alike) and IDMT-SMT-Drums (non-commercial, no
derivatives) are out. ENST-Drums' terms were not checked.

**Recommendation: not now.** First the free test in [Still not known](#still-not-known). **Pass before any build:**
on three real kits recorded on phones, after 8 hits per drum, at least 95% right for single kick, snare and hat
hits, at least 85% for kick and hat together, and at most 2% of unlearned sounds named as a drum.

## 4. Hearing yourself through headphones

**The limit.** Singers hear their own voice through bone at once, so a small delay colours the sound and a longer
one becomes an echo. The study people cite (Lester and Boley, 2007) found the acceptable delay ran from 42 ms down
to possibly under 1.4 ms depending on the instrument and setup, and was stricter for in-ear monitors than for floor
speakers (**Reported**, from its abstract). In an audio maker's informal test, everyone stopped hearing an echo
between 10 and 15 ms. Shure suggests 5 ms or less for in-ears (**Reported**). **Our bar: 10 ms.**

**What we could reach.**

| Route | Microphone to ear | Label |
|---|---|---|
| Browser, best case, any platform | about 30 ms | W3C talk, 2021 |
| Chrome on a Mac laptop | 19 ms tuned, 67 ms as it comes (2021); 70 to 100 ms on a 2022 laptop | One developer's tests, partly in a comment |
| Safari, or the iPhone app's web view | No published figure found | Unknown |
| AirPods Pro 2, playback only | 126 ms, including the screen tap that starts the sound | Reported test, 2022 |

A native iPhone audio plug-in could be faster, but that means a second sound engine to look after, for wired
headphones that today's iPhones have no socket for.

**Safety.** With the sound on the phone's speaker, the microphone hears itself and howls, close to someone's ears.
It would have to switch off the moment headphones are pulled out, and a browser can't always tell.

**Recommendation: don't build it, and drop row 16.** Singers can record and play back (`lab.takes`), or leave one
ear uncovered, which has no delay at all. Reopen only if several singers ask *and* the test below shows under 10
ms.

## 5. The bench's worst misses

| Miss | What the evidence says | Do |
|---|---|---|
| Live chords on guitar (21%) | Wrong question, see section 1 | LI2 |
| Wide vibrato (not on the bench) | Window too long, see section 2 | LI1 |
| Quiet taps in a noisy room (22% of the quietest found, 74% overall) | These taps peak at 0.06 over noise whose own peaks are about as high. **Tried** a 12-band attack detector of the usual spectral-flux kind: 25% found, but 227 false hits against 12 | **Don't rewrite the detector.** Judge only taps that peak at 10 times the noise level or more, and tell the player "it's too noisy to hear soft taps" |
| Tap timing in noise or over a click (8.9 ms; the bar is 5) | Mostly the recorded clap, whose quiet lead-in comes about 20 ms before its burst. Which moment is "the clap" is a choice | Test 100 real claps first. If 95% land within 5 ms of the burst, change the bench's rule |
| Major 7ths charted as plain major | **The bench is out of date.** It still sends clips through Basic Pitch, but Find the chords has used `lab.media.analyze` since 16 December: 97.2% major/minor and 95.1% sevenths on the chart's own test set | Point the bench at today's path, then see what is left |
| Octave slips on low strings in noise or with a click (0.6% to 0.9%; the bar is 0.5%) | Close to the bar. The bench notes suggest checking for the lines halfway between overtones | Leave until someone reports it |
| Piano's lowest notes read sharp | Stretched strings; affects few people | Leave |

**Tap pass numbers:** quiet room and phone filter stay at 100% found and 5 ms or better; taps at least 10 times the
noise level, 99% found; false hits at most 1 in 50 taps in every condition; the "too noisy" message appears in
every case under that level and never in the quiet room.

## Build plan

| Step | What and files | Tested by | Effort | Needs |
|---|---|---|---|---|
| 1 | Vibrato row in the tuner bench (`tests/bench/tuner/`), then the short-window back-up in `input.ts` and `pitch.ts` | LI1 pass numbers; full tuner bench before and after | S | LI1 |
| 2 | Bench: chord chart through `chord-features.ts`; a real-guitar set from GuitarSet, split in two so half stays unseen (`tests/bench/chords/`) | The bench's own checks | S | None. Audio is already on this Mac, outside the repo |
| 3 | A one-reading version of the front end shared by the worker and the live path; a pure `chordCheck(strengths, expected)` with unit tests (`apps/web/src/sandbox/`) | Pass numbers 1 and 2 | S | Step 2 |
| 4 | Live wiring: attacks run in chord mode; `lab.mic.start({ chords: { expect } })` and `lab.mic.onChord` giving `{ expected, heard, confidence, best, time }`. Work moves to a worker if the phone needs it. `input.ts`, `packages/protocol`, `packages/sdk/src/input/mic.ts`, `REFERENCE.md` | Unit tests, one browser test with a recorded strum | S | Step 3. Old `onChordPitches` stays for tools people made |
| 5 | Chord-Change Minute uses it, with the honest wording and "Heard F instead?" when another chord clearly wins | Template tests, then **Bryan plays 45 strums** | S | Step 4 |
| 6 | "Too noisy" message in the shared listening strip; real claps in the tap bench | Tap pass numbers | S | None |
| 7 | `lab.mic.onTone` and the steady-note view in `templates/chromatic-tuner.html` | Section 2 pass numbers | S to M | LI4 |

Only Bryan can: play the 45 strums, record 100 claps, find one singer with a real vibrato, and judge the tone lines
by ear.

## Costs and risks

- **Money:** none. Everything runs on the device, with no new package or download.
- **Licences:** the chord method is our own code. GuitarSet is CC BY 4.0, so tests may use it with credit; keep the
  audio out of the repo as now. Don't use the Good-sounds dataset: its page says both CC BY and non-commercial.
- **Privacy:** no raw sound reaches a tool, as today. Learned drum hits, if ever built, stay on the device.
- **Trust:** the main risk is telling a player "right" when it wasn't. The narrow wording and the 1% limit on wrong
  chords are there for that. If the phone test fails, keep tapping to count changes and hide the check.
- **Old iPhone app versions** lack new events, so tools must work when `onChord` never fires.

## Still not known

| Question | Smallest test | Go or stop |
|---|---|---|
| Does the chord check hold on a phone in a room? | Bryan: 9 open chords, 5 strums each, phone on a stand; 15 minutes, free | 41 of 45 yes: ship. Under 36: stop. Between: tune, then record again |
| Phone cost of one chord reading | Time 200 readings on a mid-range Android phone | Over 10 ms: move to a worker or read less often |
| Does the vibrato fix suit a real voice? | One trained singer, five long notes | Any blank longer than 0.2 s: look again |
| Can a phone tell kick, snare and hat apart on a real kit? | A drummer records 20 hits of each, plus one minute of a beat, on their phone, twice with the phone moved | 95% on single hits: worth proposing. Under 85%: drop row 23 |
| iPhone round trip through the web view | Wired headphones: play the mic back, clap, and record the clap and the headphone together on a second device | Under 10 ms: reopen section 4. Over 15 ms: closed |

## Sources

Read 29 December 2026 unless marked. "Extract" means only the search result was readable.

| Topic | Links |
|---|---|
| Chords | [GuitarSet, CC BY 4.0](https://zenodo.org/records/3371780); [Yousician help](https://support.yousician.com/hc/en-us/articles/202893201-Chords-are-not-being-recognized) (extract); [Fender Feedback Mode](https://play-instructor.fender.com/hc/en-us/articles/12795419880461-Feedback-Mode) (extract); [Simply Guitar help](https://guitar-help.hellosimply.com/en/articles/4035914-improve-note-recognition) (extract); [JustinGuitar forum](https://community.justinguitar.com/t/i-m-finding-the-changes-aren-t-counting-correctly-even-though-i-m-sure-i-ve-hit-the-chord-cleanly/394347) (extract) |
| Tone | [brightness and spectral centroid, Schubert and Wolfe 2006](https://www.phys.unsw.edu.au/jw/reprints/SchubertWolfe06.pdf); [smartphone measures and their bias](https://pmc.ncbi.nlm.nih.gov/articles/PMC10545813); [phone against studio microphone, Fahed and others](https://orca.cardiff.ac.uk/id/eprint/153682) (extract); [steadiness app for wind players, CMMR 2021](https://cmmr2021.github.io/proceedings/pdffiles/cmmr2021_01.pdf); [feedback for beginning violinists, 2019](https://www.frontiersin.org/articles/10.3389/fpsyg.2019.00627/full); [note "goodness" system, 2015](https://repositori.upf.edu/items/e359ba4e-9df5-48fa-9cea-a688558221f8/full) (extract); [Good-sounds dataset](https://zenodo.org/record/4588740); [formants in a soprano's high range](https://ma.x-mol.com/paper/1723587234458521600) (extract); [vibrato in Lieder, 2015](https://bel-canto-rediscovered.sydney.edu.au/wp-content/uploads/2024/06/Johnson-Read_Chmiel_Schubert_Wolfe_2015_Performing-Lieder-JVoice.pdf) (extract); [WebKit: no voice processing without echo cancelling](https://bugs.webkit.org/show_bug.cgi?id=192932) |
| Drums | [Melodics acoustic calibration](https://support.melodics.com/en/articles/8641253-guide-to-calibrating-acoustic-drums-with-melodics); [smart cajón, 2018](https://www.frontiersin.org/articles/10.3389/fict.2018.00016/full); [vocal percussion, 2022](https://arxiv.org/pdf/2204.04646); [real-time drum transcription, Fraunhofer 2024](https://publica-rest.fraunhofer.de/server/api/core/bitstreams/ff50d62d-1f2d-47c6-86b4-1e52c603b630/content); [E-GMD](https://magenta.tensorflow.org/datasets/e-gmd); [MDB Drums](https://github.com/CarlSouthall/MDBDrums); [IDMT-SMT-Drums](https://zenodo.org/records/7544164) |
| Hearing yourself | [Lester and Boley 2007](https://aes.org/publications/elibrary-page/?id=14256) (extract); [echo test, 10 to 15 ms](https://prosoundweb.com/the-l-word-latency-digital-audio-systems-opening-pandoras-box/2/); [Shure on latency](https://www.shure.com/en-GB/insights/shure-whiteboard-digital-wireless-latency-explained) (extract); [W3C talk on browser audio delay](https://w3.org/2021/03/media-production-workshop/talks/ulf-hammarqvist-audio-latency.html); [browser delay on Mac laptops](https://www.lesswrong.com/posts/ooXEzrX7Y9Go6D7st/browser-audio-latency); [AirPods Pro 2 delay](https://9to5mac.com/2022/11/15/airpods-pro-2-latency-test/) |
| Attacks | [online onset detection, Böck and others 2012](https://archives.ismir.net/ismir2012/paper/000049.pdf) (extract) |
