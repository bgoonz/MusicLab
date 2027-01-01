# Microphone rhythm detection

19 December 2026. [Practice improvements](../../plans/product/practice-improvements.md) merged at `6fc1b69a`.
The first detector changes, tests and [full measurements](../../features/tools/listening-bench.md#tap-results-19-december-2026)
merged at `0c2a9b95`. The web app embeds the detector in the microphone worklet. No protocol, template,
database or permission change. Awaiting the orchestrator's combined release with named setups (rules before app).
The bundled iPhone app gets this on a later build.

- Over a running click, 71.8% → 86.1% of taps found and 230 → 19 extra attacks. In quiet, 639 → 4 extras.
  The 95th percentile timing error fell to 3.90 ms in quiet and 8.87 ms with the click.
- In noise, 500 → 35 extras with a recall tradeoff of 75.2% → 74.1%. Both louder levels still scored 100%.
  An independent replay with seeds 103, 157, 283, 487, 653 and 911 gave 74.2% → 87.6% recall over a click,
  and 492 → 32 extras in noise with recall 74.3% → 73.7%.
- `npm run listen:tap` passed. Standard checks passed in the worktree and again on merged main.
  `npm run e2e:changed` selected the full suite on the detector changes, 1,116 passed and eight skipped.
  Early focused runs had intermittent timeouts. All affected specs passed in the full run with normal settings.
  The later setups, recovery and adaptive practice merges need their own combined release checks.
- Remaining work includes the quiet attack of the recorded clap, speaker spill in the individual
  exercises and real microphone tests ([C1](../../human-tasks.md)). The detector still reports backing clicks.
