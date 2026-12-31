// After an app deploy, tells IndexNow (Bing, Yandex and others) which public pages are new, changed or
// gone, by comparing the sitemap that was live before the deploy with the one just built. Only those
// pages are sent, as the protocol asks; Google doesn't use IndexNow and reads the sitemap itself.
// scripts/deploy.mjs calls notifyIndexNow; a failure is reported and never fails the deploy.
// The key isn't a secret: the site serves it at /<key>.txt (apps/web/public), and it is INDEXNOW_KEY in
// apps/worker/src/settings.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** A sitemap's pages: address → lastmod ("" when it has none). */
export function sitemapPages(xml) {
  const pages = new Map();
  for (const [, body] of String(xml ?? "").matchAll(
    /<url>([\s\S]*?)<\/url>/g,
  )) {
    const loc = /<loc>\s*([^<\s]+)\s*<\/loc>/.exec(body)?.[1];
    if (loc)
      pages.set(
        loc,
        /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/.exec(body)?.[1] ?? "",
      );
  }
  return pages;
}

/**
 * Pages to tell IndexNow about: added, removed, or with a different lastmod. When the live sitemap
 * couldn't be read (null), nothing: sending every page after every deploy is what the protocol asks
 * sites not to do. The Admin's "Tell search engines" button still sends them all on purpose.
 */
export function changedUrls(beforeXml, afterXml, origin) {
  if (beforeXml == null) return [];
  const before = sitemapPages(beforeXml);
  const after = sitemapPages(afterXml);
  const changed = [];
  for (const [url, lastmod] of after)
    if (!before.has(url) || before.get(url) !== lastmod) changed.push(url);
  for (const url of before.keys()) if (!after.has(url)) changed.push(url);
  return changed.filter(
    (url) => url.startsWith(`${origin}/`) || url === origin,
  );
}

/** The public IndexNow key, from the Worker's settings.ts. */
export function indexNowKey(root) {
  const settings = readFileSync(join(root, "apps/worker/src/settings.ts"), "utf8");
  return /^\s*INDEXNOW_KEY:\s*"([0-9a-f]{8,128})"/m.exec(settings)?.[1];
}

/** The live sitemap, or null when it can't be read (first deploy, network trouble). */
export async function fetchSitemap(site, send = fetch) {
  try {
    const response = await send(`${site}/sitemap.xml`, { cache: "no-store" });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

/** Sends the changed pages to IndexNow. Returns a line for the deploy log; never throws. */
export async function notifyIndexNow({ site, key, urls, send = fetch }) {
  if (!key) return "IndexNow: no key in apps/worker/src/settings.ts; skipped.";
  if (!urls.length) return "IndexNow: no new or changed pages in the sitemap.";
  const host = new URL(site).host;
  try {
    const response = await send("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${site}/${key}.txt`,
        urlList: urls.slice(0, 10_000),
      }),
    });
    // 200 and 202 both mean accepted.
    return response.status === 200 || response.status === 202
      ? `IndexNow: sent ${urls.length} new or changed page${urls.length === 1 ? "" : "s"}.`
      : `IndexNow answered ${response.status}; nothing else to do (the sitemap still lists every page).`;
  } catch (error) {
    return `IndexNow: couldn't reach it (${error instanceof Error ? error.message : error}); the sitemap still lists every page.`;
  }
}
