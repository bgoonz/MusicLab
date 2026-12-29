# Looper on the phone's speaker: the first recording heard again in the overdub (28 December)

Bryan, recording with only the phone: "I'm hearing a lot of … the signal from the original recording kind of
playing in the background delayed." He asked for it to be taken out of overdubs and the overdubs after them,
and for the loop to play at "kind of full volume" while overdubbing. Branch
`claude/looper-airpods-mic-countin-10cf04`. Every number here is from **simulated phones; nothing is
confirmed on a real one yet** ([C30](../test-later.md#c30)).

## Why it was still there

1. **The removal gave up when he played.** The fit counted every moment alike, so playing louder than the
   loop drowned it: 3–5 dB came out while playing, against 23 dB with nobody playing.
2. **One delay for the whole take.** When the sound slips a few milliseconds part of the way, or drifts, the
   subtraction misses.
3. **The delay was measured and then not used.** The musician plays to the loop they hear, so if it sounds
   45 ms late, their playing is 45 ms late in the take too. Left there, the leftover loop is an echo and the
   layer drags.
4. **It took out sound that was never there** (found by the bleed research session while this was being
   built; the first version of the new code had it too). After a count-in the loop was silent, so nothing of
   its end rings on into the take, but the subtraction went round the loop and removed some.
5. **The louder loop had little room.** iOS turns the app down while its microphone is open, and a plucked
   loop's peaks were already near full level, so "twice as loud" was partly clipped.

## What changed

- **`looper-bleed.ts` › `followDelay`:** finds the loop in the take and follows it all the way through. This
  is Bryan's dynamic time warping, with one side free.
- **`findLoop`** looks up to 0.71 s late (0.25 before). The earliest match at least half as strong as the
  strongest counts, as a steady beat also matches itself a beat away; past 0.25 s it must be a strong one.
- **`fitEcho`:** in each frequency band, the path from speaker to microphone, by weighted least squares:
  moments with little else sounding count most, judged again over eight rounds. Copies of the loop for the
  speaker's own limiting and distortion are fitted beside it. Takes ended early and sound on sound are
  covered now too; before, only whole passes of 24 s at most were cleaned up. A loop that was silent before the
  take is fitted as silent.
- **The layer is moved into time** by the delay found, when that is over 2 ms and the loop isn't too faint to
  tell by.
- **`suppressResidual`** turns down what is left, capped so it can't take a part that doubles the loop.
- **`loudness`:** the loop's quiet moments come up and its peaks are held under full level, with a limiter
  that sees the peaks coming.
- **A layer still being cleaned** when the next overdub starts keeps sounding as it is until that take is
  over (`#swaps` in `looper.ts`), so what is taken out is what was played.
- The result of every overdub is in the Looper sound report ("loop taken out").

Each stage leaves the take as recorded when the loop isn't clearly there (headphones).

## Measured

Loop removed, in dB, counting any harm to the playing as loop left behind. Real instrument samples from this
repo, 8 s, 45 ms late, the playing 10 dB over the loop unless noted:

| Case | Now |
|---|---|
| Nobody playing | 33.5 |
| Strummed guitar, lead over it | 31.1 |
| Band, chords over it | 22.8 |
| A 3 s loop | 25.8 |
| A live room | 23.7 |
| Speaker driven hard | 26.1 |
| The sound slips 6 ms part of the way | 27.1 |
| Speaker's limiter works in bands | 21.0 |
| Limiter, hard driven, live room | 18.6 |
| The hand moves during the take | 17.2 |
| The same riff played again over itself | 5.5 |

Before and after on the same scenes (synthetic parts, `looper-bleed.test.ts`):

| Case | Before | Now |
|---|---|---|
| Nobody playing | 23.9 | 34.1 |
| Playing as loud as the loop | 15.0 | 25.1 |
| Playing 10 dB over it | 4.1 | 21.1 |
| Playing 20 dB over it | 3.6 | 14.8 |
| A live room | 4.6 | 20.2 |
| A 2 s loop | 2.9 | 5.3 |
| Doubled in pure tones | −3.9 | −3.7 |

Three overdubs on top of each other (lead, chords, sax), each over the speaker's version of every layer
before it: all the old loop left in the three layers together, against the playing in them.

| First layer | Nothing done | Before | Now |
|---|---|---|---|
| Strummed guitar | −6.6 dB | −13.5 dB | −34.5 dB |
| Band | −6.5 dB | −14.9 dB | −34.0 dB |

After a count-in, the loop 330 ms late: 22.7 dB (15.5 when fitted as if it had been playing); 600 ms late: 23.4
(11.4). At 45 ms the difference is 0 to 4 dB on these loops, which fade before their end, and 5 to 11 dB on the
research session's, which ring to theirs.

The bleed research session (its write-up, `docs/proposals/looper-bleed.md`, lands with its own branch) measured this
on scenes of its own: 27 dB removed on average, 16 before. Taken from it: `suppressResidual`'s `most` at 0.01 instead
of 0.05, half a dB better here for a part that doubles the loop, nothing lost where there is a loop to remove. Not yet: choosing the length of
the room's tail per take (up to 7 dB in an echoing room, 1 to 1.5 s more work), and learning the speaker from a round
nobody plays in. Real recordings come first (its C31).

## How loud

Bryan: full volume, or if that is a bad idea, "considerably louder". Louder than the loop's own level, out of
the simulated speaker, and the loop left in the layer, against the playing (the player 10 dB over the loop at
its own level):

| Way | Sent | From the speaker | Left in the layer |
|---|---|---|---|
| Its own level | 0 dB | 0 dB | −35 to −44 dB |
| Until now: twice, clipped | +6 | +4 to +5 | −29 to −38 |
| **Chosen: limiter at 3** | **+10 to +11** | **+5 to +9** | **−28 to −37** |
| Limiter at 4 | +11 to +12 | +5 to +9 | −28 to −37 |
| Four times, clipped | +12 | +6 to +10 | −23 to −33 |

- **Chosen: 3.** 4 adds under 1 dB, too little to hear. Clipping harder adds 1 to 2 dB and leaves 4 to 7 dB
  more of the loop. So the app sends about all it can; against the build Bryan has, that is 2 to 4 dB more
  from the speaker, less if the speaker is already limiting.
- **Why it still sounds quiet on a phone:** iOS turns an app down while its microphone is open (WebKit bugs
  [243897](https://bugs.webkit.org/show_bug.cgi?id=243897) and
  [236219](https://bugs.webkit.org/show_bug.cgi?id=236219)). WebKit's own session asks for the loudspeaker, so
  the earpiece isn't the likely cause; read in the source, not measured on a phone. A page can't change that
  level. The phone's volume buttons can.
- **To compare on the phone:** Settings › "Loop louder while overdubbing": Never, or On the speaker.
- With headphones the loop plays at its own level, and nothing is taken out.

Time on the Mac: 1 to 1.5 s for an 8 s loop, 4 to 5 s for 60 s, in a worker; the raw layer plays until then.
A 60 s loop needs about 380 MB for that moment. Neither is measured on a phone.

## What it can't do well

- **A part that doubles the loop**, the same notes at the same moments: little to tell the two apart by.
- **Very short loops** (2 s): too few notes to learn the room from.
- If a phone's speaker or microphone behaves in a way the simulation doesn't, only a real take will show it.
  Settings › Advanced › "Save the last overdub for checking" saves one: the take on the left, what the
  speaker played on the right.

## Research

- Kawamura et al., [Acoustic object canceller](https://asmp-eurasipjournals.springeropen.com/articles/10.1186/s13636-023-00300-y) (EURASIP JASM,
  2023): a known sound removed by lining it up, then a maximum-likelihood fit. The closest match to this case.
  Read as an abstract only; the page didn't load.
- Gorlow, Ramona and Pachet, [arXiv 1611.08905](https://arxiv.org/abs/1611.08905): taking an accompaniment
  out of a live take; short-time filtering did better than adaptive filters.
- The browser's own echo cancelling (AEC3) was tried in round 3 and made playing louder than the loop worse:
  [table](../features/looper-flow.md).

## Headphones, on the main screen

Bryan: "make it very apparent in the looper that headphones are recommended". A line at the top of the Looper,
before the first recording, whenever the sound comes out of a speaker or the app can't tell: "Use headphones
for clean layers: the microphone hears the speaker." The app sends it to the tool in its own language
(`state.headphonesTip`, six languages), as a tool's own text is English only, and leaves out its tip under the
tool. It lights up during the first overdub. Once there is a loop its place is kept, so nothing
moves; when headphones come off only then, the app's tip under the tool says it. On phones up to about 410 px
wide, no row is kept for Undo and Redo before the first recording: the line needs that room.

The Looper now also hears of headphones going in or out while it is idle (`watchOutput`); before, it looked only as
a recording began. Under a take it waits for the end.

## The first press refused

A browser test failed now and then: Record left "Ready to record". The app takes 10 requests a second from a tool,
and the press was the 11th ("Too many requests"). Opening the microphone before the count-in and the headphones line
had added two. One is gone, and `lab.looper`'s `monitor`, `sources` and `headphones` go again when refused, so a
quick press isn't lost.

## 29 December: the fit goes up to 24 kHz (was 16)

The bleed research session ran the clean-up on Bryan's own phone recordings, the first real ones. His phone puts
a lot of the loop into the microphone over 10 kHz, also over 16 kHz, where the fit stopped; the step after it
only knows the echo that was fitted, so everything higher stayed in. The simulated speakers had little up there,
which hid it. `FIT_DEFAULTS.top` is now 24,000 Hz (half the sample rate at 48 kHz, capped there below it).

The research session's figures on the real recordings (dB of loop taken out, whole clean-up):

| Recording | Live today | Stopping at 16 kHz | Up to 24 kHz |
| --- | --- | --- | --- |
| Silent take 1 | 26.1 | 19.3 | 26.1 |
| Silent take 2 | 25.6 | 15.4 | 23.2 |
| Take 1 with a solo 10 dB over the loop | 18.1 | 28.5 | 34.9 |
| Take 2 with a solo as loud as the loop | 19.5 | 14.9 | 22.9 |
| Take 2 with a solo 10 dB over the loop | 19.1 | 24.9 | 32.7 |

That table counts everything up to 21 kHz, and all this change gains is over 16 kHz, which few adults hear. It is
for young ears, and for bright echoes that pile up layer on layer. Below 15.5 kHz the two limits come out the same.

Counting only up to 15.5 kHz, the fair comparison with the live clean-up (dB, take 1 / take 2; harm is how far under
the playing it lies, so higher is better):

| Playing | Loop out, live | Loop out, now | Harm, live | Harm, now |
| --- | --- | --- | --- | --- |
| Nobody | 25.7 / 25.4 | 25.7 / 23.3 | | |
| Solo as loud as the loop | 19.5 / 20.1 | 25.7 / 23.3 | 27 / 29 | 39 / 39 |
| Solo 10 dB over it | 14.1 / 15.5 | 25.5 / 23.2 | 19 / 20 | 46 / 46 |
| Voice as loud as the loop | 24.5 / 24.1 | 26.0 / 23.8 | 33 / 34 | 41 / 40 |

So on his phone it is cleaner under a solo and does the playing much less harm; under a voice about as clean, and with
nobody playing level to 2 dB behind. The playing was mixed in afterwards; the loop's sound is real.

Not covered: the louder loop. These files were recorded at the old level, so whether the louder one distorts more on his
phone is open (C30 asks for that recording). Tried on them and left out: `chooseFit` (under 0.2 dB), fitting again in
short stretches (up to 3 dB better, up to 5 worse under a loud solo), and a listening pass (nothing gained).

Here, two new scenes with hi-hats up to 24 kHz: 10.0 and 9.8 dB out before, 29.3 and 22.4 after. The fit takes
about 1.4 to 2 times as long (measured on a busy Mac, so roughly; not timed on an iPhone). It runs in a worker,
and the take plays as recorded until it is done.

## 29 December: a tick of the old loop at the take's start

The bleed research session found it on two matching silent recordings from Bryan's phone, whose loop ends loudly. A
take's start and end are joined over 12 ms (`SEAM_S` in `looper.ts`): what is heard just past its end is faded into its
start. On a speaker that is the loop's ending, still arriving. After a count-in the fit took the start for silent, so
that piece stayed in, once a round. The fit now works out the echo past the end and gives it the same fades. An overdub
onto a loop already playing had a smaller fault of the same kind (the seam holds the loop up to 3 dB louder than was
taken out), fixed too; no real recording covers that one.

- On his recordings (theirs, 110 Hz to 15.5 kHz, the count-in case): 21.2 dB of loop out before, 25.9 and 25.8 after,
  the tick 30 dB lower. Two takes whose loop ends quietly: no change to speak of.
- Simulated, in those 12 ms alone: 0 dB out before and 19 to 23 after; while the loop played, 15 and 23.
- Not covered: takes ended early, and sound on sound.

<a id="the-first-chord-doubled"></a>

## 29 December, build 44: the first chord doubled, then clean

Bryan, no headphones: in an overdub "the first like chord of what I was playing, you can hear some weird duplication.
And then very quickly it sounds clean." Not known yet: whether it comes back each time round. Analysis only so far.

**Likeliest: the uncleaned layer is heard until the clean one is ready.** When an overdub ends, `#progress` and
`#keepLayer` (`looper.ts`) play the take as recorded straight away, and `#clean` swaps the clean one in when the worker is
done. Measured with the app's code on Bryan's silent takes (files 1, 2, 6, 7: 7 to 11 s, build 43):

| | Old loop in the first 4 s, against the loop itself |
| --- | --- |
| Uncleaned layer | 5 to 9 dB under it, 47 ms late: easily heard as a double |
| Clean layer | 22 to 28 dB under it |

The clean-up took 2.2 to 5.3 s on a busy Mac (all seven takes); not measured on an iPhone. It would happen on the
first round only, and end suddenly. If the next overdub starts before the swap, it lasts until that one ends.

**Less likely, checked:**

- *The clean-up settling at the start:* it fits the whole take at once. The clean takes' first second is about as quiet as the
  rest (−48 to −54 dB), except the first 10 ms of files 6 and 7 (−32 to −36): a tick each round when a loop ends loudly.
  A real fault, not fixed, but far shorter than a chord.
- *A first chord that doubles the loop* (made up, mixed into files 1 and 2): 15 to 20 dB under the chord once clean.
- *A layer started twice:* the old source stops at the moment the new one starts. Nothing in the code overlaps.
- *The count-in's click:* it is over a beat before, and is a click, not a chord.

**To tell them apart:** gone from the second or third round on, it is the swap; there every round, it is in the clean layer. The Looper
sound report has the times: "mic close" to "loop taken out" is about how long the uncleaned layer played. The saved
overdub is always the *uncleaned* take, so hearing the double in it proves nothing; cleaned with this code it shows whether the start comes out clean.

**A fix to try:** begin cleaning before the take ends. From only its first half, the first 3 s came out as clean as from
all of it (0 to 3 dB better) on the four silent takes. The clean start would play at once and the whole take follow. Short loops
leave too little time for that and need another answer.
