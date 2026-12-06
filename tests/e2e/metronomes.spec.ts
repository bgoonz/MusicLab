import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index";
import { toolFrame } from "./helpers";

interface Click {
  time: number;
  accent: boolean;
  sound: string;
}

async function openMetronome(page: Page, slug: string) {
  await page.goto(`/practice/${slug}`);
  const view = toolFrame(page);
  await expect(view.getByRole("group", { name: "Metronome settings" })).toBeEnabled();
  const iframe = await page.getByTestId("tool-iframe").elementHandle();
  const frame = (await iframe!.contentFrame())!;
  await frame.evaluate(() => {
    const recorded: Click[] = [];
    Object.assign(window, { metronomeClicks: recorded });
    const click = window.lab.sound.click;
    window.lab.sound.click = (time, options) => {
      if (time !== undefined) recorded.push({ time, accent: options?.accent ?? false, sound: options?.sound ?? "beep" });
      click(time, options);
    };
  });
  return { view, clicks: () => frame.evaluate<Click[]>("window.metronomeClicks") };
}

test("offbeat click places the guide and offbeat on different subdivisions, then removes the guide", async ({ page }) => {
  const { view, clicks } = await openMetronome(page, "offbeat-click-metronome");
  await view.getByLabel("Tempo (BPM)").fill("200");
  await view.getByLabel("Click position").selectOption("and");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#hint")).toHaveText("The quiet wood click marks your beat.");
  await expect(view.locator("#hint")).toHaveText("Keep playing quarter notes against the offbeat click.");
  await expect(view.locator("#phase")).toHaveText("Quarter-note check");
  await view.getByRole("button", { name: "Stop" }).press("Enter");

  const heard = await clicks();
  const guideStart = heard.findIndex((event) => event.sound === "wood");
  expect(guideStart).toBe(8); // Four count-in clicks and a four-beat check bar.
  const guided = heard.slice(guideStart, guideStart + 8);
  expect(guided.map((event) => event.sound)).toEqual(["wood", "beep", "wood", "beep", "wood", "beep", "wood", "beep"]);
  expect(guided[1]!.time - guided[0]!.time).toBeCloseTo(0.15, 3);
  const independent = heard.slice(guideStart + 8, guideStart + 12);
  expect(independent.map((event) => event.sound)).toEqual(Array(4).fill("beep"));
  expect(independent[0]!.time - guided[1]!.time).toBeCloseTo(1.2, 3);
  expect(heard[guideStart + 12]).toMatchObject({ accent: true, sound: "beep" });
  await expect(view.getByLabel("Tempo (BPM)")).toBeEnabled();
});

test("metric modulation keeps the new pulse through the tempo boundary and fades the cue", async ({ page }) => {
  const { view, clicks } = await openMetronome(page, "metric-modulation-metronome");
  await view.getByLabel("Starting tempo (BPM)").fill("180");
  await view.getByLabel("Bars per tempo").fill("1");
  await view.getByLabel("Bars per tempo").press("Tab");
  await expect(view.locator("#new-bpm")).toHaveText("120 BPM");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#hint")).toHaveText("Listen for one wood click before the change.");
  await expect(view.locator("#hint")).toHaveText("Find the new beat without a guide.");
  await expect(view.locator("#phase")).toHaveText("New tempo");
  await view.getByRole("button", { name: "Stop" }).press("Enter");

  const heard = await clicks();
  const downbeats = heard.filter((event) => event.accent && event.sound === "beep");
  expect(downbeats.length).toBeGreaterThanOrEqual(7);
  for (const [pass, cueCount] of [2, 1, 0].entries()) {
    const start = downbeats[pass * 2 + 1]!.time;
    const boundary = downbeats[pass * 2 + 2]!.time;
    const cues = heard.filter(({ time, sound }) => sound === "wood" && time >= start && time < boundary);
    expect(cues).toHaveLength(cueCount);
    expect(boundary - start).toBeCloseTo(4 / 3, 2);
    if (cueCount) expect(boundary - cues.at(-1)!.time).toBeCloseTo(0.5, 2);
  }
  const boundary = downbeats[2]!.time;
  const nextBeat = heard.find(({ time, sound }) => time > boundary && sound === "beep")!;
  expect(nextBeat.time - boundary).toBeCloseTo(0.5, 2);
});

test("tempo switch shuffles three speeds, accepts retries, and leaves an aborted take unscored", async ({ page }) => {
  const { view, clicks } = await openMetronome(page, "tempo-switch-practice");
  await view.getByLabel("Target tempo (BPM)").fill("185");
  await view.getByLabel("Tempo difference (± BPM)").fill("5");
  await view.getByLabel("Phrase length (bars)").fill("1");
  await view.getByRole("combobox", { name: /^Clicks/ }).selectOption("count-in");

  async function playAndRate(button: string, rating: string) {
    await view.getByRole("button", { name: button, exact: true }).press("Enter");
    const phase = view.locator("#phase");
    await expect(phase).toHaveText(/^How was \d+ BPM\?$/);
    const bpm = Number((await phase.textContent())?.match(/\d+/)?.[0]);
    await view.getByRole("button", { name: rating, exact: true }).press("Enter");
    return bpm;
  }

  const first = await playAndRate("Start attempt", "Clean");
  expect(await clicks()).toHaveLength(4);
  const retry = `Repeat ${first} BPM`;
  await view.getByRole("button", { name: retry, exact: true }).press("Enter");
  await view.getByRole("button", { name: "Stop attempt" }).press("Enter");
  await expect(view.locator("#phase")).toHaveText("Attempt stopped");
  expect(await playAndRate(retry, "Needs work")).toBe(first);
  const result = view.locator("#tempos div").filter({ hasText: `${first} BPM` }).locator("dd");
  await expect(result).toHaveText("1 / 2");

  const second = await playAndRate("Next tempo", "Clean");
  const third = await playAndRate("Next tempo", "Clean");
  expect([first, second, third].sort()).toEqual([180, 185, 190]);
});
