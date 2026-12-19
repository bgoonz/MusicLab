# Practice improvements for returning musicians

19 December 2026. The first microphone changes merged at `0c2a9b95` and await the combined app release. [Measured results](../features/listening-bench.md#tap-results-19-december-2026) meet the 5 ms timing goal in quiet and through a simulated phone filter. Noise and a running click still need work. Other sessions merged initial work on [adaptive practice](../log/2026-12-19-adaptive-practice.md), [named setups](../features/setups.md) and [recovery](../log/2026-12-19-recovery.md). The rankings below reflect expected benefit and effort.

## 1. Hear the musician accurately

Timing Trainer, Polyrhythm Trainer, Rhythm Reading and Trade Fours use the same microphone attack detector. A missed clap can turn a correct answer into a wrong one. Start in the shared detector, then check how each exercise treats a speaker click.

1. Reproduce the [tap bench](../features/listening-bench.md#tap) on main. Count matched hits, extra detections and the 95th percentile absolute error separately. On 19 December it found 71.8% of 2,160 hits over a click, with 230 extras and 23.81 ms error. In quiet it found all 3,024 with 639 extras and 18.79 ms error.
2. Test a quiet hit close to a louder click, the two bursts of a single clap, ringing percussion and genuinely fast repeated notes. Preserve the input clock and the worklet's processing budget. Avoid muting the beat where a player should land.
3. Run the same signals before and after. Increase recall over a click, cut double counts, and check timing against the [5 ms target](professional-tool.md#scoreboard). Guard against false alarms in noise and regressions on clean attacks. Include a click-only control because the bench can match a detected attack to the backing click.
4. Check the browser microphone path with simulated input. Keep real speaker bleed, distance and phone microphones in the existing [device checks](mobile-offline.md#physical-device-checks). Label simulated results separately.

## Remaining priorities

| Rank | Improvement | First useful change and how to check it |
| --- | --- | --- |
| 2 | [Adaptive practice](score-player.md#phase-5-practising-against-it) | In Play It as Written, offer to loop the weakest bars at a slower speed after a scored attempt. Raise tempo after clean repeats and return to the whole piece. Test a scripted sequence of misses, clean passes and a retry. Extend to Score Player and Tab Riff Trainer after that. |
| 3 | [Named setups](professional-tool.md) | Save two named settings and state snapshots of one tool, reopen either from the Library and verify independent edits. Start private. Keep media local and check what a share link would disclose before adding sharing. |
| 4 | [Recovery and data safety](professionalization-pass-3.md#data-that-can-be-lost) | Protect existing tools on import, block settings overwrites after failed reads and restore interrupted drills. Exercise refresh, quota errors, account switches, export round trips and late AI edits. |
| 5 | [Faster startup](performance-next.md) | Remeasure cold and repeat opens, remove unnecessary imports and defer nonessential samples. Compare home bytes against 300 KiB and daily tools against 2.5 seconds on the slowed profile. Preserve first-press sound and existing tool APIs. |
| 6 | [AI tool quality](build-reliability.md) | Expand the eight dry cases toward 25–40, including musical timing, safe edits and phone layouts. Require known broken fixtures to fail for the right reason. Keep paid runs behind A32. |
| 7 | [Personal practice dashboard](professionalization-pass-3.md#what-would-make-it-special) | Prototype weekly minutes, best clean tempos and a suggested exercise from existing records. Check duplicate sessions, midnight and empty histories. Leave public rollout and streaks for the existing decisions. |
| 8 | [Music-stand display](professional-tool.md) | Show large tempo, beat, chord or note and accessible transport controls in portrait and landscape. Check both themes and use at a distance. |
| 9 | [Lessons and routines](routine-editor-and-lesson-context.md) | Show the teacher's goal beside each drill and open its score. Check two drills that use the same tool, missing lessons and private material on shared copies. |
| 10 | [Tuner](../features/listening-bench.md#tuner-after-the-fixes-11-december-2026) | Reduce low-note octave slips with a click. Rerun the full instrument set against 99% correct, under 0.5% octave slips and median error within two cents. |

## Follow-on ideas

- Let a musician turn a selected passage or mistake into an exercise, compare two takes, track personal records and build a warmup from recent misses.
- Remember tuning, transposition and input preferences per instrument. Offer diagnostics for microphone permissions, routing and latency.
- Carry a progression into the band, a passage into the looper or a melody into a reading exercise. Test that each handoff keeps tempo, key and range.
- Turn stable measurements of pitch, rhythm, playback and scoring into regression checks that run before release.
