import { describe, expect, it } from "vitest";
import { mayOpenLink, openableLink } from "./open-link";

describe("openableLink", () => {
  it("rebuilds YouTube searches and videos", () => {
    expect(
      openableLink(
        "https://www.youtube.com/results?search_query=comfortably+numb+solo",
      ),
    ).toEqual({
      url: "https://www.youtube.com/results?search_query=comfortably+numb+solo",
      provider: "youtube",
    });
    expect(
      openableLink("https://m.youtube.com/results?search_query=x&sp=junk")?.url,
    ).toBe("https://www.youtube.com/results?search_query=x");
    expect(openableLink("https://youtu.be/M7lc1UVf-VE?t=10")?.url).toBe(
      "https://www.youtube.com/watch?v=M7lc1UVf-VE",
    );
    expect(
      openableLink("https://www.youtube.com/shorts/M7lc1UVf-VE")?.url,
    ).toBe("https://www.youtube.com/watch?v=M7lc1UVf-VE");
  });

  it("rebuilds TikTok searches and videos", () => {
    expect(
      openableLink("https://www.tiktok.com/search?q=blues+lick")?.url,
    ).toBe("https://www.tiktok.com/search?q=blues+lick");
    expect(
      openableLink(
        "https://www.tiktok.com/@scout2015/video/6718335390845095173?lang=en",
      )?.url,
    ).toBe("https://www.tiktok.com/@scout2015/video/6718335390845095173");
  });

  it("refuses everything else", () => {
    for (const url of [
      "http://www.youtube.com/results?search_query=x",
      "https://www.youtube.com/results",
      "https://www.youtube.com/redirect?q=https://evil.example",
      "https://www.youtube.com.evil.example/results?search_query=x",
      "https://user@www.youtube.com/results?search_query=x",
      "https://www.youtube.com:8443/results?search_query=x",
      "https://example.com/",
      "javascript:alert(1)",
      "https://www.tiktok.com/login",
      "M7lc1UVf-VE",
      "",
    ])
      expect(openableLink(url), url).toBeNull();
  });

  it("needs video, or youtube for YouTube links", () => {
    expect(mayOpenLink(["youtube"], "youtube")).toBe(true);
    expect(mayOpenLink(["youtube"], "tiktok")).toBe(false);
    expect(mayOpenLink(["video"], "tiktok")).toBe(true);
    expect(mayOpenLink(["microphone"], "youtube")).toBe(false);
  });
});
