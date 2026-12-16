# Being found and recommended by AI search

**Status, 16 December 2026:** the on-site part is live (merged `5a002475`; the iPhone app line in `f2c7c867`). The research, what shipped and the decisions are in [the archive](../archive/archive-ai-search-discoverability.md).

Training crawlers stay allowed. Cloudflare is unchanged. Search Console's generative AI switch is Bryan's, next time he is signed in. Off-site mentions wait for the adoption pause.

## Still open, on the site

1. **Show each tool's long description on its practice page.** `detail` in `search-details.ts` (550 to 1,200 characters) reaches only JSON-LD today. AI crawlers that drop scripts see the short line and the How to practice block. A visible "About this tool" paragraph would put the best answer in plain HTML. Template first use has shipped, so this no longer waits on that session.
2. **A one-sentence answer at the top of each practice page** in the form "X is a free online Y that…". Most descriptions already read this way.
3. **Comparison pages**, only where there is a genuine musician question, such as "free metronome apps compared" or "Loop a Passage versus slowing down YouTube in the player". Google warns against pages made at scale for AI; one or two careful guides are fine. Content and tone are Bryan's call.
4. **Truer `lastmod`.** Home, About, Pricing, Community and Templates are dated by the last commit to anything in `apps/web/src`, so they change almost daily. Bing and Google use `lastmod` only when it is accurate. Dating them by their own files would be truer; `scripts/indexnow-changes.mjs` and the daily sitemap job compare these dates, so change them together.
