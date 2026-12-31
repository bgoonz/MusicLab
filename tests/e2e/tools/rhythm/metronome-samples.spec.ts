import { expect, test } from "@playwright/test";
import { toolFrame } from "../../helpers";

for (const [sound, files] of Object.entries({
  beep: [],
  woodblock: ["woodblock-high", "woodblock-low"],
  claves: ["claves"],
  rim: ["rim"],
})) {
  test(`Standard Metronome loads only the selected ${sound} samples and starts on the first press`, async ({
    page,
  }) => {
    const requested = new Set<string>();
    page.on("request", (request) => {
      const match = new URL(request.url()).pathname.match(
        /\/drums\/([^/]+)\.mp3$/,
      );
      if (match) requested.add(match[1]!);
    });
    const settings = Buffer.from(JSON.stringify({ sound })).toString(
      "base64url",
    );
    await page.goto(`/practice/online-metronome?settings=${settings}`);
    const frame = toolFrame(page);
    await expect(frame.locator("#sound")).toHaveValue(sound);
    await frame.getByRole("button", { name: "Play", exact: true }).click();
    await expect(frame.locator("#status")).toContainText("Bar 2", {
      timeout: 10000,
    });
    await frame.getByRole("button", { name: "Stop", exact: true }).click();
    expect([...requested].sort()).toEqual(files);
  });
}
