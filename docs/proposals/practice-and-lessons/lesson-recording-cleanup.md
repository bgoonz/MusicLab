# Cleaning the echo out of a lesson's recording

30 December 2026. **Recommendation: no, don't build it now.** It would work, but the lesson already says while it is running that speakers
leak ([how](../../investigations/lesson-echo.md)), and headphones then fix the lesson *and* the recording. This would be a slow repair
after the fact, with a lot of new code around it.

## The question

A recording mixes both microphones into one track while it runs (`useRecorder.ts`), so a leak stays in it as an echo. Could the
Looper's removal (`looper-bleed.ts`) take it out afterwards?

**Not from today's recordings.** It needs the two sounds apart: what the speakers were given, and what the microphone heard.

## What was measured

Simulated lessons of 20 seconds (`tests/bench/lesson-echo/recording.ts`): a laptop's speaker on one clock, and a Bluetooth speaker with clocks
100 ppm apart. Nobody has heard the result.

| | Echo taken out | Your playing |
|---|---|---|
| Nobody playing | 14 to 27 dB | – |
| Another part played over it | what is wrong with the sound falls by 16 to 27 dB | unharmed (under 0.1 dB lost) |
| Two people on the same notes, different instruments | 8 to 15 dB less wrong with a loud leak, nothing gained with a faint one | about 0.1 to 0.3 dB lost |
| The same notes on the same instrument | from 15 dB better to **11 dB worse** | up to 1 dB lost |
| No leak | nothing changes: it isn't found, so nothing is touched | unharmed |

**Finding it is the weak part.** In 20 seconds the Looper's own limit found 14 of 48 leaks: 13 of 16 on one clock with nobody or
another part playing, but 1 of 24 over the drifting Bluetooth speaker and none on the same notes. The table's
rows for those assume the delay is already known from clearer moments of the same lesson, which would have to be built.

## What it would take

- **Two tracks.** Two more recorders beside today's, one for each person's sound: about 45 MB more for each person and hour at 96 kbps. Neither replaces
  the video, so the cleaned sound has to be mixed and put back into the video file, which needs a library the app doesn't have.
- **An hour, in pieces.** An hour of one voice is 690 MB as samples, so it has to be decoded and cleaned 30 seconds at a time, with the pieces
  joined without a seam. The Looper's cleaning is made for one short loop.
- **Time.** 11 s of work for 30 s of sound: **about 22 minutes for an hour's lesson**, on one core of this cloud machine. A good laptop is likely quicker; not measured.
- **Memory.** About 300 MB at 30 seconds a piece, 800 MB at two minutes.
- **iPhone.** The page has to stay in front the whole time, and Safari may close a page that uses this much. I wouldn't offer it there.
- **Only one side is easy.** Your own leak is found against what your device played. The other person's leak comes back through the network, whose
  changing delay makes it harder; not measured.

All that for the lessons where someone recorded, on speakers, and ignored the notice.

## If it comes up again

Look again if musicians report echoes in recordings after the notice is live. The cheap first step would be keeping the two people's sound as two
separate files beside the video: useful by itself (listen to only the student), and it keeps this open.
