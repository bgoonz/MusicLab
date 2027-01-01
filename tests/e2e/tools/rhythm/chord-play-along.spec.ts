import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import {
  consolePanel,
  openCode,
  status,
  toolFrame,
  typeChords,
} from "../../helpers";

// Chord Play-Along: the band, the chart, the picker, the jam-track scales (Improv Jam Tracks was merged
// into it, 10 December 2026) and the chord shapes (Chord Voicing Lab until 12 December 2026).

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Every text #bar shows from now on, so a test can say a count-in never came, or wait for one beat (a quarter
 * of a second at these tempos; expect itself looks only once a second). */
const watchBar = (frame: ReturnType<typeof toolFrame>) =>
  frame.locator("#bar").evaluate((bar) => {
    const seen: string[] = [];
    new MutationObserver(() => seen.push(bar.textContent ?? "")).observe(bar, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    (window as unknown as { barSeen: string[] }).barSeen = seen;
  });
const barSeen = (frame: ReturnType<typeof toolFrame>) =>
  frame
    .locator("#bar")
    .evaluate(() => (window as unknown as { barSeen: string[] }).barSeen);
const showsBar = (frame: ReturnType<typeof toolFrame>, text: RegExp) =>
  expect
    .poll(async () => (await barSeen(frame)).some((bar) => text.test(bar)), {
      message: `#bar shows ${text}`,
      timeout: 15_000,
    })
    .toBe(true);

async function openPlayAlong(page: Page) {
  await page.goto("/templates/chord-play-along/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Chord Play-Along",
  );
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** Open a closed <details> section (retrying, in case the tool was still starting when first clicked). */
async function openDetails(frame: FrameLocator, selector: string) {
  const details = frame.locator(selector);
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

/** Settings as a shared link carries them (tool/settings/settings-link.ts), the way the old addresses redirect. */
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
}

test("the play-along opens on Play, tempo, the band, the bars and the chord picker, counts in where you can see it, and its Ready-made menu loads a jazz chart with its groove and walking bass, or a pop progression", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await openPlayAlong(page);
  const play = frame.locator("lab-play-button button");
  // Play comes first in the tool, right under the chord display, then the bars and the picker.
  await frame
    .locator(".now")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(play).toBeInViewport({ ratio: 1 });
  await expect(frame.locator("#picker")).toBeInViewport({ ratio: 1 });
  const top = (selector: string) =>
    frame
      .locator(selector)
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          document.body.getBoundingClientRect().top,
      );
  expect(await top("lab-play-button")).toBeLessThan(200);
  expect(await top("#grid")).toBeLessThan(await top("#picker"));
  await expect(frame.getByLabel("Ready-made")).toBeVisible();
  await expect(frame.locator("#progression")).toHaveValue("C G Am F");
  await expect(frame.locator("#grid .cell")).toHaveText(["C", "G", "Am", "F"]);
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  await expect(frame.locator("#loop")).not.toBeChecked();
  await expect(frame.locator("#drums")).toBeVisible();
  await expect(frame.locator("#loop-line")).toBeHidden();

  // Play counts in.
  await frame.locator("lab-tempo .lab-tempo-number").fill("120");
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

  // The Ready-made menu, after the band has played and stopped: a 3/4 ready-made sets 3/4. (On this phone-sized
  // page the Settings card is in the panel, so a key press meant for its summary went to Play, still focused,
  // and started the band; a groove picked while it plays waits for the bar's end. Fixed here 20 December 2026.)
  await frame
    .getByLabel("Ready-made")
    .selectOption({ label: "Jazz blues in F" });
  await expect(frame.locator("#progression")).toHaveValue(/^F7 \| Bb7/);
  await expect(frame.locator("#grid .cell")).toHaveCount(12);
  await expect(frame.locator("#drums")).toHaveValue("swing");
  await expect(frame.locator("#bass")).toHaveValue("walking");
  await frame
    .getByLabel("Ready-made")
    .selectOption({ label: "Cycle of fifths waltz (3/4)" });
  await expect(frame.locator("#drums")).toHaveValue("waltz");
  expect(await sandboxFrame(page).evaluate("lab.clock.meter.beats")).toBe(3);
  await frame
    .getByLabel("Ready-made")
    .selectOption({ label: "Pop I–V–vi–IV in C" });
  await expect(frame.locator("#progression")).toHaveValue("C G Am F");
  await expect(frame.locator("#drums")).toHaveValue("pop");
  await expect(frame.locator("#bass")).toHaveValue("roots");
  expect(await sandboxFrame(page).evaluate("lab.clock.meter.beats")).toBe(4);
});

test("the play-along follows a typed progression and flags bad symbols", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await typeChords(frame, "C Q7 G");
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

test("a list with printed signs (B♭, Cø7) shows every chord, and a press on the chart changes that one", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await typeChords(frame, "C B♭ F Cø7");
  await expect(frame.locator("#error")).toHaveText("");
  const cells = frame.locator("#grid .cell");
  await expect(cells).toHaveText(["C", "Bb", "F", "Cm7b5"]);
  await cells.nth(2).press("Enter");
  await expect(frame.locator("#picking")).toHaveText("Change F");
});

test("the play-along loops the hard part, ramping the tempo each pass", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await typeChords(frame, "C G Am F");
  // Loop bars, then the first and last bar of the hard part: Am and F are bars 3–4. Every press in this
  // file is by keyboard: the frame can move under a mouse click while the tool resizes.
  await frame.locator("#loop").press("Space");
  await frame.locator("#grid .cell", { hasText: "Am" }).press("Enter");
  await frame.locator("#grid .cell", { hasText: "F" }).press("Enter");
  await expect(frame.locator("#loop-line")).toHaveText(
    "Looping bars 3–4 4 times. Press the first and last bar.",
  );
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#loop")).toBeChecked();
  await expect(frame.locator("#grid .cell.in-loop")).toHaveText(["Am", "F"]);
  await frame.locator("#loopRepeat").selectOption("2");
  await frame.locator("#rampStep").selectOption("10");
  await frame.locator("#rampTo").fill("195");
  await frame.locator("#rampTo").dispatchEvent("change");
  await expect(frame.locator("#loop-line")).toHaveText(
    "Looping bars 3–4 2 times, +10 BPM each time up to 195. Press the first and last bar.",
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
  // Loop bars again turns the loop off.
  await frame.locator("#loop").press("Space");
  await expect(frame.locator("#loop")).not.toBeChecked();
  await expect(frame.locator("#grid .cell.in-loop")).toHaveCount(0);
});

test("the play-along takes the progression through the keys", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  await typeChords(frame, "C G");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await frame.locator("#advanced summary").press("Enter");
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
  await typeChords(frame, "C G");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#drums").selectOption("rock");
  expect(await tool.evaluate("band.options.comping")).toBe("pulse");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await tool.evaluate(() => window.lab.sound.unlock());
  await watchBar(frame);
  await frame.locator("lab-play-button button").press("Enter");
  await showsBar(frame, /chorus|Bar 1 of 2 · beat [34]/);
  await showsBar(frame, /^Bar 2 of 2 · beat 4$/);
  const hits = await tool.evaluate(
    () => (window as unknown as { hits: Record<string, number> }).hits,
  );
  expect(hits.kick).toBeGreaterThanOrEqual(2);
  expect(hits.snare).toBeGreaterThanOrEqual(2);
  expect(hits.crash).toBeGreaterThanOrEqual(1);

  await frame.locator("#drums").selectOption("swing");
  expect(await tool.evaluate(() => window.lab.clock.swing)).toBeCloseTo(0.5);
  expect(await tool.evaluate("band.options.comping")).toBe("charleston");
  await frame.locator("#drums").selectOption("off");
  expect(await tool.evaluate(() => window.lab.clock.swing)).toBe(0);
});

test("a groove in another meter, picked while it plays, starts at the next bar without stopping (bug hunt batch 9)", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const tool = sandboxFrame(page);
  await typeChords(frame, "C G Am F");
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
  await watchBar(frame);
  await showsBar(frame, / · beat 3$/);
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
  await typeChords(frame, "C G Am F");
  await frame.locator("#loop").press("Space");
  await frame.locator("#grid .cell", { hasText: "Am" }).press("Enter");
  await frame.locator("#grid .cell", { hasText: "F" }).press("Enter");
  await expect(frame.locator("#loop")).toBeChecked();
  await frame.locator("lab-tempo input[type=range]").fill("240");
  await tool.evaluate(() => window.lab.sound.unlock());
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(frame.locator("#bar")).toHaveText(/^Bar 3 of 4/, {
    timeout: 15_000,
  });
  await frame.locator("#drums").selectOption("waltz");
  await watchBar(frame);
  await expect(play).toHaveAttribute("data-playing", "true");
  await showsBar(frame, /^Bar [34] of 4 · beat 3/);
  // The new meter starts with the next bar.
  await expect
    .poll(() =>
      tool.evaluate(() => [
        window.lab.clock.running,
        window.lab.clock.meter.beats,
        window.lab.clock.range?.bars,
      ]),
    )
    .toEqual([true, 3, 2]);
  await expect(frame.locator("#grid .cell.in-loop")).toHaveText(["Am", "F"]);
  await play.press("Enter");
});

test("the play-along reads a chart with sections and repeats, walks the bass, and lets you take a part", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  await typeChords(frame, "| C | Q7 |");
  await expect(frame.locator("#error")).toHaveText(
    `Can't read the chart: bar 2: "Q7" isn't a chord symbol`,
  );
  await typeChords(frame, "[A] |: Dm7 | G7 :| [B] C / / A7 |");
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
  await frame.locator("#chords").press("Space");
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
  // A section can name its style; a part the player took stays off in it.
  await typeChords(frame, "[A: bossa] | C | [B: medium swing] | F |");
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
  await typeChords(frame, "| C | 4/4 F | G |");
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

test("a bar looped or an arrow key mid-song moves there at once, with no count-in (pass 3 T-8)", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await typeChords(frame, "C G Am F");
  await frame.locator("lab-tempo input[type=range]").fill("100");
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 8_000 });
  await watchBar(frame);
  // Bar 3 looped while playing: the band goes there, still playing, without counting in again.
  await frame.locator("#loop").press("Space");
  await frame.locator("#grid .cell", { hasText: "Am" }).press("Enter");
  await expect(frame.locator("#current")).toHaveText("Am", { timeout: 1_500 });
  await expect(play).toHaveAttribute("data-playing", "true");
  expect(await barSeen(frame)).not.toContain("Count-in");
  expect(await barSeen(frame)).not.toContain("Ready");
  // Looping off plays on; then → moves a bar on, and ← back.
  await frame.locator("#loop").press("Space");
  await frame.locator("#loop").evaluate((b: HTMLElement) => b.blur());
  await frame.locator("body").press("ArrowRight");
  await expect(frame.locator("#current")).toHaveText(/^(F|C)$/, {
    timeout: 1_500,
  });
  // Not while typing: an arrow in the chords box moves the caret only.
  const before = await frame.locator("#bar").textContent();
  await frame.locator("#progression").press("ArrowLeft");
  expect(await barSeen(frame)).not.toContain("Count-in");
  expect(before).toMatch(/^Bar [1-4] of 4/);
  await play.press("Enter");
  await expect(frame.locator("#bar")).toHaveText("Ready");
});

test("the play-along's count-in can be off or two bars, and the chart can read for a transposing instrument or in numbers", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  await typeChords(frame, "C G Am F");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#countIn").selectOption("2");
  await expect(frame.locator("lab-play-button")).toHaveAttribute(
    "count-in",
    "2",
  );
  await frame.locator("#countIn").selectOption("0");
  await watchBar(frame);
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 4_000 });
  expect(await barSeen(frame)).not.toContain("Count-in");
  // A B♭ instrument reads concert C as D; the band still plays C.
  await frame.locator("#writtenFor").selectOption("2");
  await expect(frame.locator("#grid .cell")).toHaveText(["D", "A", "Bm", "G"]);
  await expect(frame.locator("#current")).toHaveText(/^(D|A|Bm|G)$/);
  await expect(frame.locator("#progression")).toHaveValue("C G Am F");
  expect(await sandbox.evaluate("band.chordAt(0)")).toBe("C");
  await frame.locator("lab-play-button button").press("Enter");
  await frame.locator("#numbers").check();
  await expect(frame.locator("#grid .cell")).toHaveText([
    "I",
    "V",
    "VIm",
    "IV",
  ]);
  // No key to be found: letters, and nothing said.
  await typeChords(frame, "C F# Bb E");
  await expect(frame.locator("#grid .cell")).toHaveText(["D", "G#", "C", "F#"]);
  await expect(frame.locator("#error")).toHaveText("");
  // Per-part levels are settings: each one sets its part's volume.
  await frame.locator("#bassVolume").evaluate((slider: HTMLInputElement) => {
    slider.value = "40";
    slider.dispatchEvent(new Event("change"));
  });
  await frame.locator("#chordsVolume").evaluate((slider: HTMLInputElement) => {
    slider.value = "60";
    slider.dispatchEvent(new Event("change"));
  });
  expect(
    await sandbox.evaluate(
      "[band.parts.bass.volume, band.parts.chords.volume, band.parts.drums.volume]",
    ),
  ).toEqual([0.4, 0.6, 0.7]);
});

test("on a 320 px phone Play, the tempo and Loop bars share a row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const frame = await openPlayAlong(page);
  const boxes = await frame
    .locator("lab-play-button button, .lab-tempo-number, #loop")
    .evaluateAll((all) =>
      all.map((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        return { left, right, middle: (top + bottom) / 2 };
      }),
    );
  for (const { left, right, middle } of boxes) {
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(320);
    expect(Math.abs(middle - boxes[0]!.middle)).toBeLessThan(12);
  }
});

test("on a phone a fifth chord keeps the chart one strip of bars: the tool's height stays, the strip slides to the new chord with the three before it (no layout jump)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const frame = await openPlayAlong(page);
  const cells = frame.locator("#grid .cell");
  await expect(cells).toHaveCount(4);
  const height = () =>
    frame
      .locator("body")
      .evaluate((body) => Math.round(body.getBoundingClientRect().height));
  const before = await height();
  await frame.getByRole("button", { name: "D", exact: true }).press("Enter");
  await expect(cells).toHaveCount(5);
  expect(await height()).toBe(before);
  await expect
    .poll(() =>
      frame.locator("#grid").evaluate((grid) => {
        const box = grid.getBoundingClientRect();
        return [...grid.children].map((cell) => {
          const { left, right } = cell.getBoundingClientRect();
          return left >= box.left - 1 && right <= box.right + 1;
        });
      }),
    )
    .toEqual([false, true, true, true, true]);
  // Playing, the strip moves the bar played to its left edge, with the bars coming up after it.
  await frame.locator("#done").press("Enter");
  await typeChords(frame, "C G Am F Dm Em G7 C");
  // A phone has no tempo slider on screen: set the hidden one as a drag would.
  await frame.locator("lab-tempo input[type=range]").evaluate((el) => {
    (el as HTMLInputElement).value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const stopped = await height();
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#grid .cell").nth(4)).toHaveClass(/current/, {
    timeout: 15_000,
  });
  await expect
    .poll(() =>
      frame.locator("#grid").evaluate((grid) => {
        const box = grid.getBoundingClientRect();
        return Math.round(
          grid.children[4]!.getBoundingClientRect().left - box.left,
        );
      }),
    )
    .toBe(0);
  expect(await height()).toBe(stopped);
  await frame.locator("lab-play-button button").press("Enter");
});

test("pressing notes builds the progression: the next chord, its kind, extension and bass note; the picker adds a bar to a chart, and a chart with repeats is changed where it's typed", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  const cells = frame.locator("#grid .cell");
  const press = (name: string) =>
    frame.getByRole("button", { name, exact: true }).press("Enter");
  await sandbox.evaluate(
    `(() => { window.heard = []; const notes = lab.sound.notes.bind(lab.sound); lab.sound.notes = (n, ...rest) => { heard.push(n.join(" ")); return notes(n, ...rest); }; })()`,
  );
  await press("Clear");
  await expect(cells).toHaveText(["N.C."]);
  await expect(frame.locator("#error")).toHaveText(
    "Press a note to add the first chord, or pick a ready-made one.",
  );
  // A note is a major chord at once, and it's heard; the rest shapes that chord, until Next chord.
  await expect(frame.locator("#done")).toBeHidden();
  await press("D");
  await expect(cells).toHaveText(["D"]);
  await expect(frame.locator("#picking")).toHaveText("New chord: D");
  await press("Minor");
  await press("Dm7");
  await expect(cells).toHaveText(["Dm7"]);
  // Another note changes the new chord's root; Next chord moves on.
  await press("E");
  await expect(cells).toHaveText(["Em7"]);
  await press("D");
  await press("Next chord");
  await expect(frame.locator("#picking")).toHaveText("Add a chord");
  await press("G");
  await press("G7♭9");
  await press("Next chord");
  await press("B");
  await press("Flat");
  await press("B♭maj7");
  await frame.getByLabel("Bass note").selectOption({ label: "Bass: D" });
  await press("Next chord");
  await expect(cells).toHaveText(["Dm7", "G7b9", "Bbmaj7/D"]);
  await expect(frame.locator("#progression")).toHaveValue("Dm7 G7b9 Bbmaj7/D");
  expect(await sandbox.evaluate("band.chordAt(2)")).toBe("Bbmaj7/D");
  expect(await sandbox.evaluate("heard.at(-1)")).toMatch(/^D2 /);

  // A chord pressed in the chart is the one the picker changes, until Done.
  await cells.nth(1).press("Enter");
  await expect(frame.locator("#picking")).toHaveText("Change G7♭9");
  await expect(
    frame.locator("#roots").getByRole("button", { name: "G", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await press("A");
  await expect(cells).toHaveText(["Dm7", "A7b9", "Bbmaj7/D"]);
  await press("Minor");
  await expect(cells).toHaveText(["Dm7", "Am", "Bbmaj7/D"]);
  await press("Done");
  await expect(frame.locator("#picking")).toHaveText("Add a chord");
  // Remove takes off the chord being shaped; Undo brings back each step.
  await cells.nth(2).press("Enter");
  await press("Remove");
  await expect(cells).toHaveText(["Dm7", "Am"]);
  await expect(frame.locator("#picking")).toHaveText("Add a chord");
  await press("Undo");
  await expect(cells).toHaveText(["Dm7", "Am", "Bbmaj7/D"]);
  // While the band plays, a new chord joins in at the end and only the band is heard.
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#current")).toHaveText("Dm7", { timeout: 8_000 });
  const before = await sandbox.evaluate("heard.length");
  await press("C");
  await expect(cells).toHaveText(["Dm7", "Am", "Bbmaj7/D", "C"]);
  expect(await sandbox.evaluate("heard.length")).toBe(before);
  await press("Next chord");
  await expect(frame.locator("lab-play-button button")).toHaveAttribute(
    "data-playing",
    "true",
  );
  await frame.locator("lab-play-button button").press("Enter");
  // Kept for next time.
  await page.waitForTimeout(800);
  await page.reload();
  await expect(frame.locator("#grid .cell")).toHaveText([
    "Dm7",
    "Am",
    "Bbmaj7/D",
    "C",
  ]);

  // The picker adds a bar to a chart, and a chart with repeats is changed where it's typed.
  await typeChords(frame, "| Dm7 | G7 |");
  await frame.locator("#type").press("Enter");
  await frame.getByRole("button", { name: "C", exact: true }).press("Enter");
  await expect(cells).toHaveText(["Dm7", "G7", "C"]);
  await expect(frame.locator("#progression")).toHaveValue("| Dm7 | G7 | C |");
  await press("Next chord");
  await typeChords(frame, "|: Dm7 | G7 :| C |");
  await frame.locator("#type").press("Enter");
  await expect(frame.locator("#progression")).toBeHidden();
  await cells.nth(2).press("Enter");
  await expect(frame.locator("#progression")).toBeVisible();
});

// ---- As jam tracks (Improv Jam Tracks was merged into it, 10 December 2026) --------------------------

test("chord play-along shows the scale for each chord on a keyboard while it plays, and takes a vamp through the keys, showing each chord's scale, or a new random key each time", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  const sandbox = sandboxFrame(page);
  await frame.locator("#show").selectOption("scale-keyboard");
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#scale-view lab-keyboard")).toBeVisible();
  await expect(
    frame.locator("#scale-view lab-keyboard .lab-key.hint").first(),
  ).toBeVisible();
  await expect(
    frame.locator("#scale-view lab-keyboard .lab-key.active"),
  ).not.toHaveCount(0);
  await frame.locator("lab-play-button button").press("Enter");

  // A vamp through the keys.
  await frame.locator("#examples").selectOption("Cm7 F7");
  await expect(frame.locator("#progression")).toHaveValue("Cm7 F7");
  await openDetails(frame, "#advanced");
  await frame.locator("#keys").selectOption("5");
  await frame.locator("#show").selectOption("scale-keyboard");
  await expect(frame.locator("#scale-line")).toHaveText(
    "C dorian: C D E♭ F G A B♭",
  );
  // The keys are marked on the next frame after the scale line (showScale), so wait for them.
  await expect
    .poll(() => frame.locator("#scale-view lab-keyboard .lab-key.hint").count())
    .toBeGreaterThanOrEqual(7);
  // By keyboard: the frame grows as the keyboard appears, and a click can miss (see docs/gotchas/testing.md).
  await frame.locator("#pentatonic").press("Space");
  await expect(frame.locator("#pentatonic")).toBeChecked();
  await expect(frame.locator("#scale-line")).toHaveText(
    "C minor pentatonic: C E♭ F G B♭",
  );
  await frame.locator("#pentatonic").press("Space");
  await expect(frame.locator("#pentatonic")).not.toBeChecked();
  await frame.locator("lab-tempo input[type=range]").fill("240");
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#current")).toHaveText("Cm7", { timeout: 6_000 });
  await expect(frame.locator("#scale-line")).toHaveText(
    "C dorian: C D E♭ F G A B♭",
  );
  await expect(frame.locator("#current")).toHaveText("F7", { timeout: 6_000 });
  await expect(frame.locator("#scale-line")).toHaveText(
    "F mixolydian: F G A B♭ C D E♭",
  );
  // The second time around is up a 4th: F minor.
  await expect(frame.locator("#current")).toHaveText("Fm7", {
    timeout: 6_000,
  });
  await expect(frame.locator("#scale-line")).toHaveText(
    "F dorian: F G A♭ B♭ C D E♭",
  );
  await frame.locator("#show").selectOption("scale-fretboard");
  await expect(
    frame.locator("#scale-view lab-fretboard .lab-fret.active"),
  ).not.toHaveCount(0);
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#current")).toHaveText("–");

  // A random key each time: never the same key twice in a row, starting in the written key.
  await frame.locator("#keys").selectOption("random");
  const shifts = (await sandbox.evaluate(
    "Array.from({ length: 40 }, (_, i) => keyShift(i * 2, 0))",
  )) as number[];
  expect(shifts[0]).toBe(0);
  for (let i = 1; i < shifts.length; i++)
    expect(shifts[i]).not.toBe(shifts[i - 1]);
  expect(new Set(shifts).size).toBeGreaterThan(4);
});

// ---- The chord shapes (Chord Voicing Lab until 12 December 2026) ------------------------------------

// The shapes on through ?settings= ({"shapes":"guitar"}), the way Voicing Lab's old address now redirects.
test("with the chord shapes on, the first screen shows Play without scrolling, with Advanced closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(
    "/templates/chord-play-along?settings=eyJzaGFwZXMiOiJndWl0YXIifQ",
  );
  const frame = toolFrame(page);
  const primary = frame.locator("lab-play-button button");
  await expect(primary).toBeVisible({ timeout: 15_000 });
  await expect(primary).toBeInViewport({ ratio: 1 });
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
});

// The shape follows the band.
test("the chord shapes mark only the shape, and follow the chord the band plays", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await frame.locator("#show").selectOption("guitar");
  await expect(frame.locator("#shape-card")).toBeVisible();
  const play = frame.locator("lab-play-button button");
  // Only the shape's frets are marked, with the finger that holds each: nothing on the other frets.
  await expect(
    frame.locator("#shape-view lab-fretboard .lab-fret.active"),
  ).not.toHaveCount(0);
  await expect(
    frame.locator(
      "#shape-view lab-fretboard .lab-fret:not(.active) span:not(:empty)",
    ),
  ).toHaveCount(0);
  await expect(
    frame.locator("#shape-view lab-fretboard .lab-fret.active:not(.open) span"),
  ).toHaveText(["1", "2", "3"]);
  await expect(async () => {
    if (!(await sandboxFrame(page).evaluate("lab.clock.running")))
      await play.click();
    await expect(play).toHaveAttribute("data-playing", "true", {
      timeout: 1_500,
    });
  }).toPass();
  await expect(frame.locator(".shape-chip.playing")).toHaveCount(1, {
    timeout: 6_000,
  });
  // The shape shown is the chord sounding (after the count-in).
  await expect
    .poll(async () => [
      await frame.locator("#shape-name").textContent(),
      await frame.locator(".shape-chip.playing strong").textContent(),
      await frame.locator("#current").textContent(),
    ])
    .toEqual([
      expect.stringMatching(/^(C|G|Am|F)$/),
      expect.stringMatching(/^(C|G|Am|F)$/),
      expect.stringMatching(/^(C|G|Am|F)$/),
    ]);
  const [name, card] = [
    await frame.locator("#shape-name").textContent(),
    await frame.locator(".shape-chip.playing strong").textContent(),
  ];
  expect(name).toBe(card);
  await play.click();
  await expect(play).toHaveAttribute("data-playing", "false");
  await expect(frame.locator(".shape-chip.playing")).toHaveCount(0);
});

test("the chord shapes are off by default, on from Show, and an arrow's shape stays while the band plays", async ({
  page,
}) => {
  const frame = await openPlayAlong(page);
  await expect(frame.locator("#shape-card")).toBeHidden();
  await frame.locator("#show").selectOption("guitar");
  await expect(frame.locator("#shape-card")).toBeVisible();
  // The default C G Am F: one card a chord.
  await expect(frame.locator(".shape-chip strong")).toHaveText([
    "C",
    "G",
    "Am",
    "F",
  ]);
  await frame.locator(".shape-chip").nth(1).press("Enter");
  await frame.locator("#shape-next").press("Enter");
  const picked = await frame.locator(".shape-chip .shape").nth(1).textContent();
  await expect(frame.locator("#shape-which")).toHaveText(/^2 of \d+$/);
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator(".shape-chip.playing")).toHaveCount(1, {
    timeout: 6_000,
  });
  await expect(frame.locator(".shape-chip .shape").nth(1)).toHaveText(picked!);
  await frame.locator("lab-play-button button").press("Enter");
  await noErrors(page);
});

test("Chord Voicing Lab's old address opens it with the shapes on, as Voicing Lab did", async ({
  page,
}) => {
  // Where /practice/chord-voicings-guitar-ukulele-piano now redirects (firebase.json).
  await page.goto(
    `/practice/chord-progression-play-along?settings=${settingsParam({ shapes: "guitar", progression: "Dm7 G7 Cmaj7 A7", bpm: 70 })}`,
  );
  const frame = toolFrame(page);
  await expect(frame.locator("#shape-card")).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator(".shape-chip strong")).toHaveText([
    "Dm7",
    "G7",
    "Cmaj7",
    "A7",
  ]);
  await expect(frame.locator("#shape-movement")).toContainText(
    "semitones in total",
  );
});

test("the chord shapes follow the key when it goes through the keys", async ({
  page,
}) => {
  await page.goto(
    `/practice/chord-progression-play-along?settings=${settingsParam({ shapes: "keyboard", progression: "C", keys: "5", bpm: 240 })}`,
  );
  const frame = toolFrame(page);
  await expect(frame.locator(".shape-chip strong")).toHaveText(["C"], {
    timeout: 20_000,
  });
  await frame.locator("lab-play-button button").press("Enter");
  // Up a 4th each time: after the first pass the band, and the shape, are in F.
  await expect(frame.locator("#shape-name")).toHaveText("F", {
    timeout: 15_000,
  });
  await frame.locator("lab-play-button button").press("Enter");
});

test("random progressions: a new progression every few times through, the same length, back to the written one on Stop; Ready-made shows the one picked", async ({
  page,
}) => {
  await page.goto(
    `/practice/chord-progression-play-along?settings=${settingsParam({ progression: "C G", bpm: 280, switch: true, switchEvery: "2" })}`,
  );
  const frame = toolFrame(page);
  const cells = frame.locator("#grid .cell");
  await expect(cells).toHaveText(["C", "G"], { timeout: 20_000 });
  const sandbox = sandboxFrame(page);
  await openDetails(frame, "#advanced");
  await expect(frame.locator("#switch")).toBeChecked();
  await expect(frame.locator("#switchEvery")).toHaveValue("2");
  await frame.locator("lab-play-button button").press("Enter");
  // Twice through C G (4 bars), then the second progression of the run, shown in the chart.
  await expect
    .poll(() => sandbox.evaluate("runProgressions.length"), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(2);
  const second = (await sandbox.evaluate("runProgressions[1].text")) as string;
  await expect(cells).toHaveText(second.split(" | "), { timeout: 10_000 });
  await expect(frame.locator("#bar")).toContainText(" · in ");
  await frame.locator("lab-play-button button").press("Enter");
  await expect(cells).toHaveText(["C", "G"]);

  // Ready-made keeps the progression picked; one typed is "Your own chords".
  await frame.locator("#examples").selectOption({ label: "12-bar blues in A" });
  await expect(frame.locator("#examples")).toHaveValue(
    "A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7",
  );
  await typeChords(frame, "C F");
  await expect(frame.locator("#examples")).toHaveValue("");
  await expect(frame.locator("#examples option:checked")).toHaveText(
    "Your own chords",
  );
});

// UX research of 7 December 2026 (ux-research/RANKED.md, section A).
test("a tempo typed into chord-progression-play-along is still there after a reload", async ({
  page,
}) => {
  await page.goto("/practice/chord-progression-play-along");
  const number = toolFrame(page).locator("lab-tempo .lab-tempo-number").first();
  await expect(number).toBeVisible();
  await expect(number).not.toHaveValue("97");
  await number.fill("97");
  await number.press("Enter");
  await expect(number).toHaveValue("97");
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(
    toolFrame(page).locator("lab-tempo .lab-tempo-number").first(),
  ).toHaveValue("97");
});
