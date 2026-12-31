# AI build test tools, 11 December 2026

Every tool built in the [cheaper AI builds](../../plans/ai-and-money/ai-build-cost-and-speed.md) test runs 1 and 2 (Sonnet 5.5, made-up requests, no user data), kept so Bryan can try them again and decide which to keep. Each `.html` is a tool file: in the app, **Your tools › Import tool file** and pick one. The folder names say which prompt built it.

- **Run 1:** today's full prompt against the smaller prompt (`lean-v1`). The new-tool pairs (`n-…`) and five change or fix pairs (`r-…`, `p-…`).
- **Run 2:** the smaller prompt against the smaller prompt plus the brief. New tools only.
- **Rated:** Bryan's blind rating (which was better). A dash means not rated.
- Not built, so not here: run 1 `p-chord-load` with the full prompt, and run 2 `n-vague-timing` with the brief (the cost cap stopped them). Run 1's `p-chord-load`, `p-spaced-random` and `p-transcribe-media` weren't rated.
- A blind code review of run 2 is in the shared session notes (`c9-run2-code-review.md`). Known bugs: run 2 `n-rudiments` with the brief is cut off and doesn't run; run 2 `n-strumming` with the brief reloads the wrong level; run 2 `n-chord-tone-targets` with the smaller prompt plays C7 for Cmaj7; run 2 `n-odd-meter` with the smaller prompt never scores the last block.

## Run 1

| Request | Files | Rated |
| --- | --- | --- |
| `n-behind-the-beat`: Help me practise playing slightly behind the beat for a laid-back feel. A click at 80 BPM, I clap or tap… | [full prompt](run-1/n-behind-the-beat--full-prompt.html), [smaller prompt](run-1/n-behind-the-beat--smaller-prompt.html) | full prompt |
| `n-rudiments`: A snare rudiment trainer. Show paradiddles, double strokes and flam taps as R and L sticking over a click,… | [smaller prompt](run-1/n-rudiments--smaller-prompt.html), [full prompt](run-1/n-rudiments--full-prompt.html) | full prompt |
| `n-melodic-dictation`: Melodic dictation: play a short four-bar melody in C major, I write what I hear on the staff, then it… | [full prompt](run-1/n-melodic-dictation--full-prompt.html), [smaller prompt](run-1/n-melodic-dictation--smaller-prompt.html) | smaller prompt |
| `n-dynamics`: Practise dynamics. Ask me to play a phrase pianissimo, then mezzo-forte, then fortissimo, listen through… | [smaller prompt](run-1/n-dynamics--smaller-prompt.html), [full prompt](run-1/n-dynamics--full-prompt.html) | smaller prompt |
| `n-strumming`: Guitar strumming pattern trainer: show a one-bar pattern of down and up strums with accents and rests over… | [full prompt](run-1/n-strumming--full-prompt.html), [smaller prompt](run-1/n-strumming--smaller-prompt.html) | smaller prompt |
| `n-interleaved`: A practice session planner for three things I'm working on, like a scale, a hard passage and… | [smaller prompt](run-1/n-interleaved--smaller-prompt.html), [full prompt](run-1/n-interleaved--full-prompt.html) | about the same |
| `n-bass-by-ear`: Play a two-chord vamp with a band and a simple bass line, then mute the bass and have me sing or play the… | [full prompt](run-1/n-bass-by-ear--full-prompt.html), [smaller prompt](run-1/n-bass-by-ear--smaller-prompt.html) | about the same |
| `n-chord-tone-targets`: Improvisation drill over a ii–V–I backing: before each chord it shows a target, the 3rd or the 7th of the… | [smaller prompt](run-1/n-chord-tone-targets--smaller-prompt.html), [full prompt](run-1/n-chord-tone-targets--full-prompt.html) | full prompt |
| `n-odd-meter`: Odd-meter counting: 7/8 and 5/8 with the groupings shown (2+2+3, 3+2+2, 3+2) and accented clicks on each… | [full prompt](run-1/n-odd-meter--full-prompt.html), [smaller prompt](run-1/n-odd-meter--smaller-prompt.html) | full prompt |
| `n-vibrato`: Vibrato trainer for violin or voice: I hold a note while it shows my vibrato speed and width live against… | [smaller prompt](run-1/n-vibrato--smaller-prompt.html), [full prompt](run-1/n-vibrato--full-prompt.html) | full prompt |
| `n-transpose-midi`: Transpose at sight: show a short melody on the staff in C, name a new key, and I play it in that key on my… | [full prompt](run-1/n-transpose-midi--full-prompt.html), [smaller prompt](run-1/n-transpose-midi--smaller-prompt.html) | full prompt |
| `n-worksheet-pdf`: Make me a printable worksheet of 12 random intervals on the treble staff to name, with an answer key on a… | [smaller prompt](run-1/n-worksheet-pdf--smaller-prompt.html), [full prompt](run-1/n-worksheet-pdf--full-prompt.html) | smaller prompt ("Tool A doesn't even work") |
| `n-vague-timing`: something to help my timing | [full prompt](run-1/n-vague-timing--full-prompt.html), [smaller prompt](run-1/n-vague-timing--smaller-prompt.html) | smaller prompt |
| `r-interval-range`: Keep the intervals within one octave and add the tritone. | [smaller prompt](run-1/r-interval-range--smaller-prompt.html), [full prompt](run-1/r-interval-range--full-prompt.html) | about the same |
| `r-gap-defaults`: Start at 70 BPM and add a setting for how many bars stay silent (1 to 4). | [full prompt](run-1/r-gap-defaults--full-prompt.html), [smaller prompt](run-1/r-gap-defaults--smaller-prompt.html) | about the same |
| `r-video-back5`: Add a button that jumps back five seconds. | [smaller prompt](run-1/r-video-back5--smaller-prompt.html), [full prompt](run-1/r-video-back5--full-prompt.html) | about the same |
| `r-looper-countin`: Add a two-bar count-in option before the first recording. | [full prompt](run-1/r-looper-countin--full-prompt.html), [smaller prompt](run-1/r-looper-countin--smaller-prompt.html) | about the same |
| `p-offbeat-save`: An offbeat click ladder. | [smaller prompt](run-1/p-offbeat-save--smaller-prompt.html), [full prompt](run-1/p-offbeat-save--full-prompt.html) | about the same |
| `p-chord-load`:  | full prompt: not built | — |

## Run 2

| Request | Files | Rated |
| --- | --- | --- |
| `n-behind-the-beat`: Help me practise playing slightly behind the beat for a laid-back feel. A click at 80 BPM, I clap or tap… | [smaller prompt](run-2/n-behind-the-beat--smaller-prompt.html), [smaller prompt + brief](run-2/n-behind-the-beat--smaller-prompt-plus-brief.html) | smaller prompt + brief |
| `n-rudiments`: A snare rudiment trainer. Show paradiddles, double strokes and flam taps as R and L sticking over a click,… | [smaller prompt + brief](run-2/n-rudiments--smaller-prompt-plus-brief.html), [smaller prompt](run-2/n-rudiments--smaller-prompt.html) | smaller prompt ("Both of them did not work, had errors and were hard to understand the intent of.") |
| `n-melodic-dictation`: Melodic dictation: play a short four-bar melody in C major, I write what I hear on the staff, then it… | [smaller prompt](run-2/n-melodic-dictation--smaller-prompt.html), [smaller prompt + brief](run-2/n-melodic-dictation--smaller-prompt-plus-brief.html) | smaller prompt + brief |
| `n-dynamics`: Practise dynamics. Ask me to play a phrase pianissimo, then mezzo-forte, then fortissimo, listen through… | [smaller prompt + brief](run-2/n-dynamics--smaller-prompt-plus-brief.html), [smaller prompt](run-2/n-dynamics--smaller-prompt.html) | smaller prompt + brief |
| `n-strumming`: Guitar strumming pattern trainer: show a one-bar pattern of down and up strums with accents and rests over… | [smaller prompt](run-2/n-strumming--smaller-prompt.html), [smaller prompt + brief](run-2/n-strumming--smaller-prompt-plus-brief.html) | smaller prompt + brief |
| `n-interleaved`: A practice session planner for three things I'm working on, like a scale, a hard passage and… | [smaller prompt + brief](run-2/n-interleaved--smaller-prompt-plus-brief.html), [smaller prompt](run-2/n-interleaved--smaller-prompt.html) | smaller prompt + brief |
| `n-bass-by-ear`: Play a two-chord vamp with a band and a simple bass line, then mute the bass and have me sing or play the… | [smaller prompt](run-2/n-bass-by-ear--smaller-prompt.html), [smaller prompt + brief](run-2/n-bass-by-ear--smaller-prompt-plus-brief.html) | smaller prompt + brief |
| `n-chord-tone-targets`: Improvisation drill over a ii–V–I backing: before each chord it shows a target, the 3rd or the 7th of the… | [smaller prompt + brief](run-2/n-chord-tone-targets--smaller-prompt-plus-brief.html), [smaller prompt](run-2/n-chord-tone-targets--smaller-prompt.html) | smaller prompt + brief |
| `n-odd-meter`: Odd-meter counting: 7/8 and 5/8 with the groupings shown (2+2+3, 3+2+2, 3+2) and accented clicks on each… | [smaller prompt](run-2/n-odd-meter--smaller-prompt.html), [smaller prompt + brief](run-2/n-odd-meter--smaller-prompt-plus-brief.html) | smaller prompt |
| `n-vibrato`: Vibrato trainer for violin or voice: I hold a note while it shows my vibrato speed and width live against… | [smaller prompt + brief](run-2/n-vibrato--smaller-prompt-plus-brief.html), [smaller prompt](run-2/n-vibrato--smaller-prompt.html) | smaller prompt + brief |
| `n-transpose-midi`: Transpose at sight: show a short melody on the staff in C, name a new key, and I play it in that key on my… | [smaller prompt](run-2/n-transpose-midi--smaller-prompt.html), [smaller prompt + brief](run-2/n-transpose-midi--smaller-prompt-plus-brief.html) | smaller prompt + brief |
| `n-worksheet-pdf`: Make me a printable worksheet of 12 random intervals on the treble staff to name, with an answer key on a… | [smaller prompt + brief](run-2/n-worksheet-pdf--smaller-prompt-plus-brief.html), [smaller prompt](run-2/n-worksheet-pdf--smaller-prompt.html) | smaller prompt |
| `n-vague-timing`: something to help my timing | [smaller prompt](run-2/n-vague-timing--smaller-prompt.html), smaller prompt + brief: not built | — |
