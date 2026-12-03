# Growth and search

Proposals for how musicians find Practice Lab. Shipped so far: pre-rendered practice pages with
descriptive URLs, share previews, related exercises, a sitemap, structured data, and pre-rendered
Guides. The site is indexed but ranks below other products named "Practice Lab".

Sources: [roadmap phase 22](../roadmap.md#phase-22--search-discoverability) (R22),
[platform ideas](../ideation/ideas.md) (P), [competition and monetization](../plans/competition-and-monetization.md) (M),
[session handoff](../session-handoff.md) (H). Status: **Planned, not started** (H, open task 7: the
person wants it later).

## Name and pages (R22)

- Use **Practice Lab Music** as the site name (home page title, `og:site_name`, structured data with
  "Practice Lab" and "practicelabmusic.com" as alternate names), and end each practice page title with
  "· Practice Lab Music".
- Pre-render `/templates` (it returns a 404 before the app loads; also in [UX](ux-and-accessibility.md)).
- Pre-render profile and post pages ([community](community-and-social.md)).

## Search Console and the `www` address (R22; the person)

- Resubmit the sitemap; request indexing for the home page and the most useful practice pages; fix what
  Page indexing reports.
- Add `www.practicelabmusic.com` in Firebase Hosting as a redirect, then the DNS record at the registrar.

## Content and links (R22, P)

- Link the site from the GitHub description and README and any social profiles.
- Share one useful tool at a time where musicians ask for it (instrument and theory communities,
  practice forums); consider a Product Hunt launch.
- Short pages for searches the tools answer well ("how to practise with a metronome that drops out"),
  built from the practice pages. The survey's "buildable today" list
  ([templates and tool ideas](templates-and-tool-ideas.md)) names searches rivals rank for: polyrhythm
  trainer, functional ear training, vocal range test, long tones, sight-reading test.
- Measure which queries and pages bring visitors in and how many start an exercise (P), to choose the
  next pages.

## Showing up in AI answers (R22 item 5; added 3 December)

A Google AI answer for "practice lab music" left the site out while the regular results showed it:
the name clash, few outside mentions and thin crawlable text count more there.

- Put the difference ("AI builds a practice tool from a sentence") in the home page title and meta
  description, next to "Practice Lab Music".
- `WebApplication` structured data with a `featureList` and accurate `offers`; `FAQPage` structured
  data (with the answers visible on the page) on About and Guides.
- Guides with question-style headings and the answer first.
- Keep AI crawlers allowed; add the site and sitemap to Bing Webmaster Tools (ChatGPT search and
  Copilot use Bing's index).
- Outside mentions: YouTube walkthroughs of single tools, music-education and AI-tool directories,
  community posts (above).
- Recheck AI answers (Google AI mode, ChatGPT, Perplexity) every few weeks.
