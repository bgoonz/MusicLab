> Archived 16 December 2026. The on-site part merged at `5a002475` (the iPhone app line in `f2c7c867`) and is live. What is still open is in [the plan](../../plans/ai-search-discoverability.md). This file is the finished part, not a task list.

# Being found and recommended by AI search

Bryan asked on 16 December: "make our website more discoverable and suggestible from an AI search.
Something like an LLMs.txt or any other industry secrets you research and verify how to do this."

The goal: when someone asks ChatGPT, Claude, Perplexity, Gemini, Google AI Overviews or Copilot for a
free online metronome, tuner, passage looper or practice app, Practice Lab Music is found, described
correctly and recommended.

**Status (16 December):** research done; the on-site part merged at `5a002475` and is live. The iPhone app line followed in `f2c7c867`. The decisions at the end were made the same day. What is still open is in [the plan](../../plans/ai-search-discoverability.md).

**The short answer.** There is no secret file. Every engine that documents how it picks sources says
the same thing: let its search crawler in, be in its search index (Google's or Bing's, or its own), and
have pages whose plain HTML says clearly what the thing is. Practice Lab already does most of this.
The levers left are content (a sentence that answers the question, comparison pages) and off-site
mentions, which are Bryan's.

"Verified" below means I read it on the company's own page on 16 December 2026, or checked it against
the live site. "Claimed" means it comes from SEO writers or press, not from the engine.

## What the live site looks like to AI crawlers (checked 16 December)

| Check                                                                                                                                    | Result                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `robots.txt`                                                                                                                             | `User-agent: *` / `Allow: /` / `Sitemap: https://practicelabmusic.com/sitemap.xml`. Every crawler is allowed, training ones included (Bryan's choice of 7 December). No Cloudflare-managed block in it.                                                                                |
| `curl -A` as OAI-SearchBot, GPTBot, ChatGPT-User, PerplexityBot, ClaudeBot, Claude-SearchBot and bingbot on `/practice/online-metronome` | All `200`, the same 18,900 bytes.                                                                                                                                                                                                                                                      |
| Who serves `practicelabmusic.com`                                                                                                        | Firebase Hosting directly (A record `199.36.158.100`, Fastly headers). The apex record is **DNS only** in Cloudflare, so Cloudflare's bot settings never see this traffic.                                                                                                             |
| `www.practicelabmusic.com`                                                                                                               | Proxied by Cloudflare (`server: cloudflare`), `301` to the apex for every agent I tried, robots.txt included.                                                                                                                                                                          |
| `/llms.txt`                                                                                                                              | `200`, `text/plain`, 12.7 KB, written by the pre-render since 7 December. `/llms-full.txt` was `404` (added on this branch).                                                                                                                                                           |
| Home page, no JavaScript                                                                                                                 | Title, description, `h1`, a visible "What is Practice Lab Music?" answer, six tool cards; JSON-LD `WebSite`, `Organization`, `WebPage`, `WebApplication` (free `Offer`). About 410 words.                                                                                              |
| `/practice/online-metronome`, no JavaScript                                                                                              | Title, description, `h1`, the one-line description ("A free online metronome with tap tempo … No account needed."), How to practice, What it trains, Try this, related tools; JSON-LD `WebPage`, `WebApplication` (price 0, `isAccessibleForFree`), `BreadcrumbList`. About 330 words. |
| `/templates`, no JavaScript                                                                                                              | Every tool with a short description; `CollectionPage` JSON-LD. About 1,170 words.                                                                                                                                                                                                      |
| `sitemap.xml`                                                                                                                            | 55 URLs, image entries, `lastmod` as a date.                                                                                                                                                                                                                                           |

A spoofed user agent from my Mac can't show what Cloudflare would do to the real bots (Cloudflare
identifies them by IP), but the apex isn't proxied, so it can't block them there.

## Research: what each engine says

### The crawlers: search versus training (all verified)

| Company    | Search or answers (allow these)                                                                                                                                                                                                                                                                                                    | Fetch for a user's question                                                                          | Training only (Bryan's call)                                                                                                                                                                                                                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenAI     | `OAI-SearchBot`: "for search". Sites that block it "won't appear in ChatGPT search answers". Allow it in robots.txt and allow OpenAI's published IP ranges; changes take about 24 hours. [OpenAI bots](https://developers.openai.com/api/docs/bots)                                                                                | `ChatGPT-User`: robots.txt "may not apply"; not used for search eligibility.                         | `GPTBot`: blocking it means "a site's content should not be used in training".                                                                                                                                                                                                                                  |
| Anthropic  | `Claude-SearchBot`: indexes for search; blocking it may reduce visibility in Claude's answers. [Anthropic crawler article](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)                                                                        | `Claude-User`: fetches a page when a user asks; blocking it stops that. All three honour robots.txt. | `ClaudeBot`: blocking it excludes future pages from training.                                                                                                                                                                                                                                                   |
| Perplexity | `PerplexityBot`: surfaces and links sites in Perplexity's results; "not used to crawl content for AI foundation models". [Perplexity bots](https://docs.perplexity.ai/guides/bots)                                                                                                                                                 | `Perplexity-User`: "generally ignores robots.txt rules".                                             | none                                                                                                                                                                                                                                                                                                            |
| Google     | `Googlebot`. AI Overviews and AI Mode use the ordinary Search index: a page "must be indexed and eligible to be shown in Google Search with a snippet", and the site must be included in "Search generative AI features in Search Console". [Google AI features](https://developers.google.com/search/docs/appearance/ai-features) | none separate                                                                                        | `Google-Extended` is a robots.txt token, not a crawler. It "doesn't impact a site's inclusion in Google Search nor is it used as a ranking signal". It covers training and grounding in Gemini outside Search, not AI Overviews. [Google-Extended](https://developers.google.com/crawling/docs/google-extended) |
| Apple      | `Applebot` powers Siri, Spotlight and Safari search. [Applebot](https://support.apple.com/en-us/119829)                                                                                                                                                                                                                            | none                                                                                                 | `Applebot-Extended` "does not crawl webpages"; sites that disallow it "can still be included in search results".                                                                                                                                                                                                |
| Microsoft  | `bingbot`. Copilot answers and citations come from the Bing index; Bing Webmaster Tools' AI Performance report shows Copilot citations. [Bing AI Performance](https://blogs.bing.com/webmaster/February-2026/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview)                                                    |                                                                                                      |                                                                                                                                                                                                                                                                                                                 |

So: allowing everything (today's robots.txt) already lets every search and answer crawler in.
Blocking the training-only names would not remove Practice Lab from any of these engines' answers.

**Claimed, not verified:** that ChatGPT search leans on Bing's index. OpenAI's pages describe only its
own crawler; the Bing link is widely reported but not confirmed by OpenAI. Being in Bing is worth it
anyway for Copilot, DuckDuckGo and others.

### llms.txt (verified)

- The spec ([llmstxt.org](https://llmstxt.org/)), proposed by Jeremy Howard on 3 September 2024: a
  markdown file at `/llms.txt` with an H1, an optional `>` summary, optional detail paragraphs or lists,
  then H2 sections of `[name](url): notes` links. `llms-full.txt` is a common companion (every page's
  text in one file) but isn't in the spec.
- **Who reads it:** no major search or answer engine says it uses llms.txt for ranking or citations.
  Google says plainly that you "don't need to create new machine readable files, AI text files, markup,
  or Markdown" and that Search doesn't use LLMS.txt, while "it's completely fine" to keep one
  ([AI features](https://developers.google.com/search/docs/appearance/ai-features),
  [AI optimization guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)).
  OpenAI, Anthropic, Perplexity and Microsoft don't mention it. Coding agents and assistants that are
  pointed at a site do read it, and Chrome's Lighthouse checks for one (per llmstxt.org).
- **Verdict:** cheap and harmless, so kept and improved. Don't expect it to move rankings.

### Structured data (verified)

- Google: structured data "isn't required for generative AI search"; it still matters for rich results.
- `SoftwareApplication` / `WebApplication` rich results need `name`, `offers.price` (0 for free) **and**
  `aggregateRating` or `review`
  ([software app](https://developers.google.com/search/docs/appearance/structured-data/software-app)).
  Built-in tools have no ratings in their data, so no star rich result for them; the data still states
  plainly that each tool is a free web app.
- `FAQPage`: Google stopped showing FAQ rich results ("no longer shown in Google Search results",
  notice of 15 June 2026, [FAQPage docs](https://developers.google.com/search/docs/appearance/structured-data/faqpage)).
  `HowTo` rich results ended in September 2023
  ([Search Central blog](https://developers.google.com/search/blog/2023/08/howto-faq-changes)).
  About and Guides keep their FAQPage data: harmless, and the visible questions are what assistants read.
- Microsoft's guide suggests JSON-LD for "product, review, FAQ, or event" content
  ([Microsoft Advertising, October 2025](https://about.ads.microsoft.com/en/blog/post/october-2025/optimizing-your-content-for-inclusion-in-ai-search-answers)).

### Content that gets cited (verified, from Google and Microsoft)

- Google: original, accurate, well-structured pages; keep facts current; no special "writing for AI";
  creating many pages "to manipulate rankings or AI responses" breaks the scaled-content spam policy;
  seeking artificial mentions doesn't help.
- Microsoft: an H1 that matches the title; one- or two-sentence answers to direct questions;
  self-contained sentences that still make sense when lifted; Q&A, lists and tables; facts, not "next-gen";
  don't hide key answers in tabs or expandable menus, images or PDFs.
- Bing on freshness ([sitemaps in AI search, July 2025](https://blogs.bing.com/webmaster/July-2025/Keeping-Content-Discoverable-with-Sitemaps-in-AI-Powered-Search)):
  `lastmod` should be "the true last modification time of the page content", ideally with a time;
  IndexNow for changed URLs; sitemap in robots.txt. Practice Lab already pings IndexNow on each deploy.
- **Claimed only:** that AI engines favour "listicles", Reddit threads and "best of" articles. That's
  observed by SEO firms, not stated by the engines; it's plausible because answers cite pages that
  rank for the question.

### Cloudflare (verified, with one gap)

- July 2025: Cloudflare began asking each new domain whether to allow AI crawlers, with one-click
  blocking ([press release](https://www.cloudflare.com/press-releases/2025/cloudflare-just-changed-how-ai-crawlers-scrape-the-internet-at-large)).
  Today's docs group AI traffic as **Search**, **Agent** and **Training**, each Allow / Block / Block on
  pages with ads / (Training) Disallow ([AI bot policies](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/)).
  Press coverage (claimed) says new domains from 15 September 2026 block Training and Agent on pages
  with ads, Search allowed; Practice Lab has no ads.
- Managed robots.txt, when on, adds `Disallow` lines for GPTBot, ClaudeBot, Google-Extended,
  Applebot-Extended and others ([managed robots.txt](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/)).
- DNS-only records get none of Cloudflare's protection ([proxy status](https://developers.cloudflare.com/dns/proxy-status/)).
  The live robots.txt has no managed lines, which fits: the apex is DNS only.
- **Gap:** I can't see the dashboard, so the zone's settings are unknown. They matter only if the apex
  is ever proxied (the 7 December "server rendering" note considered it) or for `www`, which only
  redirects.

## What this branch builds

All in the pre-render; no change to `firebase.json`, robots.txt or the sitemap.

1. **`/llms.txt`** (`llmsTxt` in `apps/web/prerender.ts`) now has, before its sections:
   - **Key facts**: quotable sentences, each true of the live site: free, no account and no sign-up,
     runs in the browser, the tool count, microphone audio stays on the device, what an account and
     credits add, lessons and routines, the Community. From `keyFacts` in `apps/web/llms.ts`.
   - **Looking for…**: twelve plain questions ("A free online metronome (any time signature, tap
     tempo, no sign-up)") each linked to the page that answers it (`COMMON_QUESTIONS` in `llms.ts`). A
     hidden tool drops out.
   - A description for Pricing, and a link to `llms-full.txt`.
2. **`/llms-full.txt`** (new, `llmsFullTxt` in `apps/web/llms.ts`, written by `prerender-snapshots.ts`):
   the site summary, key facts, then each built-in tool's full description (the text that today
   reaches only its JSON-LD), what it trains and a sample session, the public FAQ and the guides. About
   36 KB.
3. **Practice pages' structured data** (`practiceJsonLd`): the `WebPage` is `isPartOf` the site and
   the `WebApplication` names its `publisher` (Practice Lab Music, `#organization`), so a tool page
   alone says whose tool it is.
4. **The iPhone app**: `appStoreUrl()` reads `ios.url` from `apps/web/public/app-versions.json` (the
   phone apps' version check already uses that field for the store listing). When it's set, the
   home page's `Organization` gets `sameAs: [listing]` and llms.txt gets one more fact naming the iPhone
   app. Today it's unset, and Apple's lookup finds no live listing for `com.practicelabmusic.app`, so
   nothing changes until then.
5. Tests: `apps/web/llms.test.ts`.

Not changed, on purpose: robots.txt (already allows all; adding named groups would only add ways to get
it wrong), `firebase.json`, the template files, and `seo.ts` / `PracticePage.tsx` (another session's).

## Recommended next, on the site (for a later session)

1. **Show each tool's long description on its practice page.** `detail` in `search-details.ts` (550 to
   1,200 characters) reaches only JSON-LD today. AI crawlers that drop scripts see the short line and
   the How to practice block. A visible "About this tool" paragraph would put the best answer in plain
   HTML. Template first use has since shipped, so this no longer has to wait for that session.
2. **A one-sentence answer at the top of each practice page** in the form "X is a free online Y that…".
   Most descriptions already read this way.
3. **Comparison pages**, only where there is a genuine musician question, such as "free metronome apps
   compared" or "Loop a Passage versus slowing down YouTube in the player". Google warns against pages
   made at scale for AI; one or two careful guides are fine. Content and tone are Bryan's call.
4. **Truer `lastmod`.** Home, About, Pricing, Community and Templates are dated by the last commit to
   anything in `apps/web/src`, so they change almost daily. Bing and Google use `lastmod` only when it
   is accurate. Dating them by their own files would be truer; `scripts/indexnow-changes.mjs` and the
   daily sitemap job compare these dates, so change them together.
5. **When the App Store listing is live:** set `ios.url` in `public/app-versions.json` (a Hosting
   deploy with a rollback row, per that file's comment). The App Store link and the llms.txt line
   follow at the next deploy.

## Decisions for Bryan

**Decided 16 December** (Bryan: "make your own common sense decisions"; the orchestrator):

1. **Training crawlers stay allowed.** A free tool that wants to be known gains from models knowing it; nothing in robots.txt changes.
2. **Cloudflare: no change now.** The apex is DNS-only to Firebase, and `www` only 301-redirects to it (checked 16 December), so Cloudflare's AI bot settings can't block a crawler from any page. Worth a glance only if the apex is ever proxied; the paths below stay for that day.
3. **Search Console's generative AI setting: Bryan, next time he is signed in** (the setting needs his account). Low effort, one switch. Added to the [health check](../../features/health-check.md) round when that runs.
4. **Bing and IndexNow: the deploy's automatic ping is enough**; the manual button (C5) stays optional.
5. **Off-site mentions wait for the adoption pause** (ads and outreach wait "a few weeks after the app is greatly improved", 11 December). Nothing is posted by a session, ever.

Also done: the App Store listing is live (1.0, 16 December), so `ios.url` in `apps/web/public/app-versions.json` is set; llms.txt's key facts and the Organization `sameAs` now name the iPhone app.

The original questions, for reference:

1. **Training crawlers** (`GPTBot`, `ClaudeBot`, `Google-Extended`, `Applebot-Extended`, also
   `CCBot`, `Bytespider`, `meta-externalagent`). Today all are allowed (your choice, 7 December).
   Blocking them doesn't remove Practice Lab from ChatGPT search, Claude, Gemini-in-Search, AI
   Overviews or Siri; it only keeps pages out of future model training. Allowing them may help models
   "know" Practice Lab without searching. My suggestion: keep allowing (it's a free tool that wants to
   be known). Search crawlers (`OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Googlebot`,
   `bingbot`, `Applebot`) are allowed and should stay so.
2. **Cloudflare dashboard** (only matters for `www` today, and for the apex if it's ever proxied).
   Log in → select `practicelabmusic.com` →
   - **AI Crawl Control** → **Crawlers** tab: check no search crawler (OAI-SearchBot, Claude-SearchBot,
     PerplexityBot, bingbot, Googlebot, Applebot) shows **Block** in the Actions column.
   - **Security** → **Settings** → filter **Bot traffic** → **AI Crawler and Agent access policies**:
     Search = _Allow (do not block)_, Agent = _Allow_, Training = your choice from decision 1. Leave
     **Enable Bot Preference Sync** off unless you want Cloudflare to edit robots.txt (it would add
     `Disallow` lines for training crawlers on proxied hosts).
   - **Security** → **Settings** → **Bot traffic**: if an older **Block AI bots** switch appears and is
     on, turn it off for the same reason.
     Labels move in Cloudflare's dashboard; the docs linked above have the current paths.
3. **Google Search Console**: make sure the property is **included** in "Search generative AI
   features" (Google's stated requirement for AI Overviews and AI Mode; Google's page names the
   control but I couldn't see where it sits in the menu, so look under **Settings** first). Then watch
   the Generative AI performance report.
4. **Bing Webmaster Tools** (https://www.bing.com/webmasters → practicelabmusic.com):
   **AI Performance** weekly for Copilot citations; **URL Inspection** → Live URL on `/`,
   `/practice/online-metronome`, `/llms.txt`; after this deploy, **Admin → Growth → Search engines →
   Tell search engines** (the IndexNow button, still never pressed: human task C5) or let the deploy's
   automatic ping send the changed pages. No keys or secrets go in the repo.
5. **Off-site** (only you, and nothing is posted by a session):
   - Answer real Reddit questions (r/musictheory, r/guitar, r/WeAreTheMusicMakers, r/piano) where a
     free tool genuinely fits, as yourself, saying you made it. Assistants cite Reddit often (claimed).
   - Ask to be added to "best free metronome / tuner / practice app" round-ups and teacher resource
     lists; send a short note with what's free and the link.
   - Product directories that assistants read (Product Hunt, AlternativeTo as an alternative to
     Soundbrenner, Anytune, Tonic): a listing each.
   - A Wikipedia article only if independent sources write about Practice Lab first; don't write one
     yourself.
   - Google warns that manufactured mentions don't help; real ones from musicians and teachers do.
   - [Exposure plan](../../plans/exposure-plan.md) and the paused ads budget still decide spending and timing.

## How to check after the deploy

```bash
curl -s https://practicelabmusic.com/llms.txt | head -30
curl -sI https://practicelabmusic.com/llms-full.txt   # 200, text/plain
curl -s https://practicelabmusic.com/practice/online-metronome | grep -o '"publisher":{[^}]*}'
```

Then ask ChatGPT (search on), Claude (web search on), Perplexity and Copilot "free online metronome
with silent bars" and "free tool to loop a passage of a YouTube video", and note whether Practice Lab
is cited. Repeat monthly; it takes weeks for indexes to catch up.
