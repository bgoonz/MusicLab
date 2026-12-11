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
  await expect(
    view.getByRole("group", { name: "Metronome settings" }),
  ).toBeEnabled();
  const iframe = await page.getByTestId("tool-iframe").elementHandle();
  const frame = (await iframe!.contentFrame())!;
  await frame.evaluate(() => {
    const recorded: Click[] = [];
    Object.assign(window, { metronomeClicks: recorded });
    const click = window.lab.sound.click;
    window.lab.sound.click = (time, options) => {
      if (time !== undefined)
        recorded.push({
          time,
          accent: options?.accent ?? false,
          sound: options?.sound ?? "beep",
        });
      click(time, options);
    };
  });
  return {
    view,
    frame,
    clicks: () => frame.evaluate<Click[]>("window.metronomeClicks"),
  };
}

test("the offbeat ladder's tempo changes while it plays, on the next downbeat (batch 9)", async ({
  page,
}) => {
  const { view, frame, clicks } = await openMetronome(
    page,
    "offbeat-click-metronome",
  );
  await view.getByLabel("Tempo (BPM)").fill("200");
  await view.getByLabel("Tempo (BPM)").press("Tab");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#phase")).toHaveText("Quarter-note check");
  // Nothing is locked while it plays (batch 9 step 2).
  await expect(view.getByLabel("Click position")).toBeEnabled();
  await expect(view.getByText("Stop to change these.")).toHaveCount(0);
  await expect(view.getByLabel("Tempo (BPM)")).toBeEnabled();
  await view.getByLabel("Tempo (BPM)").fill("120");
  await view.getByLabel("Tempo (BPM)").press("Tab");
  await expect
    .poll(() => frame.evaluate(() => window.lab.clock.bpm), { timeout: 5_000 })
    .toBe(120);
  const changedAt = (await clicks()).length;
  await expect
    .poll(async () => (await clicks()).length, { timeout: 8_000 })
    .toBeGreaterThan(changedAt + 8);
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  await view.getByRole("button", { name: "Stop" }).press("Enter");
  // After the change the clicks are a 120 BPM sixteenth grid (0.125 s), never the old one (0.075 s).
  const later = (await clicks()).slice(changedAt);
  const gaps = later
    .slice(1)
    .map((click, i) => click.time - later[i]!.time)
    .filter((gap) => gap > 0.01);
  expect(gaps.length).toBeGreaterThan(2);
  for (const gap of gaps)
    expect(Math.abs(gap / 0.125 - Math.round(gap / 0.125))).toBeLessThan(0.01);
  await expect(view.getByLabel("Click position")).toBeEnabled();
});

test("the offbeat ladder's bars, position and reference beat change while it plays, from the next round (batch 9 step 2)", async ({
  page,
}) => {
  const { view, clicks } = await openMetronome(page, "offbeat-click-metronome");
  await view.getByLabel("Tempo (BPM)").fill("200"); // a sixteenth every 0.075 s, a bar every 1.2 s
  await view.getByLabel("Click position").selectOption("and");
  await view.getByLabel("Reference beat").selectOption("fade");
  await view.getByLabel("Bars per offbeat").fill("2");
  await view.getByLabel("Bars per offbeat").press("Tab");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#phase")).toHaveText("Click on &");
  // Mid-round: the round being played finishes as it was set.
  await view.getByLabel("Click position").selectOption("e");
  await view.getByLabel("Reference beat").selectOption("off");
  await view.getByLabel("Bars per offbeat").fill("3");
  await view.getByLabel("Bars per offbeat").press("Tab");
  await expect(view.locator("#phase")).toHaveText("Quarter-note check");
  await expect(view.locator("#phase")).toHaveText("Click on e");
  await expect(view.locator("#phase")).toHaveText("Quarter-note check", {
    timeout: 6_000,
  });
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  await view.getByRole("button", { name: "Stop" }).press("Enter");

  // Each bar after the count-in as the sixteenth within the beat of each click ("w" a wood guide).
  const heard = await clicks();
  const bars: string[] = [];
  for (const click of heard) {
    const sixteenth = Math.round((click.time - heard[0]!.time) / 0.075);
    const bar = Math.floor(sixteenth / 16) - 1;
    if (bar < 0) continue;
    bars[bar] =
      (bars[bar] ?? "") + (click.sound === "wood" ? "w" : sixteenth % 4);
  }
  // The check bar, two bars on & (the first guided), the check bar, then three bars on e unguided.
  expect(bars.slice(0, 7)).toEqual([
    "0000",
    "w2w2w2w2",
    "2222",
    "0000",
    "1111",
    "1111",
    "1111",
  ]);
  expect(bars[7]).toMatch(/^0/);
});

test("offbeat click places the guide and offbeat on different subdivisions, then removes the guide", async ({
  page,
}) => {
  const { view, clicks } = await openMetronome(page, "offbeat-click-metronome");
  await view.getByLabel("Tempo (BPM)").fill("200");
  await view.getByLabel("Click position").selectOption("and");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#hint")).toHaveText(
    "The quiet wood click marks your beat.",
  );
  await expect(view.locator("#hint")).toHaveText(
    "Keep playing quarter notes against the offbeat click.",
  );
  await expect(view.locator("#phase")).toHaveText("Quarter-note check");
  await view.getByRole("button", { name: "Stop" }).press("Enter");

  const heard = await clicks();
  const guideStart = heard.findIndex((event) => event.sound === "wood");
  expect(guideStart).toBe(8); // Four count-in clicks and a four-beat check bar.
  const guided = heard.slice(guideStart, guideStart + 8);
  expect(guided.map((event) => event.sound)).toEqual([
    "wood",
    "beep",
    "wood",
    "beep",
    "wood",
    "beep",
    "wood",
    "beep",
  ]);
  expect(guided[1]!.time - guided[0]!.time).toBeCloseTo(0.15, 3);
  const independent = heard.slice(guideStart + 8, guideStart + 12);
  expect(independent.map((event) => event.sound)).toEqual(
    Array(4).fill("beep"),
  );
  expect(independent[0]!.time - guided[1]!.time).toBeCloseTo(1.2, 3);
  expect(heard[guideStart + 12]).toMatchObject({ accent: true, sound: "beep" });
  await expect(view.getByLabel("Tempo (BPM)")).toBeEnabled();
});

test("metric modulation's guide clicks change while it plays (batch 9)", async ({
  page,
}) => {
  const { view } = await openMetronome(page, "metric-modulation-metronome");
  await view.getByLabel("Starting tempo (BPM)").fill("180");
  await view.getByLabel("Bars per tempo").fill("1");
  await view.getByLabel("Bars per tempo").press("Tab");
  await view.locator("#advanced summary").click();
  await view.locator("#guide").selectOption("off");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#hint")).toHaveText(
    "Find the new beat without a guide.",
  );
  await view.locator("#guide").selectOption("full");
  await expect(view.locator("#hint")).toHaveText(
    "Follow the wood clicks into the new beat.",
  );
  // The tempo settings that define the round stay locked; it never stopped.
  await expect(view.getByLabel("Starting tempo (BPM)")).toBeDisabled();
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  await view.getByRole("button", { name: "Stop" }).press("Enter");
});

test("metric modulation keeps the new pulse through the tempo boundary and fades the cue", async ({
  page,
}) => {
  const { view, clicks } = await openMetronome(
    page,
    "metric-modulation-metronome",
  );
  await view.getByLabel("Starting tempo (BPM)").fill("180");
  await view.getByLabel("Bars per tempo").fill("1");
  await view.getByLabel("Bars per tempo").press("Tab");
  await expect(view.locator("#new-bpm")).toHaveText("120 BPM");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#hint")).toHaveText(
    "Listen for one wood click before the change.",
  );
  await expect(view.locator("#hint")).toHaveText(
    "Find the new beat without a guide.",
  );
  await expect(view.locator("#phase")).toHaveText("New tempo");
  await view.getByRole("button", { name: "Stop" }).press("Enter");

  const heard = await clicks();
  const downbeats = heard.filter(
    (event) => event.accent && event.sound === "beep",
  );
  expect(downbeats.length).toBeGreaterThanOrEqual(7);
  for (const [pass, cueCount] of [2, 1, 0].entries()) {
    const start = downbeats[pass * 2 + 1]!.time;
    const boundary = downbeats[pass * 2 + 2]!.time;
    const cues = heard.filter(
      ({ time, sound }) => sound === "wood" && time >= start && time < boundary,
    );
    expect(cues).toHaveLength(cueCount);
    expect(boundary - start).toBeCloseTo(4 / 3, 2);
    if (cueCount) expect(boundary - cues.at(-1)!.time).toBeCloseTo(0.5, 2);
  }
  const boundary = downbeats[2]!.time;
  const nextBeat = heard.find(
    ({ time, sound }) => time > boundary && sound === "beep",
  )!;
  expect(nextBeat.time - boundary).toBeCloseTo(0.5, 2);
});
