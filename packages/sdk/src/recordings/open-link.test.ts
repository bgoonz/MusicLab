import { describe, expect, it } from "vitest";
import { createOpenLink } from "./open-link";

describe("lab.openLink", () => {
  it("sends the rebuilt link and says whether the app opened it", async () => {
    const sent: unknown[] = [];
    const open = createOpenLink(["youtube"], async (method, params) => {
      sent.push([method, params]);
      return true;
    });
    expect(await open("https://youtube.com/results?search_query=riff")).toBe(
      true,
    );
    expect(sent).toEqual([
      [
        "link.open",
        { url: "https://www.youtube.com/results?search_query=riff" },
      ],
    ]);
  });

  it("throws for other links and without the permission", async () => {
    const open = createOpenLink(["youtube"], async () => true);
    await expect(open("https://example.com")).rejects.toThrow(TypeError);
    await expect(open("https://www.tiktok.com/search?q=x")).rejects.toThrow(
      /"video"/,
    );
    await expect(
      createOpenLink(
        [],
        async () => true,
      )("https://www.youtube.com/results?search_query=x"),
    ).rejects.toThrow(/permissions/);
  });
});
