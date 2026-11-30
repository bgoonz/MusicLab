# Search and indexing

How Practice Lab is set up to be found through Google search (phase 8, "Help musicians find
Practice Lab through search").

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

- `/` and one pre-rendered page per built-in tool at `/practice/{slug}`: title, description,
  canonical link, Open Graph tags, structured data and the page text are in the HTML before any
  JavaScript runs. The copy lives in `apps/web/src/library/seo.ts`; the build step is
  `apps/web/prerender.ts`.
- App pages (`/t/…`, `/today`, `/lessons`, `/settings`) are personal and not in the sitemap.
- Community tools (`/community/{id}`) are client-rendered for now; adding them to the sitemap and
  pre-rendering them is a later step once there are many.

## Checking after a deploy

```powershell
curl.exe -sI https://practice-lab-dev-9d0aa3.web.app/googled2b1865dedd985a4.html
```

Expect `HTTP/1.1 200` (not 301). The practice pages should also return 200 with their own
`<title>`.
