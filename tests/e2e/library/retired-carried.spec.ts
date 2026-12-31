import { expect, test, type Page } from "@playwright/test";
import { mockYouTubePlayer, status, toolFrame } from "../helpers";

// I-9, J-7 (Bryan, 16 December 2026): what a retired tool saved comes into the tool it was merged into,
// where it maps cleanly, when that tool has nothing of its own saved yet (lab.carried()).

/** What `tool` saved on this device before it was retired. */
async function savedBefore(page: Page, saves: Record<string, unknown>) {
  await page.goto("/");
  await page.evaluate((entries) => {
    for (const [tool, data] of entries)
      localStorage.setItem(
        `practice-lab:progress:${tool}`,
        JSON.stringify(data),
      );
  }, Object.entries(saves));
}

async function open(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

const savedNow = (page: Page, tool: string) =>
  page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null") as unknown,
    `practice-lab:progress:${tool}`,
  );

test("Chord Voicing Lab's progression and tempo open Chord Play-Along (I-9)", async ({
  page,
}) => {
  await savedBefore(page, {
    "chord-voicing-lab": {
      progression: "Dm7 G7 Cmaj7",
      instrument: "piano",
      smooth: true,
      bpm: 84,
    },
    "chart-play-along": { chart: "| C | F |", bpm: 120 },
  });
  const frame = await open(page, "chord-play-along");
  await expect(frame.locator("#progression")).toHaveValue("Dm7 G7 Cmaj7");
  await expect(frame.locator("lab-tempo .lab-tempo-number")).toHaveValue("84");
});

test("Chart Play-Along's chart opens Chord Play-Along; the tool's own save wins over both (I-9)", async ({
  page,
}) => {
  await savedBefore(page, {
    "chart-play-along": { chart: "| C | F | G | C |", bpm: 120 },
  });
  let frame = await open(page, "chord-play-along");
  await expect(frame.locator("#progression")).toHaveValue("| C | F | G | C |");
  await expect(frame.locator("lab-tempo .lab-tempo-number")).toHaveValue("120");
  await savedBefore(page, {
    "chord-play-along": { progression: "Am F C G", bpm: 96 },
  });
  frame = await open(page, "chord-play-along");
  await expect(frame.locator("#progression")).toHaveValue("Am F C G");
});

test("Pitch Match's best streak and range open Sing Back's One note (I-9)", async ({
  page,
}) => {
  await savedBefore(page, { "pitch-match": { best: 7, range: "48-60" } });
  const frame = await open(page, "sing-back");
  await expect(frame.locator("#range")).toHaveValue("48-60");
  await frame.locator("#mode").selectOption("note");
  await expect(frame.locator("#best")).toHaveText("7");
});

test("YouTube Practice's video, and Speed Trainer's or Song Chord Map's speeds, open Loop a Passage (J-7)", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  await savedBefore(page, {
    "youtube-practice": { video: "M7lc1UVf-VE", start: 30, end: 45 },
    "media-speed-trainer": { from: 70, to: 100, step: 10, gap: 2, best: 80 },
    "song-chord-map": { speed: 85, transpose: 2, loop: true },
  });
  const frame = await open(page, "video-loop-practice");
  await expect(frame.getByLabel("Video link")).toHaveValue(
    "https://www.youtube.com/watch?v=M7lc1UVf-VE",
  );
  await expect(frame.locator("#start")).toHaveValue("30");
  await expect(frame.locator("#end")).toHaveValue("45");
  // Speed Trainer came first; Song Chord Map's speed is left for a device with only that.
  await expect
    .poll(() => savedNow(page, "video-loop-practice"))
    .toMatchObject({
      slots: {
        video: { link: "https://www.youtube.com/watch?v=M7lc1UVf-VE" },
        recording: { from: 70, to: 100, step: 10, gap: 2 },
      },
    });

  await page.evaluate(() => {
    localStorage.removeItem("practice-lab:progress:video-loop-practice");
    localStorage.removeItem("practice-lab:progress:media-speed-trainer");
  });
  await open(page, "video-loop-practice");
  await expect
    .poll(() => savedNow(page, "video-loop-practice"))
    .toMatchObject({ slots: { recording: { speed: 85, transpose: 2 } } });
});
