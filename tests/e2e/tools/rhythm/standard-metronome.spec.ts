import { expect, test, type Frame, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { toolFrame } from "../../helpers";

/**
 * Standard Metronome (Bryan, 10 December: "a normal Metronome template that literally just says standard
 * Metronome"). The clicks are recorded where the tool asks for them, with their audio-clock times, so the
 * spacing of beats, groups and subdivisions is checked exactly; nothing is heard.
 */

interface Click {
  time: number;
  accent: boolean;
  volume: number;
}

const toolPage = (page: Page): Frame =>
  page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"))!;

/** Open the metronome's public page and record every click it schedules. */
async function openMetronome(page: Page) {
  await page.goto("/practice/online-metronome");
  const view = toolFrame(page);
  await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(view.locator("#subdivision option")).not.toHaveCount(0);
  const frame = toolPage(page);
  await frame.evaluate(() => {
    const recorded: { time: number; accent: boolean; volume: number }[] = [];
    Object.assign(window, { metronomeClicks: recorded });
    const click = window.lab.sound.click;
    window.lab.sound.click = (time, options) => {
      if (time !== undefined)
        recorded.push({
          time,
          accent: options?.accent ?? false,
          volume: options?.volume ?? 1,
        });
      click(time, { ...options, volume: 0 });
    };
  });
  return {
    view,
    frame,
    clicks: () => frame.evaluate<Click[]>("window.metronomeClicks"),
    setTempo: async (bpm: number) => {
      const field = view.getByLabel("Tempo in BPM");
      await field.fill(String(bpm));
      await field.press("Enter");
      await expect
        .poll(() => frame.evaluate(() => window.lab.clock.bpm))
        .toBe(bpm);
    },
    /** Play until the status says `bar`, then stop. */
    playUntil: async (bar: string) => {
      await view.getByRole("button", { name: "Play" }).press("Enter");
      await expect(view.locator("#status")).toContainText(bar, {
        timeout: 10_000,
      });
      await view.getByRole("button", { name: "Stop" }).press("Enter");
    },
  };
}

/** Open the Settings card and wait for the tool's frame to finish growing around it. */
async function openSettings(page: Page) {
  const view = toolFrame(page);
  // Right after the page opens the frame may still be moving under the click: click until it's open.
  await expect(async () => {
    if ((await view.locator("#advanced").getAttribute("open")) === null)
      await view.locator("summary", { hasText: "Settings" }).click();
    await expect(view.locator("#advanced")).toHaveAttribute("open", "", {
      timeout: 1000,
    });
  }).toPass();
  const frame = page.locator('iframe[data-testid="tool-iframe"]');
  let last = -1;
  await expect
    .poll(
      async () => {
        const height = Math.round((await frame.boundingBox())?.height ?? 0);
        const settled = height === last;
        last = height;
        return settled;
      },
      { intervals: [300] },
    )
    .toBe(true);
}

const gaps = (clicks: Click[]) =>
  clicks
    .slice(1)
    .map((c, i) => Math.round((c.time - clicks[i]!.time) * 1000) / 1000);
const kinds = (clicks: Click[]) =>
  clicks.map((c) => (c.accent ? "X" : c.volume < 1 ? "." : "x")).join("");

test("4/4 quarter notes by default: an accent, then three beats a beat apart", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  await expect(view.locator("#signature")).toHaveValue("4/4");
  await expect(view.locator("#feel")).toHaveText("BPM counts quarter notes");
  await setTempo(240);
  await playUntil("Bar 2");
  const heard = (await clicks()).slice(0, 5);
  expect(kinds(heard)).toBe("Xxxx" + "X");
  for (const gap of gaps(heard)) expect(gap).toBeCloseTo(0.25, 3);
});

test("7/8 grouped 2+2+3 clicks the group starts, uneven, and the grouping can be changed", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  await view.locator("#signature").selectOption("7/8");
  await expect(view.locator("#feel")).toHaveText(
    "Groups 2 + 2 + 3 · BPM counts eighth notes",
  );
  await expect(view.locator("lab-beats .lab-beat")).toHaveCount(3);
  await view.locator("#subdivision").selectOption("1"); // Groups
  await setTempo(300); // an eighth every 0.2 s
  await playUntil("Bar 2");
  const bar = (await clicks()).slice(0, 4);
  expect(kinds(bar)).toBe("XxxX");
  expect(gaps(bar)).toEqual([0.4, 0.4, 0.6]);

  // 3 + 2 + 2: the long group first.
  await view.locator("#grouping").selectOption("3+2+2");
  await expect(view.locator("#feel")).toHaveText(
    "Groups 3 + 2 + 2 · BPM counts eighth notes",
  );
  const before = (await clicks()).length;
  await playUntil("Bar 2");
  expect(gaps((await clicks()).slice(before, before + 4))).toEqual([
    0.6, 0.4, 0.4,
  ]);
});

test("6/8 counts dotted quarters, three eighths to a beat, softer between", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  await view.locator("#signature").selectOption("6/8");
  await expect(view.locator("#feel")).toHaveText(
    "2 beats of three eighths · BPM counts dotted quarter notes",
  );
  await expect(view.locator("lab-beats .lab-beat")).toHaveCount(2);
  await expect(view.locator("#subdivision option")).toHaveText([
    "Dotted quarters",
    "Eighths",
    "Sixteenths",
  ]);
  await view.locator("#subdivision").selectOption("2");
  await setTempo(120); // a dotted quarter every 0.5 s
  await playUntil("Bar 2");
  const bar = (await clicks()).slice(0, 7);
  expect(kinds(bar)).toBe("X..x.." + "X");
  for (const gap of gaps(bar)) expect(gap).toBeCloseTo(1 / 6, 3);
});

test("tapping a dot silences that beat, and the accent can be turned off", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  const second = view.getByRole("button", { name: /^Beat 2,/ });
  await second.click(); // normal → accent
  await second.click(); // accent → silent
  await expect(second).toHaveAttribute("aria-label", "Beat 2, silent");
  await view.getByRole("button", { name: /^Beat 1,/ }).click(); // accent → silent
  await view.getByRole("button", { name: /^Beat 1,/ }).click(); // silent → normal
  await expect(view.getByRole("button", { name: /^Beat 1,/ })).toHaveAttribute(
    "aria-label",
    "Beat 1, normal",
  );
  await setTempo(240);
  await playUntil("Bar 2");
  const heard = (await clicks()).slice(0, 4);
  expect(kinds(heard)).toBe("xxx" + "x");
  expect(gaps(heard)).toEqual([0.5, 0.25, 0.25]);
});

test("a preset loads its bar, and a pattern of your own is saved and comes back", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  await openSettings(page);
  await view.locator("#pattern").selectOption("bossa");
  await expect(view.locator("#signature")).toHaveValue("4/4");
  await expect(view.locator("#subdivision")).toHaveValue("4");
  await expect(view.locator("#steps button")).toHaveCount(16);
  await setTempo(120); // a sixteenth every 0.125 s
  await playUntil("Bar 2");
  const bar = (await clicks()).filter(
    (c, _, all) => c.time < all[0]!.time + 1.999,
  );
  const hits = bar
    .filter((c) => c.volume === 1)
    .map((c) => Math.round((c.time - bar[0]!.time) / 0.125));
  expect(hits).toEqual([0, 3, 6, 10, 13]);

  // Shuffle: the first and last note of each triplet.
  await view.locator("#pattern").selectOption("shuffle");
  await expect(view.locator("#subdivision")).toHaveValue("3");
  await expect(view.locator("#steps button")).toHaveCount(12);

  // Make the third step an accent and save it as My pattern; a reload brings it back.
  await view.locator("#steps button").nth(2).click(); // soft → silent
  await view.locator("#steps button").nth(2).click(); // silent → normal
  await view.locator("#steps button").nth(2).click(); // normal → accent
  await expect(view.locator("#steps button").nth(2)).toHaveAttribute(
    "aria-label",
    "Step 3: accent",
  );
  await view.getByRole("button", { name: "Save as my pattern" }).click();
  await expect(view.locator("#pattern")).toHaveValue("custom");
  // lab.save sends at most every 200 ms (pass 3 C1), and Chromium drops what a frame sends while the page
  // reloads: give the last save time to land, as a person does.
  await page.waitForTimeout(400);
  await page.reload();
  const again = toolFrame(page);
  await expect(again.locator("#pattern")).toHaveValue("custom");
  await expect(again.locator("#steps button").nth(2)).toHaveAttribute(
    "aria-label",
    "Step 3: accent",
  );
  await expect(again.locator("#subdivision")).toHaveValue("3");
});

test("swing moves every second eighth to the last triplet", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  await view.locator("#subdivision").selectOption("2");
  await view.locator("#swing").selectOption("1");
  await setTempo(120);
  await playUntil("Bar 2");
  const heard = (await clicks()).slice(0, 3);
  expect(heard[1]!.time - heard[0]!.time).toBeCloseTo(1 / 3, 3);
  expect(heard[2]!.time - heard[0]!.time).toBeCloseTo(0.5, 3);
});

test("swing changes while it plays, from the next beat, without stopping (batch 9)", async ({
  page,
}) => {
  const { view, frame, clicks, setTempo } = await openMetronome(page);
  await view.locator("#subdivision").selectOption("2");
  await setTempo(120);
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#status")).toContainText("Bar 2", {
    timeout: 10_000,
  });
  const before = (await clicks()).length;
  await view.locator("#swing").selectOption("1");
  // Still playing: the next bar comes.
  await expect(view.locator("#status")).toContainText("Bar 4", {
    timeout: 10_000,
  });
  expect(await frame.evaluate(() => window.lab.clock.running)).toBe(true);
  await view.getByRole("button", { name: "Stop" }).press("Enter");
  // Clicks scheduled after the change are swung: an off-eighth lands 1/3 of a beat after its beat.
  const after = (await clicks()).slice(before + 4);
  const gaps = after
    .slice(1)
    .map((click, i) => Math.round((click.time - after[i]!.time) * 1000) / 1000);
  expect(gaps).toContain(0.167);
  expect(gaps).toContain(0.333);
});

test("signature, subdivision and pattern change while it plays, each from the next downbeat (batch 9 step 2)", async ({
  page,
}) => {
  const { view, frame, clicks, setTempo } = await openMetronome(page);
  await setTempo(240); // a beat every 0.25 s
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#status")).toContainText("Bar 2", {
    timeout: 10_000,
  });
  await view.locator("#signature").selectOption("3/4");
  await expect(view.locator("#status")).toContainText("Bar 5", {
    timeout: 10_000,
  });
  await view.locator("#subdivision").selectOption("2");
  await expect(view.locator("#status")).toContainText("Bar 8", {
    timeout: 10_000,
  });
  await view.locator("#pattern").selectOption("two-beat-march"); // 2/4, eighths: X.x.
  await expect(view.locator("#status")).toContainText("Bar 11", {
    timeout: 10_000,
  });
  // It never stopped, and the bars counted on through each change.
  expect(await frame.evaluate(() => window.lab.clock.running)).toBe(true);
  await view.getByRole("button", { name: "Stop" }).press("Enter");

  // Split the clicks into bars at each accent; the last bar may be cut by Stop.
  const heard = await clicks();
  const bars: Click[][] = [];
  for (const click of heard)
    if (click.accent || !bars.length) bars.push([click]);
    else bars.at(-1)!.push(click);
  bars.pop();
  // Whole bars only, each change from a downbeat: 4/4, then 3/4, then 3/4 in eighths, then the march.
  expect(bars.map(kinds).join(" ")).toMatch(
    /^(Xxxx )+(Xxx )+(X\.x\.x\. )+(X\.x\.)( X\.x\.)*$/,
  );
  // And no beat cut short or doubled: every click is one step after the one before.
  const flat = bars.flat();
  bars.forEach((bar) => {
    const step = kinds(bar).includes(".") ? 0.125 : 0.25;
    for (const click of bar) {
      const next = flat[flat.indexOf(click) + 1];
      if (next) expect(next.time - click.time).toBeCloseTo(step, 3);
    }
  });
});

test("the speed trainer speeds up on the downbeat and puts the tempo back after", async ({
  page,
}) => {
  const { view, frame, clicks, setTempo, playUntil } =
    await openMetronome(page);
  const speedUp = view.getByRole("checkbox", { name: "Speed up" });
  await expect(speedUp).not.toBeChecked();
  for (const [label, value, kept] of [
    ["Speed up by, in BPM", "50", "20"], // past its limit: the most it takes
    ["Speed up every, in bars", "1", "1"],
    ["Speed up to, in BPM", "260", "260"],
  ] as const) {
    const field = view.getByLabel(label);
    await field.fill(value);
    await field.press("Tab");
    await expect(field).toHaveValue(kept);
  }
  // Setting a number turns it on.
  await expect(speedUp).toBeChecked();
  await setTempo(240);
  await playUntil("Bar 3");
  const heard = await clicks();
  const downbeats = heard.filter((c) => c.accent).slice(0, 3);
  // Bar 1 at 240 (four 0.25 s beats), bar 2 at 260.
  expect(downbeats[1]!.time - downbeats[0]!.time).toBeCloseTo(1, 3);
  expect(downbeats[2]!.time - downbeats[1]!.time).toBeCloseTo(240 / 260, 3);
  await expect(view.locator("#status")).toHaveText(
    "You went from 240 to 260 BPM.",
  );
  expect(await frame.evaluate(() => window.lab.clock.bpm)).toBe(240);
});

test("the result counts every run's bars, with the lowest and highest tempo played (pass 3 D3, bug hunt round 5)", async ({
  page,
}) => {
  // Every result the tool reports, as the host page receives it.
  await page.addInitScript(() => {
    const results: unknown[] = [];
    Object.assign(window, { metronomeResults: results });
    window.addEventListener("message", ({ data }) => {
      if (data?.type === "result") results.push(data.result);
    });
  });
  const { view, setTempo, playUntil } = await openMetronome(page);
  const last = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            metronomeResults: { summary: string; reps: number }[];
          }
        ).metronomeResults.at(-1)!,
    );
  await setTempo(400);
  await playUntil("Bar 4");
  await expect.poll(async () => (await last()).reps).toBeGreaterThanOrEqual(3);
  await setTempo(300);
  await playUntil("Bar 2");
  await expect
    .poll(async () => (await last()).summary)
    .toMatch(/^[5-9] bars of 4\/4, 300 up to 400 BPM$/);
  // A tempo changed while it plays carries the count on.
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#status")).toContainText("Bar 3", {
    timeout: 10_000,
  });
  await view.getByRole("button", { name: "Faster" }).click();
  await expect(view.locator("#status")).toContainText("Bar 5", {
    timeout: 10_000,
  });
  await view.getByRole("button", { name: "Stop" }).press("Enter");
  await expect
    .poll(async () => (await last()).summary)
    .toMatch(/^(9|1\d) bars of 4\/4, 300 up to 400 BPM$/);
});

test("the count-in clicks with the chosen sound, 2/2 and 7/4 read right, and the tempo name follows the BPM without moving anything (pass 3 D3)", async ({
  page,
}) => {
  const { view, frame, setTempo } = await openMetronome(page);
  await view.getByLabel("Click sound").selectOption("wood");
  expect(await frame.evaluate(() => window.lab.clock.countInClick.sound)).toBe(
    "wood",
  );
  await view.locator("#signature").selectOption("2/2");
  await expect(view.locator("#feel")).toHaveText("BPM counts half notes");
  await expect(view.locator("#subdivision option")).toHaveText([
    "Half notes",
    "Quarter notes",
    "Triplets",
    "Eighths",
  ]);
  await expect(view.locator("#beats")).toHaveAttribute("beats", "2");
  await view.locator("#signature").selectOption("7/4");
  await expect(view.locator("#beats")).toHaveAttribute("beats", "7");
  const name = () =>
    frame.evaluate(
      () =>
        getComputedStyle(
          document.querySelector("lab-tempo .lab-tempo-value .lab-label")!,
          "::after",
        ).content,
    );
  const height = () =>
    frame.evaluate(
      () => document.querySelector("lab-tempo")!.getBoundingClientRect().height,
    );
  await setTempo(30);
  expect(await name()).toBe('"Grave"');
  const before = await height();
  await setTempo(100);
  expect(await name()).toBe('"Andante"');
  await setTempo(300);
  expect(await name()).toBe('"Prestissimo"');
  expect(await height()).toBe(before);
});

test("Stop after counts down while it plays and keeps the time left across Stop (pass 3 D3)", async ({
  page,
}) => {
  const { view, setTempo } = await openMetronome(page);
  await expect(view.locator("#timeLeft")).toHaveText("");
  await view.getByLabel("Stop after").selectOption("1");
  await expect(view.locator("#timeLeft")).toHaveText("1:00 left");
  await setTempo(240);
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.locator("#timeLeft")).toHaveText(/^0:5\d left$/, {
    timeout: 5000,
  });
  await view.getByRole("button", { name: "Stop" }).press("Enter");
  const kept = await view.locator("#timeLeft").textContent();
  expect(kept).toMatch(/^0:5\d left$/);
  await page.waitForTimeout(1500);
  await expect(view.locator("#timeLeft")).toHaveText(kept!);
});

test("random silent beats drop some beats but never the first of a bar (pass 3 D3)", async ({
  page,
}) => {
  const { view, clicks, setTempo, playUntil } = await openMetronome(page);
  await view.getByLabel("Go silent").selectOption("0.5");
  await setTempo(400);
  await playUntil("Bar 7");
  const heard = await clicks();
  const downbeats = heard.filter((c) => c.accent);
  expect(downbeats.length).toBeGreaterThanOrEqual(6);
  // Every bar keeps its downbeat, a bar apart (4 beats at 400 BPM = 0.6 s).
  for (const gap of gaps(downbeats)) expect(gap).toBeCloseTo(0.6, 3);
  // Six bars in full would be 24 clicks; about half of the 18 others go silent.
  expect(heard.length).toBeLessThan(downbeats.length * 4 - 2);
});

test("Go silent drops whole bars: no clicks and no lit dots, and the click comes back on time", async ({
  page,
}) => {
  const { view, frame, clicks, setTempo, playUntil } =
    await openMetronome(page);
  await view.getByLabel("Go silent").selectOption("2-2");
  await setTempo(240); // a bar a second
  const lit = frame.evaluate(
    () =>
      new Promise<number>((done) => {
        const status = document.getElementById("status")!;
        let most = 0;
        const watch = setInterval(() => {
          if (!status.textContent!.startsWith("Bar 4")) return;
          most = Math.max(
            most,
            document.querySelectorAll("lab-beats .lab-beat.on").length,
          );
        }, 30);
        setTimeout(() => {
          clearInterval(watch);
          done(most);
        }, 8000);
      }),
  );
  await playUntil("Bar 4 · silent, keep going");
  const first = await clicks();
  expect(first.length).toBe(8); // bars 1 and 2, then nothing
  await playUntil("Bar 5");
  const downbeats = (await clicks()).filter((c) => c.accent);
  expect(downbeats.at(-1)!.time - downbeats.at(-2)!.time).toBeCloseTo(3, 3);
  expect(await lit).toBe(0);
});

test("a saved flash from before it was removed opens as a metronome that doesn't flash", async ({
  page,
}) => {
  const { view, frame, playUntil } = await openMetronome(page);
  await frame.evaluate(() => window.lab.save({ bpm: 200, flash: "beat" }));
  await page.waitForTimeout(400);
  await page.reload();
  await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(view.getByText("Flash")).toHaveCount(0);
  await playUntil("Bar 2");
});

test("Arrow keys change the tempo (Shift by 5), not while in a field; Space plays (pass 3 D3)", async ({
  page,
}) => {
  const { view, frame, setTempo } = await openMetronome(page);
  await setTempo(100);
  await view.locator("#feel").click();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => frame.evaluate(() => window.lab.clock.bpm)).toBe(105);
  await view.locator("#signature").focus();
  await page.keyboard.press("ArrowDown");
  expect(await frame.evaluate(() => window.lab.clock.bpm)).toBe(105);
  await view.locator("#feel").click();
  await page.keyboard.press("Space");
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
});

test("a beat dot pressed with the mouse leaves Space to Play and Stop; from the keyboard it keeps it", async ({
  page,
}) => {
  const { view } = await openMetronome(page);
  const dot = view.locator(".lab-beat").nth(1);
  const label = () => dot.getAttribute("aria-label");
  const before = await label();
  await dot.click();
  await expect.poll(label).not.toBe(before);
  const pressed = await label();
  await page.keyboard.press("Space");
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
  expect(await label()).toBe(pressed);
  await dot.focus();
  await page.keyboard.press("Enter");
  await expect.poll(label).not.toBe(pressed);
  await expect(dot).toBeFocused();
});
