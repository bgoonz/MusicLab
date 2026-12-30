/**
 * IndexNow (https://www.indexnow.org): tells Bing, Yandex and others which pages changed, so they're
 * crawled sooner. The key isn't a secret: the protocol proves the site is ours by serving the same key
 * as a text file at the site's root (apps/web/public/<key>.txt). Up to 10,000 URLs per call.
 */

import { apiFetch } from "@practice-lab/protocol";

export interface IndexNowResult {
  ok: boolean;
  status: number;
  urls: number;
  error?: string;
}

export async function submitIndexNow(options: {
  key: string;
  site: string;
  fetch?: typeof fetch;
  urls?: string[];
}): Promise<IndexNowResult> {
  const send = { fetch: options.fetch, timeoutMs: 15_000 };
  const site = new URL(options.site);
  let urls = options.urls;
  if (!urls) {
    const sitemap = await apiFetch(
      "once",
      `${site.origin}/sitemap.xml`,
      undefined,
      send,
    )
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => "");
    urls = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
      .map((m) => m[1]!)
      .filter((u) => u.startsWith(site.origin));
  }
  urls = [...new Set(urls)].slice(0, 10_000);
  if (!urls.length)
    return {
      ok: false,
      status: 0,
      urls: 0,
      error: "No pages found in the sitemap.",
    };
  const response = await apiFetch(
    "once",
    "https://api.indexnow.org/indexnow",
    {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: site.host,
        key: options.key,
        keyLocation: `${site.origin}/${options.key}.txt`,
        urlList: urls,
      }),
    },
    send,
  ).catch(() => null);
  if (!response)
    return {
      ok: false,
      status: 0,
      urls: urls.length,
      error: "Couldn't reach IndexNow.",
    };
  // 200 and 202 both mean accepted.
  const ok = response.status === 200 || response.status === 202;
  return {
    ok,
    status: response.status,
    urls: urls.length,
    ...(ok ? {} : { error: `IndexNow answered ${response.status}.` }),
  };
}
