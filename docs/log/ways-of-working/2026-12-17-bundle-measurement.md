# Bundle measurement (17 December)

Ran the homepage budget and the source-map breakdown the refactor plan calls C0. Nothing was deployed. Not committed.

**Homepage** (`node scripts/measure-home-js.mjs --report-only`, stand-in Firebase config, commit `936987e3`). **372.7 KiB** Brotli, **72.7 KiB** over the 300 KiB budget. On 11 December it was 358.5 KiB. The entry is 216.0 KiB Brotli (was 202.4). The idle Firestore chunk is 142.6 KiB (was about 142.4).

**Sandbox `run-*.js`.** 864.3 KiB raw, **226.5 KiB** Brotli (was 542.8 KiB raw and 136.5 KiB Brotli). Tone and the audio-context shim are about the same size. The SDK's own code in that file is 392 KiB raw, from 121 KiB. `abcjs` and OpenSheetMusicDisplay are still separate chunks and are not preloaded.

**Unchanged, raw.** Zod is 89.1 KiB of the homepage entry and 88.8 KiB of the preloaded `src-*.js`. `guide.ts` is 17.0 KiB of the entry and 13.9 KiB of that preload. The generator is 54.3 KiB raw of the entry.

The table is [Faster loading](../../archive/plans/website/performance-next.md#measurements-17-december-2026). The later commit `5857c8e6` only strips reward strings from the phone build, so it does not change these figures.
