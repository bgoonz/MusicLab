# Growth and search

Practice Lab Music has pre-rendered practice pages and Guides, descriptive URLs, share previews, related exercises, a sitemap and structured data. The site has appeared in Google results. The 2–3 December handoff documents a brand-name collision with other tools and pending Search Console, Bing and outside-link work. Live checks on 3 December found 50 entries in the sitemap. [Roadmap phase 22](../history/roadmap.md#phase-22--search-discoverability) · [Search runbook](../features/search-and-indexing.md)

The [exposure plan](../plans/exposure-plan.md) covers the next 90 days of distribution. Start with the **Metronome with Silent Bars** and an exercise-level funnel. Once real-device playback and attribution pass, the proposed first paid test is a 14-day Google Search campaign with a $150 media budget. The plan includes settings, keywords, ad copy, pause and review rules, creator demonstrations, teacher pilots and follow-up channels. [Research and 78 annotated sources](../plans/exposure-research.md)

## Name, pages and submissions

- Keep **Practice Lab Music** consistent in public titles, share data, structured data and profiles. The homepage already uses that name, and individual practice pages carry the brand in the title. The pre-rendered Templates page is in the sitemap. [Google Search Central — Site names](https://developers.google.com/search/docs/appearance/site-names)
- Both consoles have accepted the sitemap. The [Bing runbook](../features/search-and-indexing.md#bing-webmaster-tools) records the 5 December report and steps for checking pages and IndexNow. Inspect the homepage, silent-bar metronome, gap-click guide and next campaign page. Review impressions, clicks and queries by page every week while the baseline develops. Compare branded and non-branded traffic. [Search Console — URL Inspection](https://support.google.com/webmasters/answer/9012289) · [Search Console — Performance report](https://support.google.com/webmasters/answer/7576553)
- **Done 3 December:** `www.practicelabmusic.com` redirects to the canonical host through its own small Cloudflare Worker ([details](../../infra/www-redirect/README.md)); checked again on 4 December. Pre-render profile and post pages when those public community routes are ready. [Community proposal](community-and-social.md)

## Content and links

- Add the canonical site to official social profiles and the GitHub repository description. Keep the repository README's working link.
- Use the existing gap-click guide and activity as a pair. Show one drill on a phone-sized screen, then send viewers to the exact tool. Give teachers the exercise and a two-minute lesson script. Ask for repeat assignments and direct feedback before buying a teacher placement. [Creator and teacher research](../plans/exposure-research.md#creators-communities-and-teacher-outlets)
- Use Search Console, paid-query data, and teacher and creator feedback to choose the next exercise guide. Current candidates include video passage practice, rhythm reading, ear training and long-tone intonation. The product backlog also lists possible future tools. [Template ideas](templates-and-tool-ideas.md)

## Showing up in AI answers

A spot check on 2 December found the site in regular search and other products in an answer for the brand-name query. Keep a small dated log of brand and feature-query spot checks, along with whether the answer cites a relevant practice URL. Use it alongside ordinary search metrics and Bing AI Performance where available. [Bing Webmaster Blog — AI Performance](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/)

Keep the home description, visible guide answers and structured data accurate. Google retired FAQ rich results in 2026 and recommends ordinary search fundamentals for generative search. The site's current robots.txt allows crawling. If hosting rules change, check access for the desired search crawlers, including OpenAI's separate search crawler. [Google Search documentation updates](https://developers.google.com/search/updates) · [Google's generative search guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots)
