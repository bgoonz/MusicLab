import { describe, expect, it } from "vitest";
import { youtubeThumbnailUrl } from "./youtube-library";

describe("youtubeThumbnailUrl", () => {
  it("uses YouTube's public still for a bare video id", () => {
    expect(youtubeThumbnailUrl("M7lc1UVf-VE")).toBe(
      "https://i.ytimg.com/vi/M7lc1UVf-VE/mqdefault.jpg",
    );
  });

  it("rejects a link or anything that is not a bare video id", () => {
    expect(youtubeThumbnailUrl("https://youtu.be/M7lc1UVf-VE")).toBeNull();
    expect(youtubeThumbnailUrl("not a video")).toBeNull();
  });
});
