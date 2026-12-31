# Practice improvements for returning musicians

The 19 December web release `ebb83871` includes the first five improvements.
[Microphone detection](../../features/tools/listening-bench.md#tap-results-19-december-2026) meets the 5 ms goal
in quiet and through a simulated phone filter. Noise and a running click still need work. The release
also includes [adaptive practice](../../log/songs-and-sound/2026-12-19-adaptive-practice.md), [named setups](../../features/tools/setups.md),
[recovery](../../log/website/2026-12-19-recovery.md) and [faster startup](../../archive/plans/website/performance-next.md#practice-startup-on-19-december-2026).
Cold starts improved on all seven entry points but still exceed 2.5 seconds. The next new area is
[AI tool quality](../ai-and-money/build-reliability.md), starting with the unpaid test cases.

## 1. Hear the musician accurately

Timing Trainer, Polyrhythm Trainer, Rhythm Reading and Trade Fours use the same microphone attack detector. A missed clap can turn a correct answer into a wrong one. The shared detector now hears quieter beginnings and counts fewer ringing hits twice. Each exercise still decides how to handle a speaker click.

1. Use the [19 December tap results](../../features/tools/listening-bench.md#tap-results-19-december-2026) as the baseline. Over a click, detection rose from 71.8% to 86.1% and extras fell from 230 to 19. In noise, extras fell from 500 to 35 but detection slipped from 75.2% to 74.1%. Track both measures alongside the 95th percentile absolute timing error.
2. Test a quiet hit close to a louder click, the two bursts of a single clap, ringing percussion and genuinely fast repeated notes. Preserve the input clock and the worklet's processing budget. Avoid muting the beat where a player should land.
3. Run the same signals before and after. Increase recall over a click, cut double counts, and check timing against the [5 ms target](professional-tool.md#scoreboard). Guard against false alarms in noise and regressions on clean attacks. Include a click-only control because the bench can match a detected attack to the backing click.
4. Check the browser microphone path with simulated input. Keep real speaker bleed, distance and phone microphones in the existing [device checks](../phone-apps/mobile-offline.md#physical-device-checks). Label simulated results separately.

## Priorities and follow-ups

| Rank | Improvement | First useful change and how to check it |
| --- | --- | --- |
| 2 | [Adaptive practice](../songs-and-scores/score-player.md#phase-5-practising-against-it-medium) | In Play It as Written, offer to loop the weakest bars at a slower speed after a scored attempt. Raise tempo after clean repeats and return to the whole piece. Test a scripted sequence of misses, clean passes and a retry. Extend to Score Player and Tab Riff Trainer after that. |
| 3 | [Named setups](professional-tool.md) | Save two named settings and state snapshots of one tool, reopen either from the Library and verify independent edits. Start private. Keep media local and check what a share link would disclose before adding sharing. |
| 4 | [Recovery and data safety](professionalization-pass-3.md#data-that-can-be-lost) | Protect existing tools on import, block settings overwrites after failed reads and restore interrupted drills. Exercise refresh, quota errors, account switches, export round trips and late AI edits. |
| 5 | [Faster startup](../code/performance-next.md) | Measure which parts of the sandbox can load on demand without delaying the first sound or changing tool APIs. Keep the 300 KiB homepage and 2.5 s practice goals. Check cold and repeat visits separately. |
| 6 | [AI tool quality](../ai-and-money/build-reliability.md) | Expand the eight dry cases toward 25–40, including musical timing, safe edits and phone layouts. Require known broken fixtures to fail for the right reason. Keep paid runs behind A32. |
| 7 | [Personal practice dashboard](professionalization-pass-3.md#what-would-make-it-special) | **Declined by Bryan, 29 December 2026.** Prototype weekly minutes, best clean tempos and a suggested exercise from existing records. Check duplicate sessions, midnight and empty histories. Leave public rollout and streaks for the existing decisions. |
| 8 | [Music-stand display](professional-tool.md) | Show large tempo, beat, chord or note and accessible transport controls in portrait and landscape. Check both themes and use at a distance. |
| 9 | [Lessons and routines](routine-editor-and-lesson-context.md) | Show the teacher's goal beside each drill and open its score. Check two drills that use the same tool, missing lessons and private material on shared copies. |
| 10 | [Tuner](../../features/tools/listening-bench.md#tuner-after-the-fixes-11-december-2026) | Reduce low-note octave slips with a click. Rerun the full instrument set against 99% correct, under 0.5% octave slips and median error within two cents. |

## Follow-on ideas

- Let a musician turn a selected passage or mistake into an exercise, compare two takes, track personal records and build a warmup from recent misses.
- Remember tuning, transposition and input preferences per instrument. Offer diagnostics for microphone permissions, routing and latency.
- Carry a progression into the band, a passage into the looper or a melody into a reading exercise. Test that each handoff keeps tempo, key and range.
- Turn stable measurements of pitch, rhythm, playback and scoring into regression checks that run before release.
