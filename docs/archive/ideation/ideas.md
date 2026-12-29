# Practice Lab platform ideas

> **Sorted by area (2 December 2026):** open items from this doc are in [proposals](../../proposals/README.md) (practice planning, growth and the other app areas), with current status. This doc is kept as written.

These features would work across built-in and custom tools.

## Priority: Help musicians find Practice Lab through search

Publish a public catalog with one indexable page per built-in tool. Start with pages that answer specific practice needs, such as “interval ear training,” “rhythm reading practice,” and “metronome with silent bars.” Each page should explain what the exercise trains, give a short example, and let visitors start practicing without an account.

- **Make pages easy to find and share.** Use descriptive URLs, unique page titles and summaries, share previews, and a sitemap. Link related exercises by skill so someone who finds Rhythm Reading can also discover the silent-bar metronome.
- **Start with a few pre-rendered pages.** Keep the practice runner and Workshop on Vite. Evaluate Next.js for the public catalog if published tools eventually need many pages that update as users publish or revise them.
- **Measure discovery and practice starts.** Track which queries and pages bring visitors in, then measure how often those visitors start an exercise. Use those results to decide which tool pages to add next.

## Practice planning and progress

1. **Today’s Practice.** Start a saved 10-minute routine with two minutes of intervals, three of rhythm, and five of chord changes. Each drill opens with its saved settings. A short recap records what you did and where to pick up next time.
2. **Review what you missed.** Bring back missed items later in a session and in future warm-ups. If ascending minor sixths keep tripping you up, try them from different starting notes and see whether your accuracy improves over time.
3. **Lesson notes → practice pack.** Paste “work on swung eighths, ii–V–I in F, and the bridge at 70 BPM.” Get an editable routine that opens the right tools with those settings. Use the Workshop to build a custom drill when the lesson calls for one.
4. **Teacher-to-student practice packs.** Share one link with drills, exact settings, and a goal for each. Let the student choose whether to send a recap before their next lesson. Existing tool export gives a starting point for a portable version.
5. **My Repertoire.** Keep a practice page for each piece with section names, target tempos, notes, and shortcuts into the relevant drills. Open a piece and jump straight to the bridge loop or the rhythm exercise you made for its ending.
6. **Personal benchmarks.** Repeat the same short assessment every few weeks and compare takes under the same conditions. Track timing spread at a fixed tempo or note-reading speed over a fixed range, so you can see whether the specific skill you worked on is improving.

**Suggested starting point.** Publish the first searchable tool pages, then build Today’s Practice to give returning musicians a routine. Connect lesson notes to saved routines through practice packs.

## User feedback

Add a clearly reachable feedback form using [Formspree](https://formspree.io/) that delivers
messages to Bryan's own email address. This shipped under [Settings and feedback](../records/roadmap.md#phase-10--settings-and-feedback).
Configure and verify the recipient in Formspree, include submission and error states, and collect only
the information needed to respond.

See [custom tool ideas](custom-tool-ideas.md) and [SDK expansion](sdk-expansion.md).
