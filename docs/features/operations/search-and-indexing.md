# Search and indexing

How Practice Lab Music is set up for search. See [phase 22 of the roadmap](../../archive/records/roadmap.md#phase-22--search-discoverability).

## Live addresses

| What | Address |
|---|---|
| Canonical site | https://practicelabmusic.com |
| Sitemap | https://practicelabmusic.com/sitemap.xml |
| robots.txt | https://practicelabmusic.com/robots.txt |
| Google Search Console verification file | https://practice-lab-dev-9d0aa3.web.app/googled2b1865dedd985a4.html |
| Google Search Console | https://search.google.com/search-console |
| Bing Webmaster Tools verification file | https://practicelabmusic.com/BingSiteAuth.xml |
| Bing Webmaster Tools | https://www.bing.com/webmasters |

## Google Search Console

The site is verified in Google Search Console with the HTML-file method (verified 2026-11-30).

- The file is `apps/web/public/googled2b1865dedd985a4.html`; Vite copies it to the root of the
  built site. **Keep it**: Google re-checks it, and removing it un-verifies the site.
- It must be served exactly at its address, without a redirect. That is why `firebase.json` doesn't
  use `cleanUrls` (which redirects every `.html` address); the pre-rendered practice pages are built
  as `practice/{slug}/index.html` so they keep their addresses without it.
- Submit `sitemap.xml` under **Sitemaps** in Search Console. It lists the home page and every
  public practice page.

## Bing Webmaster Tools

**Checked 5 December 2026.** The `https://practicelabmusic.com` property opens in Bing Webmaster
Tools. The [Sitemaps report](https://www.bing.com/webmasters/sitemaps?siteUrl=https%3A%2F%2Fpracticelabmusic.com)
shows the canonical sitemap as **Imported**, **Success**, with **70 URLs discovered** and zero errors or
warnings. The current public sitemap serves 72 unique URLs. Discovery is the count Bing reported at
its last read. Use URL Inspection to check the index status of a specific page.

Open **Admin → Services and tools → Analytics and search → Bing Webmaster Tools** for shortcuts, or
open [Bing Webmaster Tools](https://www.bing.com/webmasters) and select `practicelabmusic.com`.
Sign in with the account that has access to the property. If the property is missing for a new
maintainer, ask the existing owner to add that account through Bing's User management. For manual
verification, use Bing's XML file method with the file supplied for that property. The existing
`apps/web/public/BingSiteAuth.xml` is served from the exact root URL with HTTP 200 and an XML content
type. Keep it in the Hosting build. When a property has no sitemap listed, submit the full canonical
sitemap URL under **Sitemaps**. [Add and verify a site](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) ·
[Sitemap help](https://www.bing.com/webmasters/help/sitemaps-3b5cf6ed)

### What to review in Bing

| Report | What to check |
|---|---|
| [Sitemaps](https://www.bing.com/webmasters/sitemaps?siteUrl=https%3A%2F%2Fpracticelabmusic.com) | Last read, processing status, discovered URLs and errors. Check for a newer read after a release that adds or removes pages. |
| [URL Inspection](https://www.bing.com/webmasters/urlinspection?siteUrl=https%3A%2F%2Fpracticelabmusic.com) | Start with `/`, `/templates` and `/practice/metronome-with-silent-bars`. Use **Live URL** for the current Bingbot fetch and **Bing Index** for what Bing has indexed. On 5 December, `/community` showed **Discovered but not crawled**. Recheck that URL after Bing has had time to crawl it. |
| [Search Performance](https://www.bing.com/webmasters/searchperf?siteUrl=https%3A%2F%2Fpracticelabmusic.com) | Review impressions and clicks by page and query once a week. Track the date range and the pages receiving impressions. |
| [AI Performance](https://www.bing.com/webmasters/aiperformance?siteUrl=https%3A%2F%2Fpracticelabmusic.com) | Review cited pages, citation trends and sampled grounding queries from Copilot and supported partners. The checked date range showed zero citations through 3 December. |
| [Recommendations](https://www.bing.com/webmasters/seoreports?siteUrl=https%3A%2F%2Fpracticelabmusic.com) | Review reported issues and confirm each against the live canonical page. The report showed no data on 5 December. |

See [URL Inspection help](https://www.bing.com/webmasters/help/url-inspection-55a30305) and
[AI Performance metrics](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/).

### Bing guideline checks

The 5 December audit of live build `43f3521` fetched all 72 sitemap URLs. Each returned HTTP 200
with its own canonical URL, a title, description and H1 in the initial HTML, and an ETag. Each URL
was linked from a page in the audited set. The sitemap had 53 `lastmod` dates. Individual community
tool entries omit `lastmod` until the build can use a reliable publication or update date.

- The sitemap lists canonical URLs on `practicelabmusic.com`. `robots.txt` points to it and permits
  Bingbot. The Firebase alias points to the canonical host. The `www` redirect preserves the path
  and query, and `/start` redirects to `/guides` with HTTP 301. An unknown route returned HTTP 404.
- `/admin`, `/calendar`, `/settings` and `/lessons/new` serve `noindex`. Keep private and app-only
  routes out of the sitemap and preserve the `noindex` directive in their initial response so Bing
  can see it. Use Bing's removal tool only when an outdated result needs attention after a change.
- Three public community entries named **Fretboard Intervals** share the same title and description.
  Review the exercises and ask the publishers to distinguish variants or consolidate genuine
  duplicates before changing URLs. Keep titles, descriptions, headings and structured data aligned
  with what users can see. Keep important instructions in HTML and give informative images meaningful
  alt text. Use `lastmod` for material content changes.
- **IndexNow.** The key file is `apps/web/public/<key>.txt` (the key is public by design; it is
  `INDEXNOW_KEY` in `apps/worker/src/settings.ts`). Admin › Growth › Search engines › **Tell search engines**
  has the Worker (`POST /free/admin/indexnow`) read the live sitemap and send its same-site URLs to
  `api.indexnow.org` (200 or 202 is accepted). Deploy the app (so the key file is served) before the Worker,
  then press it after releases that add or change public pages. Check the
  [IndexNow report](https://www.bing.com/webmasters/indexnow?siteUrl=https%3A%2F%2Fpracticelabmusic.com)
  after a submission: accepted means the URL was received; use URL Inspection for indexing status. The
  first press is still to do ([human tasks, C5](../../human-tasks.md#c-test-sittings-batch-these-real-phones-two-devices-ears)).
  [IndexNow protocol](https://www.indexnow.org/documentation)

[Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a)

## What gets indexed

Every public page is pre-rendered at build time, so search engines and link previews get its title,
description, canonical link, share image, structured data and text before any JavaScript runs:

- `/`, `/about`, `/accuracy`, `/guides` and its articles, `/templates`, `/terms`, `/privacy`, `/community`, one `/practice/{slug}` page per built-in tool
  (short snippets in `apps/web/src/library/practice-pages/seo.ts`; longer structured-data descriptions in `apps/web/src/library/practice-pages/search-details.ts`; WebApplication and BreadcrumbList structured data) and
  every published community tool (`/community/{id}`): rendered from the real app in headless Chromium
  by `apps/web/prerender-snapshots.ts`, which `scripts/build-prod.mjs` runs after the build, so the
  HTML always matches the app's scoped CSS-module class names. The community tools are read from
  Firestore at build time, so a deploy picks up newly published ones.
  Each listed tool also has a guide, `/guides/{practice slug}-guide` ([below](#a-tools-page-and-its-guide)).
- `sitemap.xml` lists all of these (thin community tools excepted), with each page's picture as an `<image:image>` entry; `robots.txt` points to it; `llms.txt` maps them for AI search.
- The home page describes Practice Lab Music in `WebSite`, `Organization` and `WebApplication` data.
  About and Guides use visible answers from a shared content source for their `FAQPage` data.

Everything else is kept out of results:

- Personal and app pages (`/new`, `/calendar`, `/routines/…`, `/lessons…`, `/t/…`, `/templates/{file}`,
  `/feedback`, `/settings`, `/admin`) are served from `app.html`, which says `noindex`, and the app
  sets `noindex` on them too (`usePageMeta(…, { index: false })` in `apps/web/src/app/page-meta.ts`).
- Any other address is served from `404.html` with a real 404 status (no catch-all rewrite in
  `firebase.json`). The app still starts there, so a route missing from `firebase.json` keeps working
  for people but returns 404 to search engines: add new public routes to the rewrites.
  Every guide is built as its own page, so `/guides/**` has no rewrite and a made-up guide is a real 404.
- Community tools published after the last deploy are served from `shell.html` (indexable); the app
  sets their title and canonical link.

### A tool's page and its guide

Bryan asked for a guide to every tool on 31 December, partly so that more searches find the site. Two pages about one tool could compete
for the same search, so they were settled like this:

| | Practice page, `/practice/{slug}` | Guide, `/guides/{slug}-guide` |
|---|---|---|
| Answers | "online metronome": I want the tool | "how to use a metronome", "what does this setting do", "how does it work" |
| Title | names the tool | starts with "How to" where it fits |
| Text | what it is for, short steps, short questions | every setting, two exercises, longer questions, the technology |
| Structured data | `WebApplication` | `TechArticle` whose `about` is the practice page's `#app`: an article about it, not a second app |

- **They link both ways**: a small link at the bottom of the practice page (and of `/templates/{file}`), and a link under the tool on the guide.
- **Neither repeats the other's text.** Put a new fact where its reader looks for it. Both have a canonical link to themselves: they are different pages, so neither points to the other.
- **A walkthrough guide** (`guides/messages.ts`: silent bars, three against two and so on) teaches one exercise. A tool's guide links to it instead of telling it again.
- **Unlisted tools have no guide** (`UNLISTED_TEMPLATES`): their pages are out of search too. A tool that an admin hides or deletes takes its guide out of the sitemap and `llms.txt` at the next deploy, and out of the Guides page at once.
- **Where things are:** titles, summaries and dates in `apps/web/src/guides/tools/tool-guides.ts`; the words in `words/{file}.ts`, which only the guide's own page loads; the page in `ToolGuidePage.tsx`.
- **Changed a tool's controls?** Change its guide in the same commit. `tool-guides.test.ts` fails for a listed tool with no guide, a setting nobody explains, and a name in **bold** that the tool no longer shows. It can't tell whether a sentence about a control is still true: read it.
- **English only so far.** In another language the page says so, and the text is marked `lang="en"`.

### Community tools in web and AI search (7 December)

- **Quality gate.** `searchIndexable` in `apps/web/src/services/community/community.ts`: a tool needs a description
  of at least 8 words and at least 30 words across title, description and practice instructions. A
  thinner tool stays public for people but its page says `noindex` (in the app and in the pre-render),
  and it is left out of the sitemap and `llms.txt`. On 7 December all 19 live tools passed.
- **Structured data.** `communityJsonLd` in `apps/web/prerender.ts`: `WebApplication` with category
  (`applicationSubCategory`), instrument and level (`audience`), version, published and updated dates,
  its picture, `isPartOf` the Community page, plus a `BreadcrumbList`. `aggregateRating` only with at
  least 3 real ratings out of 10 (publishers can't rate their own tools); Bryan confirmed 3 on 7 December.
  `author` is the publisher's name as the page shows it ("by …"), Bryan's OK on 7 December. Bryan also
  chose to keep allowing every crawler, AI ones included, in `robots.txt`. The pre-render reads these facts
  from the page's `data-*` attributes (`data-testid="community-entry"` in `CommunityToolPage.tsx`) and
  stops the build if they're missing, so the tools never silently drop out of search.
- **Page dates.** Every page's `<lastmod>`, and `dateModified` in its search data, is the day that page last changed
  (`pageChanged` in `apps/web/prerender.ts`): a guide's day in `guides/dates.ts`, a legal page's own date, the later of
  a tool's template and its own entry in `library/practice-pages/seo.ts`, otherwise the page's own files (`PAGE_SOURCES`). Shared code
  and styles don't count. A guide also shows its day and says it is by Practice Lab Music; `guide-dates.test.ts` asks for
  a new day when its words change. Community tools carry the day of their last update.
- **Pictures for Pricing and Accuracy** come from their own drawings: `npx tsx scripts/pictures/page-pictures.ts`, then
  `npm run card-thumbs`.
- **Links.** Each community tool page links up to three built-in practice pages for the same kind of
  practice ("Free tools for the same practice", `apps/web/src/library/practice-pages/RelatedPractice.tsx`), pre-rendered.
- **`/llms.txt`** ([llmstxt.org](https://llmstxt.org)): written by the pre-render. Site summary, every
  practice page and guide, and the indexable community tools, each with its description.
  Since 16 December it also has key facts and a question-to-page map, and `/llms-full.txt` carries every
  built-in tool's full description and the public FAQ (`apps/web/llms.ts`; research and what engines
  actually read: [AI search discoverability](../../archive/plans/website/ai-search-discoverability.md)).
- **IndexNow after each app deploy.** `scripts/deploy.mjs` reads the live sitemap before building and,
  after `firebase deploy`, sends only the pages that were added, removed or re-dated
  (`scripts/release/indexnow-changes.mjs`). It never fails a deploy; with an unreadable live sitemap it sends
  nothing. Not on publish: until the next deploy a new tool is served from `shell.html` with the
  home page's head, so pinging then would invite Bing to index the wrong title.
- **Reported tools leave search until reviewed** (Bryan, 7 December). The first report on a tool
  (from a person, or the automatic check when publishing) creates `underReview/{id}` in Firestore
  (public read; any signed-in, unbanned account can create it for a tool that exists; only admins
  delete it). While it exists the page says `noindex` and carries `data-under-review="true"` /
  `data-indexable="false"`, so the next build leaves the tool out of the sitemap and `llms.txt`; the tool
  stays public for people. Admin → Moderation clears it on Unpublish, and on Dismiss once no other
  report on the tool is open; the tool returns to the sitemap at the next deploy. Opening Moderation
  also marks tools whose reports predate the mark. The trade-off: any signed-in person can take a
  tool out of search by reporting it, until an admin looks.
- **No server rendering for now** (Bryan, 7 December: "Not now"). A tool published between deploys is
  served from `shell.html` with the home page's head until the next deploy, which pre-renders it;
  Google's rendering covers it sooner, Bing and AI crawlers mostly don't. Deploys happen several times
  a day, so the gap is hours. Rendering `/community/{id}` on request would need either Firebase's Blaze
  plan (a function behind a Hosting rewrite) or turning on Cloudflare's proxy for the domain (a DNS
  change that can upset Firebase's certificate renewal); neither is worth it at today's publishing
  volume. Revisit if tools are published faster than deploys pick them up.

### Thumbnails in search results (7 December)

Bryan asked for both on 7 December ("Yes, send it") so Google can show a page's picture beside its result.

- **`<meta name="robots" content="max-image-preview:large">` on every indexable page.** Without a robots
  rule Google may limit itself to small previews. `robotsContent(index)` in `apps/web/src/library/practice-pages/site-meta.ts`
  is the one source: `max-image-preview:large` when indexable, `noindex` otherwise. `headTags` in
  `apps/web/prerender.ts` always writes exactly one robots tag, so the app shell, `shell.html` and every
  pre-rendered page carry the large-preview rule, while `app.html`, `404.html`, thin community tools and
  tools under review (`underReview`) still say only `noindex`. In the app, `usePageMeta` sets the same
  value (it no longer removes the tag on public pages).
- **Image sitemap.** `sitemap.xml` declares `xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"`
  and each page with its own picture gets `<image:image><image:loc>…</image:loc></image:image>`: the
  page's og:image, from `pageImagePath` in `apps/web/prerender.ts` (home, About, Guides, Community and
  Templates art, each guide's and each built-in tool's `/social/*.jpg`). The pre-render takes og:image
  from the same function, so the two can't drift. Indexable community tools with a picture
  (`communityImageUrl`, the Worker's `/community-image/…`) list it too. Pricing, Terms and Privacy only
  borrow the site's fallback picture, so they have no image entry.
- **`primaryImageOfPage` in structured data (8 December).** Google picks a result's thumbnail mostly from
  large images in the page body, and also reads og:image and the schema.org preferred image. The live check on
  8 December found the home page, About, practice pages and community tool pages have **no `<img>` in the
  first HTML**. Bryan removed those page pictures on purpose (practice pages 4 Dec, Community intro and About
  6 Dec, Guides header 7 Dec), so they were not put back. Instead `primaryImage()` in `apps/web/prerender.ts`
  adds an ImageObject as `primaryImageOfPage`: on a `WebPage` node for the home page, each practice page and
  each community tool with a picture (with `mainEntity` pointing at the WebApplication), and on the About,
  Guides, Community and Templates page types. Guide articles already have a visible picture and a TechArticle `image`.
  If thumbnails still don't appear a few weeks after Google recrawls, a visible picture near the top of
  the home page and About is the next lever, and that is Bryan's design call.
- Google's favicon in results was checked live and is fine; the generic globe is Google's slow refresh
  after the 30 November domain move. Requesting re-indexing in Search Console is Bryan's job.

The Templates catalog and practice-page share previews use screenshots of the built-in tools. The
templates themselves appear on the practice pages alongside crawlable descriptions and instructions.
The home page, About, Guides and Community have their own share images. `npm run card-thumbs` updates
the screenshots, and `npm run social-images` draws the site icons and the fallback `social/home.png`.

### Reach monitoring and sitemap refresh

The daily sitemap automation is scheduled on Bryan's Mac for 10 a.m. Eastern. It is configured to compare eligible URL and `lastmod` mappings and deploy Hosting from the source revision already live when those change. It needs the Mac and Firebase login, and its first scheduled deploy is unverified. Standard app deploys still regenerate the sitemap and prerendered pages. Check the live version and URL set after the first scheduled change. Use Search Console weekly for page, query and device data, then GA4 for observed practice on those pages. Keep indexing, traffic, and actual practice as separate observations. [How to read the numbers](../../plans/reaching-musicians/adoption-plan.md#reading-the-numbers)

## Checking after a deploy

```bash
curl -sI https://practice-lab-dev-9d0aa3.web.app/googled2b1865dedd985a4.html
curl -sI https://practicelabmusic.com/BingSiteAuth.xml
curl -sI https://practicelabmusic.com/templates
curl -sI https://practicelabmusic.com/no-such-page
```

Expect `200` for both verification files and Templates, and `404` for the made-up page. The Bing
file's body is the XML Bing provided, served as XML. Inspect the
HTML source for the page's own title and canonical link on `practicelabmusic.com`. Check public
structured data with the [Schema.org validator](https://validator.schema.org/). Check that both search
consoles can read the sitemap. If either console lists a sitemap error, fix the deploy and resubmit
that sitemap when the owner approves.
