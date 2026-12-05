# Search and indexing

How Practice Lab Music is set up for search. See [phase 22 of the roadmap](../roadmap.md#phase-22--search-discoverability).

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

Bing verifies the site with the XML-file method. The owner confirms the file in Bing Webmaster Tools once it is live.

- The file is `apps/web/public/BingSiteAuth.xml`; Vite copies it to the root of the built site.
  **Keep it**: Bing re-checks it, and removing it un-verifies the site.
- It must be served exactly at `https://practicelabmusic.com/BingSiteAuth.xml`, without a redirect.
- After the file is live, submit `https://practicelabmusic.com/sitemap.xml` under **Sitemaps** in
  Bing Webmaster Tools.

## What gets indexed

Every public page is pre-rendered at build time, so search engines and link previews get its title,
description, canonical link, share image, structured data and text before any JavaScript runs:

- `/`, `/about`, `/guides` and its articles, `/templates`, `/terms`, `/privacy`, `/community`, one `/practice/{slug}` page per built-in tool
  (copy in `apps/web/src/library/seo.ts`, WebApplication and BreadcrumbList structured data) and
  every published community tool (`/community/{id}`): rendered from the real app in headless Chromium
  by `apps/web/prerender-snapshots.ts`, which `scripts/build-prod.mjs` runs after the build, so the
  HTML always matches the app's scoped CSS-module class names. The community tools are read from
  Firestore at build time, so a deploy picks up newly published ones.
- `sitemap.xml` lists all of these; `robots.txt` points to it.
- The home page describes Practice Lab Music in `WebSite`, `Organization` and `WebApplication` data.
  About and Guides use visible answers from a shared content source for their `FAQPage` data.

Everything else is kept out of results:

- Personal and app pages (`/new`, `/calendar`, `/routines/…`, `/lessons…`, `/t/…`, `/templates/{file}`,
  `/feedback`, `/settings`, `/admin`) are served from `app.html`, which says `noindex`, and the app
  sets `noindex` on them too (`usePageMeta(…, { index: false })` in `apps/web/src/app/page-meta.ts`).
- Any other address is served from `404.html` with a real 404 status (no catch-all rewrite in
  `firebase.json`). The app still starts there, so a route missing from `firebase.json` keeps working
  for people but returns 404 to search engines: add new public routes to the rewrites.
- Community tools published after the last deploy are served from `shell.html` (indexable); the app
  sets their title and canonical link.

Practice pages use a painted illustration, `apps/web/public/social/{slug}.jpg` (1200×630). The same
file is shown on the templates page and on the practice page, and it is the `og:image` and structured-data
image for that page. The home page, About, Guides, the templates list and Community each have their own
picture in that folder too (`home.jpg`, `about.jpg`, `guides.jpg`, `guide-{slug}.jpg`, `templates.jpg`,
`community.jpg`), shown on the page and used as that page’s share image. Terms, privacy and the app
shell still use `social/home.png`. `npm run social-images` draws the site icons and `social/home.png`
only, and leaves the painted pictures in place.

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
structured data with the [Schema.org validator](https://validator.schema.org/). When the owner
approves search submissions, resubmit the sitemap in Search Console and Bing Webmaster Tools.
