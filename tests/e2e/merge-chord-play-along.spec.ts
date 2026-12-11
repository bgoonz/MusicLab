import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openPlayAlong(page: Page) {
  await page.goto("/templates/chord-play-along/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Chord Play-Along",
  );
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

test("the play-along opens on Play, tempo, the chords box and Examples, counts in where you can see it, and keeps the rest under Advanced", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await openPlayAlong(page);
  const play = frame.locator("lab-play-button button");
  // The transport and the chords box come first in the tool, right under the chord display.
  await frame
    .locator(".now")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(play).toBeInViewport({ ratio: 1 });
  await expect(frame.locator("#progression")).toBeInViewport();
  const top = (selector: string) =>
    frame
      .locator(selector)
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          document.body.getBoundingClientRect().top,
      );
  expect(await top("lab-play-button")).toBeLessThan(200);
  expect(await top("#progression")).toBeLessThan(await top("#grid"));
  await expect(frame.getByLabel("Examples")).toBeVisible();
  await expect(frame.locator("#progression")).toHaveValue("C G Am F");
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "G", "Am", "F"]);
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  await expect(frame.locator("#loop")).toBeHidden();
  await expect(frame.locator("#drums")).toBeHidden();
  await expect(frame.locator("#loop-summary")).toBeHidden();

  await frame.locator("lab-tempo input[type=range]").fill("120");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "true");
  // The count-in shows its beats big, where the chord will be.
  await expect(frame.locator("#bar")).toHaveText("Count-in", {
    timeout: 4_000,
  });
  await expect(frame.locator("#current")).toHaveText(/^[1-4]$/);
  await expect(frame.locator("#next")).toHaveText("First: C");
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 6_000 });
  await expect(frame.locator("#next")).toHaveText("Next: G");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "false");
  await expect(frame.locator("#bar")).toHaveText("Ready");
});

test("the play-along follows a typed progression and flags bad symbols", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await frame.locator("#progression").fill("C Q7 G");
  await expect(frame.locator("#error")).toHaveText("Not recognized: Q7");
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "G"]);
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 6_000 });
  await expect(frame.locator("#grid .cell.current")).toHaveText("C");
  // Bars per chord stretches a typed progression.
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#barsPerChord").evaluate((slider: HTMLInputElement) => {
    slider.value = "2";
    slider.dispatchEvent(new Event("change"));
  });
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "C", "G", "G"]);
});

test("the play-along loops the hard part, ramping the tempo each pass", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await frame.locator("#progression").fill("C G Am F");
  // Press the first and last bar of the hard part: Am and F are bars 3–4. Every press in this file is by
  // keyboard: the frame can move under a mouse click while the tool resizes.
  await frame.locator("#grid .cell", { hasText: "Am" }).press("Enter");
  await frame.locator("#grid .cell", { hasText: "F" }).press("Enter");
  await expect(frame.locator("#loop-summary")).toBeVisible();
  await expect(frame.locator("#loop-line")).toHaveText(
    "Looping: Bars 3–4, 4 times.",
  );
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#loop")).toBeChecked();
  await expect(frame.locator("#loopFrom")).toHaveValue("3");
  await expect(frame.locator("#loopTo")).toHaveValue("4");
  await expect(frame.locator("#grid .cell.in-loop")).toHaveText(["Am", "F"]);
  await frame.locator("#loopRepeat").selectOption("2");
  await frame.locator("#rampStep").selectOption("10");
  await frame.locator("#rampTo").fill("195");
  await frame.locator("#rampTo").dispatchEvent("change");
  await expect(frame.locator("#loop-info")).toHaveText(
    "Bars 3–4, 2 times, +10 BPM a pass up to 195.",
  );
  await frame.locator("lab-tempo input[type=range]").fill("180");
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#bar")).toHaveText(
    /^Bar 3 of 4 · beat \d · pass 1 of 2 · 180 BPM$/,
    { timeout: 8_000 },
  );
  await expect(frame.locator("#current")).toHaveText(/Am|F/);
  // The second pass is 10 BPM faster (180 + 10, under the 195 target).
  await expect(frame.locator("#bar")).toHaveText(/pass 2 of 2 · 190 BPM$/, {
    timeout: 8_000,
  });
  // After two passes it stops by itself and the starting tempo comes back.
  await expect(frame.locator("lab-play-button button")).toHaveAttribute(
    "data-playing",
    "false",
    { timeout: 8_000 },
  );
  await expect(frame.locator("lab-tempo .lab-tempo-number")).toHaveValue("180");
  // Stop looping is one click, outside Advanced.
  await frame.locator("#loop-off").press("Enter");
  await expect(frame.locator("#loop")).not.toBeChecked();
  await expect(frame.locator("#grid .cell.in-loop")).toHaveCount(0);
});

test("the play-along takes the progression through the keys at a practice speed", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  await frame.locator("#progression").fill("C G");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#speed").selectOption("70");
  await expect(frame.locator("#speed-info")).toHaveText(
    "Playing at 140 BPM (70% of 200)",
  );
  await frame.locator("#keys").selectOption("5");
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#bar")).toHaveText(/in C$/, { timeout: 8_000 });
  // Second time around, everything is up a 4th: F and C, and the band plays it there too.
  await expect(frame.locator("#bar")).toHaveText(/^Bar 1 of 2 .* in F$/, {
    timeout: 8_000,
  });
  await expect(frame.locator("#current")).toHaveText("F");
  await expect(frame.locator("#grid .cell")).toHaveText(["F", "C"]);
  expect(await sandbox.evaluate("band.chordAt(0)")).toMatch(/^(F|Bb)$/);
  await expect(frame.locator("#bar")).toHaveText(/^Bar 1 of 2 .* in Bb$/, {
    timeout: 8_000,
  });
  expect(
    await sandbox.evaluate("[lab.clock.speed, Math.round(lab.clock.bpm)]"),
  ).toEqual([0.7, 200]);
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "G"]);
  expect(await sandbox.evaluate("band.chordAt(0)")).toBe("C");
});

test("the play-along band plays a drum groove with a crash at the top, and its feel sets the swing", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const tool = sandboxFrame(page);
  // Count drum hits by wrapping the SDK call inside the sandbox.
  await tool.evaluate(() => {
    const hits: Record<string, number> = {};
    const sound = window.lab.sound;
    const original = sound.drum.bind(sound);
    sound.drum = (name, time, options) => {
      hits[name] = (hits[name] ?? 0) + 1;
      original(name, time, options);
    };
    (window as unknown as { hits: typeof hits }).hits = hits;
  });
  await frame.locator("#progression").fill("C G");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#drums").selectOption("rock");
  await expect(frame.locator("#style")).toHaveValue("pulse");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#bar")).toHaveText(
    /chorus|Bar 1 of 2 · beat [34]/,
    { timeout: 15_000 },
  );
  await expect(frame.locator("#bar")).toHaveText(/^Bar 2 of 2 · beat 4$/, {
    timeout: 15_000,
  });
  const hits = await tool.evaluate(
    () => (window as unknown as { hits: Record<string, number> }).hits,
  );
  expect(hits.kick).toBeGreaterThanOrEqual(2);
  expect(hits.snare).toBeGreaterThanOrEqual(2);
  expect(hits.crash).toBeGreaterThanOrEqual(1);

  await frame.locator("#drums").selectOption("swing");
  expect(await tool.evaluate(() => window.lab.clock.swing)).toBeCloseTo(0.5);
  await expect(frame.locator("#style")).toHaveValue("charleston");
  await frame.locator("#drums").selectOption("off");
  expect(await tool.evaluate(() => window.lab.clock.swing)).toBe(0);
});

test("a groove in another meter, picked while it plays, starts at the next bar without stopping (bug hunt batch 9)", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const tool = sandboxFrame(page);
  await frame.locator("#progression").fill("C G Am F");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("lab-tempo input[type=range]").fill("240");
  await tool.evaluate(() => {
    const beats: [number, number, number][] = [];
    (window as unknown as { beats: typeof beats }).beats = beats;
    window.lab.clock.onBeat(({ bar, beat, meter, countingIn }) => {
      if (!countingIn) beats.push([bar, beat, meter.beats]);
    });
    window.lab.sound.unlock();
  });
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(frame.locator("#bar")).toHaveText(/^Bar 2 of 4/, {
    timeout: 15_000,
  });
  await frame.locator("#drums").selectOption("waltz");
  await expect(frame.locator("#bar")).toHaveText(/ · beat 3$/, {
    timeout: 10_000,
  });
  // Two whole bars of 3/4 heard after the change.
  await expect
    .poll(
      () =>
        tool.evaluate(
          () =>
            (
              window as unknown as { beats: [number, number, number][] }
            ).beats.filter(([, , beats]) => beats === 3).length,
        ),
      { timeout: 10_000 },
    )
    .toBeGreaterThanOrEqual(6);
  await expect(play).toHaveAttribute("data-playing", "true");
  const beats = await tool.evaluate(
    () => (window as unknown as { beats: [number, number, number][] }).beats,
  );
  // Every beat in order: the bars count on (no jump back to bar 1), each bar whole in its own meter,
  // and the meter changes on a downbeat.
  for (let i = 1; i < beats.length; i++) {
    const [bar, beat] = beats[i]!;
    const [lastBar, lastBeat, lastBeats] = beats[i - 1]!;
    if (beat === 0) {
      expect(bar).toBe(lastBar + 1);
      expect(lastBeat).toBe(lastBeats - 1);
    } else {
      expect([bar, beat]).toEqual([lastBar, lastBeat + 1]);
      expect(beats[i]![2]).toBe(lastBeats);
    }
  }
  expect(beats[0]![2]).toBe(4);
  expect(beats.at(-1)![2]).toBe(3);
  // The chart follows: four chords, one 3/4 bar each.
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "G", "Am", "F"]);

  // Stopped, it starts again from bar 1 in 3/4.
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "false");
  expect(await tool.evaluate(() => window.lab.clock.meter.beats)).toBe(3);
  expect(await tool.evaluate(() => window.lab.clock.meterAt(40).beats)).toBe(3);
});

test("a groove in another meter, picked while a loop plays, starts the loop again in that groove", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const tool = sandboxFrame(page);
  await frame.locator("#progression").fill("C G Am F");
  await frame.locator("#grid .cell", { hasText: "Am" }).press("Enter");
  await frame.locator("#grid .cell", { hasText: "F" }).press("Enter");
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#loop")).toBeChecked();
  await frame.locator("lab-tempo input[type=range]").fill("240");
  await tool.evaluate(() => window.lab.sound.unlock());
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(frame.locator("#bar")).toHaveText(/^Bar 3 of 4/, {
    timeout: 15_000,
  });
  await frame.locator("#drums").selectOption("waltz");
  await expect(play).toHaveAttribute("data-playing", "true");
  await expect(frame.locator("#bar")).toHaveText(/^Bar [34] of 4 · beat 3/, {
    timeout: 10_000,
  });
  expect(
    await tool.evaluate(() => [
      window.lab.clock.running,
      window.lab.clock.meter.beats,
      window.lab.clock.range?.bars,
    ]),
  ).toEqual([true, 3, 2]);
  await expect(frame.locator("#grid .cell.in-loop")).toHaveText(["Am", "F"]);
  await play.press("Enter");
});

test("the play-along reads a chart with sections and repeats, walks the bass, and lets you take a part", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  await frame.locator("#progression").fill("| C | Q7 |");
  await expect(frame.locator("#error")).toHaveText(
    `Can't read the chart: bar 2: "Q7" isn't a chord symbol`,
  );
  await frame.locator("#progression").fill("[A] |: Dm7 | G7 :| [B] C / / A7 |");
  await expect(frame.locator("#error")).toHaveText("");
  await expect(frame.locator("#grid .cell")).toHaveText([
    "ADm7",
    "G7",
    "ADm7",
    "G7",
    "BCA7",
  ]); // the repeat starts section A again
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#bass").selectOption("walking");
  await sandbox.evaluate(
    `(() => { window.bassNotes = []; const part = lab.parts.get("bass"); const note = part.note.bind(part); part.note = (n, ...rest) => { bassNotes.push(n % 12); return note(n, ...rest); }; })()`,
  );
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await frame.locator("lab-play-button button").press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#current")).toHaveText("Dm7", { timeout: 6_000 });
  await expect(frame.locator("#bar")).toContainText("A · Bar 1 of 5");
  await expect(frame.locator("#grid .cell.current")).toHaveText("ADm7");
  // A walking line over Dm7: the root on beat 1, notes of D minor, then a half step into G (the bass
  // plays recorded phrases now, so the exact line varies; it walks by rule where none fits).
  await expect
    .poll(() => sandbox.evaluate("bassNotes.length"), { timeout: 6_000 })
    .toBeGreaterThanOrEqual(4);
  const line = (await sandbox.evaluate("bassNotes.slice(0, 4)")) as number[];
  expect(line[0]).toBe(2);
  for (const pitch of line.slice(1, 3))
    expect([0, 2, 4, 5, 7, 9, 11]).toContain(pitch);
  expect([6, 8]).toContain(line[3]);
  // The bassist takes the bass; a pianist takes the chords.
  await frame.locator("#bass").selectOption("off");
  await frame.locator("#chords").uncheck();
  expect(
    await sandbox.evaluate("[band.options.bass, band.parts.chords.muted]"),
  ).toEqual([false, true]);
  // A waltz groove puts the clock and the chart in 3, from the next bar, still playing.
  await frame.locator("#drums").selectOption("waltz");
  await expect
    .poll(() =>
      sandbox.evaluate(
        "[lab.clock.running, lab.clock.meterAt(10_000).beats, chart.beatsPerBar]",
      ),
    )
    .toEqual([true, 3, 3]);
  // Practice speed plays the written tempo slower and says what it's really playing.
  await frame.locator("#speed").selectOption("70");
  await expect(frame.locator("#speed-info")).toHaveText(
    "Playing at 140 BPM (70% of 200)",
  );
  expect(await sandbox.evaluate("[lab.clock.bpm, lab.clock.speed]")).toEqual([
    200, 0.7,
  ]);
  // A section can name its style; a part the player took stays off in it.
  await frame
    .locator("#progression")
    .fill("[A: bossa] | C | [B: medium swing] | F |");
  await expect(frame.locator("#grid .cell")).toHaveText([
    "A · bossaC",
    "B · medium swingF",
  ]);
  expect(
    await sandbox.evaluate(
      "[band.styleAt(0).groove, band.styleAt(1).groove, band.styleAt(1).bass]",
    ),
  ).toEqual(["bossa", "swing", false]);
  // A time signature in the chart goes to the clock (the waltz groove made bar 1 three beats).
  await frame.locator("#progression").fill("| C | 4/4 F | G |");
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "4/4F", "G"]);
  expect(
    await sandbox.evaluate(
      "[lab.clock.meterAt(0).beats, lab.clock.meterAt(1).beats, lab.clock.meterAt(2).beats]",
    ),
  ).toEqual([3, 4, 4]);
  // Bars per chord is only for chords typed without bars.
  await expect(frame.locator("#barsPerChord")).toBeHidden();
  await expect(frame.locator("#bars-note")).toBeVisible();
});

test("the play-along's Examples load a jazz chart with its groove and walking bass, or a pop progression", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await frame.getByLabel("Examples").selectOption({ label: "Jazz blues in F" });
  await expect(frame.locator("#progression")).toHaveValue(/^F7 \| Bb7/);
  await expect(frame.locator("#grid .cell")).toHaveCount(12);
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#drums")).toHaveValue("swing");
  await expect(frame.locator("#bass")).toHaveValue("walking");
  await frame
    .getByLabel("Examples")
    .selectOption({ label: "Cycle of fifths waltz (3/4)" });
  await expect(frame.locator("#drums")).toHaveValue("waltz");
  expect(await sandboxFrame(page).evaluate("lab.clock.meter.beats")).toBe(3);
  await frame
    .getByLabel("Examples")
    .selectOption({ label: "Pop I–V–vi–IV in C" });
  await expect(frame.locator("#progression")).toHaveValue("C G Am F");
  await expect(frame.locator("#drums")).toHaveValue("pop");
  await expect(frame.locator("#bass")).toHaveValue("roots");
  expect(await sandboxFrame(page).evaluate("lab.clock.meter.beats")).toBe(4);
});
