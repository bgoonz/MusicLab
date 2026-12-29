# Looper: taking the speaker's sound out of an overdub

Bryan, 28 December 2026: without headphones the earlier recording is heard behind every overdub, worse than
before; can research make it "almost magically" work? Research and measurements by a side session, on branch
`claude/looper-bleed-research-62fae6`. The Looper chat is building the fix on
`claude/looper-airpods-mic-countin-10cf04` ("round 4" below). **Every number here is from simulated phones.
None has been checked on a real one.** The [bench](../../tests/bench/bleed/README.md) and the prototypes are in the repo.

## Short answer

- **Close to magic is possible on paper; whether it is on your phone, about six minutes of recording will tell.**
  The version live today takes out about 16 dB of the old loop: you still hear it clearly. Round 4 takes out
  about 27: a faint trace. Fitting the room's length take by take adds about 1 on average, and 7 in an echoing room.
- **The biggest step left is a "listening pass":** before you play, the phone records its own speaker playing
  the loop once, with nobody playing. That recording already holds the speaker's rattle and the room, so it
  can be subtracted much better: about 35 dB on average, and 40 against 23 when the speaker is pushed hard. It costs
  one round of waiting, and only works if the phone's speaker does the same thing each time.
- **Dynamic time warping isn't the missing piece for room echo.** It fixes *when* a sound arrives, and an echo
  is many copies arriving at once. Round 4 already uses it for what it is good at: following slips and drift.
- **What limits it:** a speaker distorting in ways the app can't predict; sound that jumps mid-take; playing
  the same notes at the same moments as the loop; a phone or hand that moves; and iOS changing the sound
  behind our back. Headphones will always be better. Nothing in the simulation tells us how large these are on a real phone.

## The table

Held-out scenes (players, songs and rooms not used to choose settings), 8 s loops unless noted. Each cell is
**loop taken out / how far under your playing what's left sounds / how far under your playing any harm to it is**, all in
dB, higher is better. "Sounds" allows for your playing covering quiet things up. Every 10 dB is about half as loud.

| Scene | Live today | Round 4 | + tail chosen, leftover stage capped | + listening pass | Kalman filter |
|---|---|---|---|---|---|
| Solo over strumming, equally loud | 17 / 18 / 30 | 30 / 31 / 43 | 31 / 32 / 44 | **39 / 45 / 45** | 22 / 23 |
| Loop 10 dB louder than the playing | 18 / 8 / 23 | 30 / 21 / 37 | 31 / 21 / 38 | **42 / 36 / 39** | 24 / 14 |
| Loop 10 dB quieter | 15 / 31 / 19 | 29 / 43 / 48 | 29 / 43 / 48 | **34 / 51 / 49** | 21 / 33 |
| Very quiet singing (18 dB under the loop) | 18 / 0 / 17 | 29 / 12 / 28 | 30 / 12 / 28 | **45 / 30 / 30** | 23 / 6 |
| Singing over guitar | 17 / 18 / 28 | 29 / 31 / 42 | 30 / 32 / 44 | **40 / 46 / 45** | 22 / 24 |
| Solo over a full band | 17 / 18 / 35 | 29 / 32 / 42 | 32 / 35 / 43 | **37 / 43 / 44** | 25 / 26 |
| Same player, same chords as the loop | 18 / 19 / 18 | **27 / 35 / 22** | 27 / 34 / 24 | 26 / 32 / 23 | 16 / 19 |
| Speaker pushed hard | 17 / 17 / 27 | 23 / 23 / 37 | 23 / 23 / 37 | **40 / 46 / 45** | 16 / 16 |
| Echoing room | 15 / 16 / 31 | 21 / 22 / 38 | 28 / 31 / 41 | **40 / 47 / 46** | 20 / 21 |
| Player moving about | 17 / 18 / 30 | 29 / 30 / 41 | 30 / 31 / 42 | **35 / 37 / 42** | 21 / 22 |
| Loop heard 330 ms late | 0 / 0 / – | 30 / 31 / 43 | 31 / 31 / 44 | **39 / 43 / 44** | 23 / 24 |
| Long loop, 28 s | 19 / 24 / 7 | 30 / 33 / 40 | 32 / 35 / 42 | **42 / 49 / 47** | 22 / 24 |
| Short loop, 2.5 s | 15 / 16 / 24 | 29 / 34 / 34 | 28 / 32 / 34 | **31 / 36 / 34** | 11 / 12 |
| Clocks 40 millionths apart | 16 / 16 / 27 | 31 / 33 / 42 | **32 / 33 / 43** | 27 / 28 / 43 (pass refused) | 15 / 16 |
| Sound slips 6 ms mid-take | **15 / 17 / 13** | 14 / 14 / 43 | 14 / 14 / 44 | 13 / 13 / 44 (pass refused) | 5 / 5 |
| Stopped after 1.6 rounds, layered together | 13 / 12 / 10 | 29 / 29 / 39 | **30 / 30 / 40** | not tried | 9 / 8 |
| Stopped after 1.6 rounds, kept apart | 16 / 16 / 28 | 29 / 31 / 39 | **30 / 31 / 39** | not tried | 24 / 25 |
| Nobody playing | 18 | 29 | 30 | **47** | 18 |
| Headphones | untouched | untouched | untouched | untouched | adds a ghost loop |
| **Mean of the first 15** | **16 / 16 / 26** | **27 / 28 / 39** | **28 / 29 / 40** | **35 / 39 / 41** | 19 / 19 |
| Time on this Mac, 8 s / 28 s loop | 1.2 / 0.8 s | 1.2 / 3.3 s | 2.7 / 4.7 s | 4.2 / 6.7 s | about 2 / 4 s |
| Extra memory, 8 s loop | 120 MB | 120 MB | 150 MB | up to 320 MB | not measured |

- The time is one run on a busy Mac, and the memory is the whole test program's growth, so both are rough. A
  phone may be a few times slower; neither was measured on one. The raw layer plays meanwhile. The listening
  pass's memory includes building a second scene, so its real cost is lower.
- Its check, "was anybody playing?", can run while you record. "Clocks apart" scores 4 to 5 dB lower in that column
  mostly because there the loop was already running before the take.
- The Kalman filter takes nothing from the playing itself (it only subtracts), so no third number is given. It was not tuned.
- "Round 4" is a copy taken on the evening of 28 December, before that chat's last small changes (chiefly a
  stricter match for very late sound). Its own log reports 27 dB for a slip in a different made-up scene, against 14
  here: a slip's damage depends on where it falls in the music.

## What to do, in order

| # | Idea | Measured gain | Risk | Effort |
|---|---|---|---|---|
| 1 | **Finish round 4 with its start fix.** After a count-in the loop reaches the microphone some 45 ms into the take. The code wrapped round and subtracted a copy of the loop's *end* there. | 18 → 30 dB on most scenes: that one fault hid most of round 4's gain | Low | Done by the Looper chat |
| 2 | **Choose the room's length for each take** (`chooseFit`): try 45, 200 and 450 ms, fit half the take, keep what best predicts the other half | +7 dB in the echoing room, +2 for long loops and bands, −1 for a 2.5 s loop, otherwise under 1 | Low. Adds 1 to 1.5 s | Small |
| 3 | **Cap the last stage** at 1% (`most: 0.01`, now 0.05): it may only remove what is nearly all loop | Up to 2 dB less harm on doubled chords, costs up to 1 dB of loop there | Low | One number |
| 4 | **Real recordings** ([below](#the-recordings-that-settle-it)) | Decides 5, and every number here | None | Bryan, about 6 minutes |
| 5 | **The listening pass** (`heardBefore`, `heardAlone`) | +7 dB on average, +17 with a hard-pushed speaker, +12 in the echoing room; none for doubled chords | Medium: useless if the real speaker isn't repeatable. Someone playing over it would be subtracted; the guard refused such a pass in every scene but the very quiet singing, where it slipped through and still did better than no pass | Medium: the pass has to be recorded, kept per loop, and thrown away when a layer or the volume changes |
| 6 | **Play the loop louder only as far as the speaker stays clean** | Not measured. Pushed hard costs 7 dB without a listening pass, none with one | Bryan wants it louder, so this pulls the other way until 5 exists | Small, by ear |

Not worth building now: a Kalman or other step-by-step filter, a learned model, a server step. Reasons below.

### How the listening pass would feel

Press Overdub: the loop plays once while the screen says "Listening to the room, don't play yet", then the count-in. The next
overdubs of the same loop reuse it. A new layer changes the loop, so it needs one new round, or the pass is
taken for free from any round already playing with the microphone open and nobody playing. Skipping it falls
back to idea 2. An option for speakers only, off with headphones.

## The research, question by question

### Dynamic time warping

It stretches one recording to line up with another. It is right when two *performances* differ in tempo, or when timing
wanders ([alignment for music](https://mdpi.com/2076-3417/14/4/1459)). Here the same phone plays and
records, so timing is nearly fixed. Measured, round 4's follower (a warping path with one side free) against one fixed delay:

| Scene | One delay | Followed |
|---|---|---|
| Solo over strumming | 30.7 | 30.2 |
| Player moving about | 29.3 | 29.0 |
| Same chords | 27.4 | 27.4 |
| Clocks 40 millionths apart | 17.3 | 31.0 |
| 6 ms slip | 4.8 | 13.6 |

So keep it as insurance. It cannot catch room tails: one moment of the loop arrives over and over for a third of a second, and
a warp allows one arrival time. A longer fitted room is what catches them (21 → 28 dB in the echoing room). Estimating
the clock difference and resampling, the usual remedy, does the same job for steady drift only; the
[acoustic object canceller](https://asmp-eurasipjournals.springeropen.com/articles/10.1186/s13636-023-00300-y) paper
tested offsets of about 31 and 63 millionths. The follower covers both, at a fraction of a sample.

### Room tails

- **Longer filters, per band:** done, idea 2. Longer isn't always better: a short loop has too little music to learn it from.
- **Late reverb by its measured decay, and [WPE](https://www.rd.ntt/cs/team_project/media/signal/wpe/)**
  ([nara_wpe](https://github.com/fgnt/nara_wpe), MIT): WPE removes echoes of a sound we *don't* know. We know the loop, so
  fitting its tail directly uses more information; WPE would also dry out the player's own room. Not prototyped.

### Speaker distortion

- A straight room fit can't remove what the speaker adds. Copies of the loop with limiting and distortion fitted
  beside it ([power filters](https://cris.fau.de/publications/121784564), a form of Hammerstein model) are in round 4, and
  are worth 4 to 5 dB. Full Volterra models need far more to learn than one take holds.
- The listening pass avoids modelling: it *is* the distorted sound. My simulated speaker distorts the
  same way every time, which flatters it. That is the assumption to test.
- iOS's own limiter can't be read by the app, and may act differently at each volume.

### Playing at the same time

- **Weighted fitting** (moments with little playing count most) is what made round 4 work, the same principle as the object canceller above.
- **[Kalman filter](https://www.iks.rwth-aachen.de/en/publications/publications-detail//enzner06/)**, the
  [partitioned form](https://arxiv.org/pdf/2012.08867): the best live method in the literature. We aren't live: with the whole
  take in hand, fitting everything at once beat it by 5 to 17 dB in nearly every scene. Mine was untuned.
- **Fitting only on silent moments:** the weighting does this by itself.
  Using a loop-alone stretch merely as more to learn from gained about 1.5 dB; using it as a *reference* gained far more.

### What only we have

- **Whole take, offline:** used. **Rounds of the loop:** used when a take runs past one round.
- **Separate layers as separate references:** no gain to expect. They leave one speaker as one sum, down one path.
- **A calibration sweep:** gives the room on one day at one spot, and not the distortion on this music. The listening pass gives both.
- **A second microphone:** Apple lets an app [choose a microphone and its direction](https://developer.apple.com/library/archive/qa/qa1799/_index.html)
  (an old page; not tested on a current phone). The one farthest from the speaker could be a few dB better for free.
  Two microphones at once need Apple's stereo mode, which does its own processing. Try after idea 5.

### Masks, separation and learned models

- **Masks:** round 4's last stage is one. **[NMF guided by the known music](https://interactiveaudiolab.github.io/assets/papers/score_informed_source_separation.pdf)**
  is a finer one. Any mask must share one patch of sound between two players; on the same note, it damages one of them. Not prototyped.
- **Accompaniment removal** in [this paper](https://arxiv.org/abs/1611.08905) also found short-time fitting better than adaptive filters (read as an abstract).

| Model | Size | Speed and licence | Fit |
|---|---|---|---|
| [NKF-AEC](https://github.com/fjiang9/NKF-AEC) ([paper](https://arxiv.org/abs/2207.11388)) | 5,300 numbers, tiny | 0.09 of real time as published; licence not confirmed | 16 kHz speech, no distortion |
| [DTLN-aec](https://arxiv.org/pdf/2010.14337) | 1.8 to 10.4 million (roughly 7 to 42 MB) | 1 to 3 ms per 8 ms on a computer; MIT | 16 kHz speech |
| [Neural Harmonium](https://arxiv.org/pdf/2310.07032) | not established here | not established here | aimed at distortion, speech |

All throw away everything above 8 kHz and are taught that whatever isn't speech is noise. Phone speed: not measured. Training one on
instruments is weeks of work. **On a server:** [Modal's price](https://modal.com/pricing) is about $0.54 an hour for its small graphics chip
(28 December 2026), so, guessing 30 seconds a take with start-up, about half a cent each, plus sending the musician's sound off the phone. Not recommended before ideas 4 and 5.

### Prevention

- **Level:** each dB quieter from the speaker is one dB less to remove, but Bryan wants it louder. Keep it under the point where the speaker distorts.
- **Equalising the loop:** taking out deep bass a phone can't play saves the speaker's movement for what is heard, so less distortion. Plausible, not measured; it needs a real phone.
- **iOS sound modes** (Apple's own header, `AVAudioSessionTypes.h`): the app uses *measurement*, meant to "minimize the effect of
  system-supplied signal processing"; its cost is a lower playback level. That is the right one to subtract from. *Voice chat*
  processing cancels echo and evens out volume for speech, and would treat a held note or a quiet guitar as something to turn down.
  iOS 18.2 adds "echo cancelled input" in the *default* mode only. Worth one comparison by ear some day; I expect the same harm.

## The recordings that settle it

About 6 minutes, on the TestFlight build Bryan already has (1.0.2 (43)): "Save the last overdub for checking" has been in the Looper since 10 December, and saves the take before any clean-up. Steps for Bryan: [C31](../human-tasks.md#c31).
The overdub has to run a whole round. The button saves the microphone on the left and the loop on the right. The file stays
on the phone until Bryan shares it.

| File | What it decides | How |
|---|---|---|
| Two overdubs with nobody playing | Whether the speaker repeats itself: idea 5, yes or no | `real.mjs repeat`, then `real.mjs clean second.wav first.wav`: build it if the listening pass takes out at least 6 dB more |
| One quiet part played | Harm to quiet playing | `real.mjs clean`, listen |
| One loud solo | The everyday case | the same |
| One with the phone held in the hand | Whether movement matters | the same |

If two quiet takes cancel each other by over 30 dB, the speaker is repeatable. A lower number can just mean a hand moved, so the second test decides.

## For whoever builds it

[`fit.ts`](../../tests/bench/bleed/prototypes/fit.ts) is round 4's `looper-bleed.ts` with additions marked "NEW". Same shapes as now:

1. `const options = chooseFit(take, loop, rate, base)`, then `fitEcho(take, loop, rate, options)`. `base` holds today's `passes` and `silentBefore`.
2. `suppressResidual(…, { most: 0.01 })`.
3. Listening pass: `if (heardAlone(pass, loop, rate)) options.heardBefore = pass;`. `pass` is one round through the microphone, starting at the
   same place in the loop as the take and moved by the same delay. If the pass itself began from silence, give `heardAlone` its `silentBefore` and `passes`.
4. Don't widen `followDelay`'s `latest` to 0.6 s: it looks at 0.34 s at a time and picks a wrong repeat. Search later windows in turn, as `SEARCHES` does.
