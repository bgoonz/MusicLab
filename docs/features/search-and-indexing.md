# Search and indexing

How Practice Lab is set up to be found through Google search. See [phase 8 of the roadmap](../roadmap.md#phase-8--launch-search-and-lessons).

## Live addresses

| What | Address |
|---|---|
| Live site | https://practice-lab-dev-9d0aa3.web.app |
| Sitemap | https://practice-lab-dev-9d0aa3.web.app/sitemap.xml |
| robots.txt | https://practice-lab-dev-9d0aa3.web.app/robots.txt |
| Google Search Console verification file | https://practice-lab-dev-9d0aa3.web.app/googled2b1865dedd985a4.html |
| Google Search Console | https://search.google.com/search-console |

## Google Search Console

The site is verified in Google Search Console with the HTML-file method (verified 2026-11-30).

- The file is `apps/web/public/googled2b1865dedd985a4.html`; Vite copies it to the root of the
  built site. **Keep it**: Google re-checks it, and removing it un-verifies the site.
- It must be served exactly at its address, without a redirect. That is why `firebase.json` doesn't
  use `cleanUrls` (which redirects every `.html` address); the pre-rendered practice pages are built
  as `practice/{slug}/index.html` so they keep their addresses without it.
- Submit `sitemap.xml` under **Sitemaps** in Search Console. It lists the home page and every
  public practice page.

## What gets indexed

Every public page is pre-rendered at build time, so search engines and link previews get its title,
description, canonical link, share image, structured data and text before any JavaScript runs:

- `/`, `/about`, `/terms`, `/privacy`, `/templates`, `/community`, one `/practice/{slug}` page per built-in tool
  (copy in `apps/web/src/library/seo.ts`, WebApplication and BreadcrumbList structured data) and
  every published community tool (`/community/{id}`): rendered from the real app in headless Chromium
  by `apps/web/prerender-snapshots.ts`, which `scripts/build-prod.mjs` runs after the build, so the
  HTML always matches the app's scoped CSS-module class names. The community tools are read from
  Firestore at build time, so a deploy picks up newly published ones.
- `sitemap.xml` lists all of these; `robots.txt` points to it.

Everything else is kept out of results:

- Personal and app pages (`/new`, `/calendar`, `/routines/…`, `/lessons…`, `/t/…`, `/templates/…`,
  `/feedback`, `/settings`, `/admin`) are served from `app.html`, which says `noindex`, and the app
  sets `noindex` on them too (`usePageMeta(…, { index: false })` in `apps/web/src/app/page-meta.ts`).
- Any other address is served from `404.html` with a real 404 status (no catch-all rewrite in
  `firebase.json`). The app still starts there, so a route missing from `firebase.json` keeps working
  for people but returns 404 to search engines: add new public routes to the rewrites.
- Community tools published after the last deploy are served from `shell.html` (indexable); the app
  sets their title and canonical link.

Share images (1200×630) and the site icons live in `apps/web/public` and are drawn by
`npm run social-images`; run it again after changing a practice page's title or skills.

## Checking after a deploy

```bash
curl -sI https://practice-lab-dev-9d0aa3.web.app/googled2b1865dedd985a4.html
curl -sI https://practice-lab-dev-9d0aa3.web.app/no-such-page
```

Expect `200` (not 301) for the verification file and `404` for the made-up page. The practice and
community pages should return 200 with their own `<title>`. After a deploy that adds pages, resubmit
the sitemap in Search Console.
