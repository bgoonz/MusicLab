# Small follow-ups from finished work

**In progress: a menu, not a queue.** Each item was left over when its plan finished and is too small for a plan of
its own. Take one when you're in its area, then delete its line here. Collected on 29 December 2026; check an item
against the code before building it.

## Practice tools

From [template quality](../archive/plans/tools-and-templates/template-quality.md) (which also has the
[rival comparison](../archive/plans/tools-and-templates/template-quality.md#rival-research-16-december-2026), tool by tool):

- **Looper:** 1 px too wide on a 320 px screen.
- **Rhythm Reading:** the millisecond figures under the dots are about 10 px.
- **Play It as Written:** My instrument reads, and the reason a note was missed, are in Tunes but not in Wait for me.
- **SDK:** `lab.tuning.transposition("Bb")` isn't exposed. The tempo slider is 36 px tall on phones. `lab.media` and
  `lab.video` setters don't wait and retry when the app turns a request away, as `lab.save` does.
- **SDK, the clock:** `lab.clock.pause()` within 0.05 s of `start()` doesn't pause: the beats go on while `running` says
  false (seen on the real Tone, 30 December). No built-in tool calls `pause()`, but a tool the AI builds can.
- **Tone 15.5, once it is stable** (15.1.22 is the latest stable, 30 December): it rewrites the stop and start code that
  `dropWaitingTicks` in `timing/clock.ts` works around. Run `clock-real-tone.test.ts` on it before upgrading.

From the [competitor research](../archive/plans/tools-and-templates/template-competitor-research.md):

- **Tuner and Drone:** a sampled cello drone (it needs a long sustained sample).
- **Standard Metronome:** the tempo changing by itself over time.
- **Groove Pads:** fills, humanize, and a 12-step grid for shuffle and 12/8.
- **Fretboard Shapes:** a heatmap by fret; accuracy is kept by string only.

From [latency and accuracy](../archive/plans/tools-and-templates/latency-and-accuracy.md):

- How strict Play It as Written's Wait for me is, as a setting.
- Real devices on the accuracy page, once a few phones are measured.
- A latency measurement remembered in exported tools.

From the [iPhone review](../archive/plans/phone-apps/iphone-review.md):

- **Timing Trainer:** the tap pad is below the fold while playing on small phones (Full screen shows it).
- Pitch-trace labels are cut off at the edges.

## Search

From [AI search](../archive/plans/website/ai-search-discoverability.md), on our own pages:

- Show each tool's long description (`detail` in `search-details.ts`) on its practice page. It is only in the
  structured data today, and AI crawlers that skip scripts never see it.
- Open each practice page with one sentence of the form "X is a free online Y that…".
- One or two careful comparison guides, only where musicians really ask. Bryan's call.
- Date Home, About, Pricing, Community and Templates by their own files in the sitemap. Any commit under
  `apps/web/src` changes their `lastmod` today. Change `scripts/release/indexnow-changes.mjs` and the daily sitemap job with it.

## Sound

- Play within about 0.3 s of Stop lets the old take's dying notes through once the new take starts (piano at about half
  its level when Play follows at 20 ms, almost nothing at 300 ms), and a part with a long delay is still heard after
  1.5 s. Older than 30 December's Stop fix. A cure needs a bus of its own for each take.
- An effect amount changed in the last 30 ms before the sound ends can stay halfway in Chrome (`setGain` in
  `sound/sound.ts`) until it is changed again. `setTargetAtTime`, as the looper and live lessons use, doesn't have this.

## Speed

- Once Search Console or PageSpeed has enough visits, follow the mobile 75th percentile: LCP 2.5 s or less, INP
  200 ms or less, CLS 0.10 or less ([how to measure](../archive/plans/website/mobile-performance-follow-up.md#release-checks)).

## Parked until Bryan asks

- **Our own recorded bass and keyboard parts** ([band players](../archive/plans/tools-and-templates/band-players.md)): a page to capture
  MIDI phrases, then about an hour of someone playing 8 to 16 bars per style. No free, commercially usable set turned up.
