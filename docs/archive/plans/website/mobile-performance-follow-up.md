# Practice Lab mobile performance plan

> **Archived 29 December 2026.** Built and live. The next steps are in [faster loading](../../../plans/code/performance-next.md).

[Completed work](mobile-performance.md)

## Follow-up for the homepage and Firestore

The homepage description uses the system UI font so the pre-rendered and interactive text have the same
metrics. Firestore loads when a feature needs the database. Account startup waits for the signed-in
repositories, guest catalog and ratings requests load Firestore as needed, and the existing announcement,
feature flag and analytics work waits until the page is on screen. A normal idle visit can still download
the Firestore chunk after the first render.

| Local production build                      | Before follow-up | After follow-up |
| ------------------------------------------- | ---------------: | --------------: |
| Homepage entry JavaScript, Brotli           |        308.8 KiB |       174.8 KiB |
| Homepage LCP, one cold throttled comparison |           2.61 s |          0.52 s |

The comparison used a pre-rendered homepage on localhost, synthetic Firebase config, an emulated
Moto G4, 150 ms RTT, 1.6 Mbps down and 4× CPU throttling. The original run recorded a second, larger
paint of the hero description. The revised run recorded the description as LCP on the initial paint.
With web fonts delayed at 360, 390 and 430 px, the hero stayed visible and CLS was zero. With idle work
paused, the homepage made no Firestore SDK request and opening Community loaded it once. A returning
account fixture also loaded Firestore once and made requests under the account's own document path.

The separate Firestore SDK chunk is 142.5 KiB Brotli. The entry is below 300 KiB, and the sum of the
entry and the idle SDK download exceeds the original full first-visit budget. Confirm the live transfer
window, LCP and TBT after deployment, and finish real-device audio and sign-in checks.

## Release checks

1. Before editing, capture three cold Lighthouse runs and one browser trace with applied throttling on `/`, `/templates`, and the silent-bar metronome. Record the deployment SHA, medians, LCP candidate, long tasks, layout shifts, and requests before interaction. Reuse the same settings after each change and after deployment. Compare the repeat audit's bundle and TBT with the new build alongside the release targets.
2. On a production build, cover fresh guest, returning guest, and returning signed-in sessions. Run the relevant public, Library, template, mobile, sign-in, generation, and Settings checks. Verify the first practice and its attribution from a tagged link. Preserve the existing canonical URLs, page metadata, and public links.
3. Once Search Console or PageSpeed has sufficient field data, track mobile 75th-percentile LCP ≤2.5 s, INP ≤200 ms, and CLS ≤0.10. Use the trace and repeated lab measurements for release checks while field data accumulates. [PageSpeed field and lab data](https://developers.google.com/speed/docs/insights/v5/about) · [Core Web Vitals thresholds](https://web.dev/articles/vitals)
