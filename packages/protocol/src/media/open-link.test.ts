import { describe, expect, it } from "vitest";
import { isVideoSite, mayOpenLink, openableLink } from "./open-link";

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

  it("rebuilds Instagram searches and videos", () => {
    for (const [from, to] of [
      ["https://instagram.com/reel/C8abc_d-1/?igsh=x", "reel/C8abc_d-1/"],
      ["https://www.instagram.com/reels/C8abc_d-1", "reel/C8abc_d-1/"],
      ["https://www.instagram.com/p/C8abc_d-1/", "p/C8abc_d-1/"],
      ["https://www.instagram.com/tv/C8abc_d-1/", "tv/C8abc_d-1/"],
      [
        "https://www.instagram.com/explore/tags/blueslick",
        "explore/tags/blueslick/",
      ],
      [
        "https://www.instagram.com/explore/search/keyword/?q=blues+lick&x=1",
        "explore/search/keyword/?q=blues+lick",
      ],
    ] as const)
      expect(openableLink(from), from).toEqual({
        url: `https://www.instagram.com/${to}`,
        provider: "instagram",
      });
  });

  it("knows the video sites' own links", () => {
    for (const url of [
      "https://youtu.be/M7lc1UVf-VE",
      "https://www.youtube.com/@someone",
      "https://tiktok.com/@scout2015",
      "https://www.instagram.com/someone/",
    ])
      expect(isVideoSite(url), url).toBe(true);
    for (const url of [
      "http://www.youtube.com/watch?v=M7lc1UVf-VE",
      "https://www.youtube.com.evil.example/",
      "https://user@www.instagram.com/",
      "https://www.tiktok.com:8443/",
      "https://practicelabmusic.com/",
      "youtube://watch",
      "nonsense",
    ])
      expect(isVideoSite(url), url).toBe(false);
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
      "https://www.instagram.com/accounts/login/",
      "https://www.instagram.com/someone/",
      "https://www.instagram.com/explore/tags/a%2Fb/",
      "https://www.instagram.com/explore/tags/%ZZ/",
      "https://www.instagram.com/explore/search/keyword/",
      "https://www.instagram.com.evil.example/reel/C8abc_d-1/",
      "M7lc1UVf-VE",
      "",
    ])
      expect(openableLink(url), url).toBeNull();
  });

  it("needs video, or youtube for YouTube links", () => {
    expect(mayOpenLink(["youtube"], "youtube")).toBe(true);
    expect(mayOpenLink(["youtube"], "tiktok")).toBe(false);
    expect(mayOpenLink(["video"], "tiktok")).toBe(true);
    expect(mayOpenLink(["youtube"], "instagram")).toBe(false);
    expect(mayOpenLink(["video"], "instagram")).toBe(true);
    expect(mayOpenLink(["microphone"], "youtube")).toBe(false);
  });
});
