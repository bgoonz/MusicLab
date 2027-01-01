# Speakers that leak in a live lesson

30 December 2026. When one person's speakers reach their microphone, the *other* person hears themselves back. In music
mode nothing removes that. This page says what others do, what we measured, and why the app now **notices** a leak but
doesn't **remove** it live. Cleaning a recording afterwards is [its own page](../proposals/practice-and-lessons/lesson-recording-cleanup.md).

Everything measured here is simulated or between two pages on one computer. **No real speaker, room or phone has been tried.**

## Decisions

| Question | Answer |
|---|---|
| Notice a leak during a lesson? | **Built**, music mode only. No false alarm in ordinary lessons; loud leaks found within a minute or so. |
| Say in the sound check whether the test sound came through the speakers? | **Built.** |
| Remove the echo live, with our own filter? | **No, left out.** It takes part of your own playing away when both play the same notes, also with no leak at all. |
| What to tell people? | Headphones first. Turning music mode off helps most with talking; with music it removes less and dulls the playing. |

## How others handle it

*Read* means the source or manual was read for this page. *Extract* means only a search result was seen, because the site
was blocked here: treat those as unchecked. No code was copied from any of them.

| Who | Echo | Held notes, both playing | Delay and cost | Licence |
|---|---|---|---|---|
| Browser calls: [WebRTC AEC3](https://github.com/webrtc-mirror/webrtc/tree/main/modules/audio_processing/aec3) (read) | A linear filter up to 8 kHz, then turns down what is left, band by band | Its filter [stops learning](https://github.com/webrtc-mirror/webrtc/blob/main/modules/audio_processing/aec3/refined_filter_update_gain.cc) while a narrow peak holds over 40 ms, so held notes are left to the [turning down](https://github.com/webrtc-mirror/webrtc/blob/main/modules/audio_processing/aec3/suppression_gain.cc), which also hits the player | 4 ms blocks, native. A page can't have its linear part alone | BSD-style |
| [SpeexDSP](https://github.com/xiph/speexdsp/blob/master/libspeexdsp/mdf.c) (read) | Linear filter; the rest is a separate step | No special case for both sounding, it learns more slowly. Its [manual](https://github.com/xiph/speexdsp/blob/master/doc/manual.lyx): two sound cards "will not work" | Small; can be built for browsers | 3-clause BSD |
| [DTLN-aec](https://github.com/breizhn/DTLN-aec), [LocalVQE](https://github.com/localai-org/LocalVQE) (README read) | Small neural networks trained on speech | Nothing said about music. LocalVQE works at 16 kHz, so nothing over 8 kHz is left | LocalVQE: 16 ms, 1.3 ms of work each on a desktop; phones not stated | MIT, Apache-2.0 |
| [Jamulus](https://github.com/jamulussoftware/jamulus/blob/main/src/clientdlg.cpp) (read) | None: headphones. Mutes you if the meter hits the top in the first 3 s | Untouched | None | AGPL/GPL |
| [JackTrip](https://github.com/jacktrip/jacktrip/blob/main/src/Analyzer.cpp) (read) | None. Mutes on a loud, growing peak: howling, not an echo | Untouched | None | MIT, part GPL |
| [SonoBus](https://github.com/sonosaurus/sonobus) (README read) | None: headphones | Untouched | None | GPL-3.0 |
| Zoom [original sound](https://online.berklee.edu/help/en_US/zoom/1793280-how-to-configure-zoom-audio-settings-for-music-performance) (extract) | Echo removal off only with headphones; a user says it [comes back on by itself](https://community.zoom.com/meetings-2/cannot-stop-echo-cancellation-in-original-sound-for-musicians-w-latest-zworkplace-on-w11-78443) | Not published | Not published | Closed |
| [Google Meet](https://workspaceupdates.googleblog.com/2021/08/helping-users-prevent-echo-in-google.html) (extract) | **Tells the person who causes the echo**, and offers a headset, a lower volume or mute | – | – | Closed |
| [Forte](https://www.fortelessons.com/blog/background-noise-in-online-music-lessons) (extract) | For echo, turn noise suppression on | It says long notes will suffer | Not published | Closed |
| [Cleanfeed](https://cleanfeed.net/knowledge/eliminating-echo) (extract) | Off by default; a "No headphones" choice trades quality | Not published | Not published | Closed |
| [JamKazam](https://jamkazam.freshdesk.com/support/solutions/articles/66000123546) (extract) | Headphones | Not published | Not published | Closed |
| Rock Out Loud Live | Nothing found | | | Closed |

Nobody we found claims full-quality music on open speakers. Telling the person whose speakers leak is what Meet does too.

## Noticing a leak: how, and how surely

The app knows what it handed to the speakers, so it looks for that in the microphone with the Looper's `followDelay`
([looper-bleed.ts](../../apps/web/src/sandbox/looper/looper-bleed.ts), which now also returns how clear the match is and is
otherwise unchanged). Because it compares sound this device *received*, delay on the network doesn't matter. The rules and
limits are in [echo-match.ts](../../apps/web/src/live/echo/echo-match.ts):

- A match has to stand **20 times** over its median (25 in the sound check, which has one try). Ordinary playing with no
  leak reached 15 by chance. The Looper's own limit of 40 would miss too many leaks in 4 seconds of sound.
- **Five checks out of seven** have to agree on the delay, to 3 ms. Two synthesizers, or the same sampled instrument in both rooms,
  do match, but at a different delay each time.
- A match that is at least as strong *backwards* in time is the other side's leak, and says nothing here.
- Delays up to 0.76 s are searched, which covers Bluetooth.

**No leak: simulated hours with a false alarm, of 1,000 for each kind**

| What sounds | Wrong hours |
|---|---|
| Silence, speech, playing over it, unison on another instrument, the click in both rooms, the other side's leak | 0 |
| Two synthesizers, another part or in unison | 0 |
| The same sampled instrument in unison (two digital pianos with the same sound) | 2 |
| **The same recording playing in both rooms in step** | always: it can't be told from a leak |

**A leak: noticed within** (tunes, chords and speech together; level is the leak against what the speakers were given)

| Leak | Nobody else playing: 1 min, 1 hour | Playing over it: 1 min, 1 hour |
|---|---|---|
| as loud | 85%, 100% | 74%, 95% |
| 10 dB down | 83%, 97% | 54%, 78% |
| 20 dB down | 77%, 94% | 32%, 50% |
| 30 dB down | 50%, 66% | 17%, 29% |
| 40 dB down | 30%, 47% | 3%, 9% |

Every match over the limit in a leaking room was at the right delay. The hours are drawn at random from measured checks (up to 24 lessons of 24
seconds without a leak and 12 with one, for each kind), with the wander of the delay seen in Chromium added: an estimate, not a recording of hours. Clocks more
than about 200 millionths apart make the checks disagree, and such a leak is missed.

**The sound check.** With no leak the test sound matched up to 5 times the median, 18 with a synthesizer playing over it. In a quiet room a leak
gave at least 40 when loud, 37 at 20 dB down and 21 at 30 dB down, where it says it can't tell.

**Cost.** 4 seconds of sound every 24 or so (every 5 while something was found), only while the other person sounds. One check is about
0.3 s of work in a Worker here (0.6 s when something matches), so 1 to 3% of one core. In a real call between two pages on this
4-core cloud machine a check took 0.5 to 1.0 s, up to 5.6 s with three such calls at once; the page itself wasn't kept
waiting for it. Not measured on a phone.

**Found only in a real browser:** Chromium buffers a stream afresh for each new Web Audio node, which moved the delay by
10 ms between checks. So one recorder stays open for a whole round of checks.

**Broken sound delays the notice** (1 January). With both pages' audio held up for 400 ms every 6 s, every check still found
the echo plainly (60 to 290 times the median), but its delay went back and forth by 40 ms, rounds were dropped, and the
notice came after 65 s instead of 23 (short pauses, as in the test). Calculated with breaks of 10 ms that add up: one every 10 s
costs little, one every 5 s or more often mostly hides it. Left alone: accepting a delay that moves is what would
mistake two people on the same sampled instrument for a leak.

## Removing it live: why not

Two cancellers on the same simulated lessons: our own linear one (a page could run it in an AudioWorklet) and the browser's
(WebRTC's AEC3 itself). Where someone plays, they start after 8 quiet seconds, so each filter has learned undisturbed: its best case. "Playing lost" is how much quieter your own playing got.

| | Our linear filter | Browser, echo removal only |
|---|---|---|
| Speech echo taken out, nobody playing | 23 to 25 dB; **8 to 10** when the clocks drift 60 to 100 ppm | 39 dB |
| Music echo taken out, nobody playing (piano tune) | 13 dB; 3 to 7 with drift | 4 to 13 dB |
| Another part played over it, no leak | change 18 dB under the playing | 18 dB under |
| **Same instrument, same notes, no leak** | **4.7 dB of the playing lost**, change only 3 dB under it | 3.2 dB lost |
| The same, learning more slowly | 3.7 dB lost | – |

- **Unison** is the reason. Teacher and student playing the same line is an ordinary lesson. The filter can't tell your note from their
  echo, so it takes yours, also in headphones where nothing leaks. That would make today's lessons worse.
- **Drift and Bluetooth:** two devices' clocks undo what the filter learned. Speex's manual says the same.
- **Speaker distortion** mattered less here (2 dB) than expected.
- **Added delay and routing:** the sent sound would have to go through Web Audio instead of straight from the microphone:
  at least one more buffer, and a call that goes silent if that audio context stops (a phone call on an iPhone does that).
- A caveat in its favour: ours is a plain filter with no drift correction, so a better one could do better on drift. It wouldn't solve unison.

**What would change this answer.** A canceller that loses under 0.5 dB in unison in the bench, and then a two-room test: two people,
two kinds of laptop and an iPhone, speakers on, the same held notes and the same tune together, recorded with it on and off. Nobody
should be able to tell the playing apart, and the echo should be at least 20 dB down within 5 seconds.

**Today's sound is untouched.** [The browser test](../../tests/e2e/practice/lesson-echo.spec.ts) checks in a real call that the
microphone's own track is what is sent, that nothing new is connected to the speakers, and that the volume is the same.

## Run it again

[tests/bench/lesson-echo](../../tests/bench/lesson-echo/README.md): everything is worked out, nothing is played.
