import { describe, expect, it } from "vitest";
import { submitIndexNow } from "./indexnow";

describe("IndexNow", () => {
  it("sends the sitemap's pages on this site with the key's location", async () => {
    const calls: { url: string; body?: string }[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      calls.push({ url, ...(init?.body ? { body: String(init.body) } : {}) });
      if (url.endsWith("/sitemap.xml"))
        return new Response(
          "<urlset><url><loc>https://site.test/</loc></url><url><loc> https://site.test/practice/a </loc></url><url><loc>https://other.test/x</loc></url></urlset>",
        );
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;
    const result = await submitIndexNow({
      key: "abc123",
      site: "https://site.test",
      fetch: fetcher,
    });
    expect(result).toEqual({ ok: true, status: 202, urls: 2 });
    expect(JSON.parse(calls[1]!.body!)).toEqual({
      host: "site.test",
      key: "abc123",
      keyLocation: "https://site.test/abc123.txt",
      urlList: ["https://site.test/", "https://site.test/practice/a"],
    });
  });

  it("says so when IndexNow refuses", async () => {
    const fetcher = (async () =>
      new Response(null, { status: 403 })) as unknown as typeof fetch;
    expect(
      await submitIndexNow({
        key: "k",
        site: "https://site.test",
        urls: ["https://site.test/"],
        fetch: fetcher,
      }),
    ).toMatchObject({
      ok: false,
      status: 403,
      error: "IndexNow answered 403.",
    });
  });
});
