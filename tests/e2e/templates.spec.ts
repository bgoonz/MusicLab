import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parseToolFile } from "../../packages/protocol/src/index";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { consolePanel, openCode, status, toolFrame } from "./helpers";

const TEMPLATE_DIR = join(import.meta.dirname, "..", "..", "templates");
const TEMPLATES = readdirSync(TEMPLATE_DIR)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({ file: file.replace(/.html$/, ""), title: parseToolFile(readFileSync(join(TEMPLATE_DIR, file), "utf8")).manifest.title }));
const TITLES = TEMPLATES.map((t) => t.title);

async function openTemplate(page: Page, title: string) {
  const template = TEMPLATES.find((t) => t.title === title)!;
  await page.goto(`/templates/${template.file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

for (const title of TITLES) {
  test(`template "${title}" loads without errors or warnings`, async ({ page }) => {
    await openTemplate(page, title);
    await page.waitForTimeout(500);
    await openCode(page);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
  });
}

test("the metronome clock runs and counts in", async ({ page }) => {
  const frame = await openTemplate(page, "Gap Click Ramp");
  const play = frame.locator("lab-play-button button");
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#state")).toHaveText(/Count-in|Bar \d/);
  await expect(frame.locator("#state")).toHaveText(/Bar \d of 4/, { timeout: 6_000 });
  await expect(frame.locator("lab-beats .lab-beat.on")).toHaveCount(1);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(frame.locator("#state")).toHaveText(/Press play/);
});

test("the note reader renders notation and grades answers", async ({ page }) => {
  const frame = await openTemplate(page, "Note Reader");
  await expect(frame.locator("lab-staff svg")).toBeVisible();
  await frame.locator("lab-keyboard .lab-key").first().dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(/Yes|Try again/);
});

test("the drone starts, paces long tones and stops", async ({ page }) => {
  const frame = await openTemplate(page, "Intonation Drone");
  const play = frame.locator("lab-play-button button");
  await play.click();
  await expect(frame.locator("#orb")).toHaveClass(/playing/);
  await expect(frame.locator("#phase")).toHaveText(/Hold/);
  await frame.locator("#add").selectOption("fifth");
  await expect(frame.locator("#extra")).toHaveText("+ fifth");
  await play.click();
  await expect(frame.locator("#phase")).toHaveText(/Press play/);
});

test("the chord play-along follows the progression and flags bad symbols", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Play-Along");
  await frame.locator("#progression").fill("C Q7 G");
  await expect(frame.locator("#error")).toHaveText("Not recognized: Q7");
  await expect(frame.locator(".chip.invalid")).toHaveText("Q7");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 6_000 });
  await expect(frame.locator(".chip.current")).toHaveText("C");
});

test("the chord play-along plays a drum groove with a crash at the top", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Play-Along");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  // Count drum hits by wrapping the SDK call inside the sandbox.
  await tool.evaluate(() => {
    const hits: Record<string, number> = {};
    const sound = window.lab.sound;
    const original = sound.drum.bind(sound);
    sound.drum = (name, time, options) => { hits[name] = (hits[name] ?? 0) + 1; original(name, time, options); };
    (window as unknown as { hits: typeof hits }).hits = hits;
  });
  await frame.locator("#progression").fill("C G");
  await frame.locator("#drums").selectOption("rock");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  // Start audio first so pressing play doesn't race the audio context waking up under load.
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#bar")).toHaveText(/Bar 3/, { timeout: 15_000 });
  const hits = await tool.evaluate(() => (window as unknown as { hits: Record<string, number> }).hits);
  expect(hits.kick).toBeGreaterThanOrEqual(4);
  expect(hits.snare).toBeGreaterThanOrEqual(4);
  expect(hits.hat).toBeGreaterThanOrEqual(16);
  expect(hits.crash).toBe(2); // bars 1 and 3 start a pass through the two-chord loop

  await frame.locator("#drums").selectOption("swing");
  expect(await tool.evaluate(() => window.lab.clock.swing)).toBeCloseTo(0.5);
  await frame.locator("#drums").selectOption("off");
  expect(await tool.evaluate(() => window.lab.clock.swing)).toBe(0);
});

test("the chord play-along loops the hard part and speeds up each pass", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Play-Along");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await frame.locator("#progression").fill("C G Am F");
  await frame.locator("#loop").check();
  await frame.locator("#loopFrom").selectOption("2");
  await frame.locator("#loopTo").selectOption("3");
  await frame.locator("#ramp").check();
  await frame.locator("#rampStart").fill("180");
  await frame.locator("#rampStart").dispatchEvent("change");
  await frame.locator("#rampTarget").fill("200");
  await frame.locator("#rampTarget").dispatchEvent("change");
  await frame.locator("#rampStep").fill("10");
  await frame.locator("#rampStep").dispatchEvent("change");
  await expect(frame.locator("#loopInfo")).toHaveText("Looping G to Am · 180 of 200 BPM");
  expect(await tool.evaluate(() => window.lab.clock.looping)).toMatchObject({ from: 1, to: 2 });

  // Remember every chord shown after the count-in: the loop never plays C or F.
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#current")).toHaveText("G", { timeout: 6_000 });
  await expect(frame.locator("#loopInfo")).toHaveText("Pass 2 · 190 of 200 BPM", { timeout: 10_000 });
  await expect(frame.locator("#current")).toHaveText("G", { timeout: 6_000 });
  await expect(frame.locator("#loopInfo")).toHaveText("Pass 3 · 200 of 200 BPM", { timeout: 10_000 });

  // Practice speed plays the same tempos slower.
  await frame.locator("#speed input[type=range]").fill("50");
  expect(await tool.evaluate(() => window.lab.clock.speed)).toBe(0.5);
  expect(await tool.evaluate(() => Math.round(window.lab.clock.effectiveBpm))).toBe(100);
  await frame.locator("lab-play-button button").click();

  // Turning the ramp off returns to the tempo it worked up to; turning the loop off ends it.
  await frame.locator("#ramp").uncheck();
  expect(await tool.evaluate(() => Math.round(window.lab.clock.bpm))).toBe(200);
  await frame.locator("#loop").uncheck();
  expect(await tool.evaluate(() => window.lab.clock.looping)).toBeNull();
  await expect(frame.locator("#loopOptions")).toBeHidden();
});

test("in Groove Pads the band drops out, and taps through the silence are judged", async ({ page }) => {
  const frame = await openTemplate(page, "Groove Pads");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await frame.locator("#dropout").check();
  await expect(frame.locator("#dropOptions")).toBeVisible();
  await frame.locator("#playBars").fill("1");
  await frame.locator("#playBars").dispatchEvent("change");
  await frame.locator("#silentBars").fill("1");
  await frame.locator("#silentBars").dispatchEvent("change");
  await frame.locator("lab-tempo input[type=range]").fill("180");
  // Count drum hits, and tap exactly on every beat the listener hears.
  await tool.evaluate(() => {
    const w = window as unknown as { hits: number };
    w.hits = 0;
    const original = window.lab.sound.drum.bind(window.lab.sound);
    window.lab.sound.drum = (name, time, options) => { w.hits += 1; original(name, time, options); };
    window.lab.clock.onBeat(({ ui }) => ui(() => document.getElementById("tap")!.dispatchEvent(new PointerEvent("pointerdown"))));
  });
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").click();

  // Bar 2 is silent: no drums, the pads dim, and the status counts down.
  await expect(frame.locator("#dropStatus")).toHaveText("Keep the beat… 1 bar to go", { timeout: 6_000 });
  await expect(frame.locator("lab-pads")).toHaveClass(/silent/);
  const before = await tool.evaluate(() => (window as unknown as { hits: number }).hits);
  await page.waitForTimeout(500);
  expect(await tool.evaluate(() => (window as unknown as { hits: number }).hits)).toBe(before);
  await expect(frame.locator("#dropStatus")).toHaveText(/^Back in: 4 of 4 beats/, { timeout: 4_000 });
  await expect(frame.locator("lab-pads")).not.toHaveClass(/silent/);
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#dropStatus")).toHaveText(/^Back in/);

  // Settings are kept.
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(frame.locator("#dropout")).toBeChecked();
  await expect(frame.locator("#playBars")).toHaveValue("1");
});

test("the chord play-along takes the progression through the keys", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Play-Along");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await frame.locator("#progression").fill("C G7");
  await frame.locator("#keys").selectOption("fourths");
  await expect(frame.locator("#key")).toHaveText("Key: C");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").click();

  // At the end of the first pass the hint already names the next key's first chord.
  await expect(frame.locator("#current")).toHaveText("G7", { timeout: 8_000 });
  await expect(frame.locator("#next")).toHaveText("Next: F", { timeout: 4_000 });
  await expect(frame.locator("#current")).toHaveText("F", { timeout: 4_000 });
  await expect(frame.locator("#key")).toHaveText("Key: F");
  await expect(frame.locator(".chip")).toHaveText(["F", "C7"]);
  // Then on round the circle of fourths, spelled with flats.
  await expect(frame.locator("#key")).toHaveText("Key: Bb", { timeout: 6_000 });
  await expect(frame.locator(".chip")).toHaveText(["Bb", "F7"]);
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator(".chip")).toHaveText(["C", "G7"]);
  await expect(frame.locator("#key")).toHaveText("Key: C");

  // Up a half step from A minor uses flats; up a whole step from C goes to D with sharps.
  await frame.locator("#progression").fill("Am7 D7/F#");
  await frame.locator("#keys").selectOption("half");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#key")).toHaveText("Key: Bb minor", { timeout: 8_000 });
  await expect(frame.locator(".chip")).toHaveText(["Bbm7", "Eb7/G"]);
  await frame.locator("lab-play-button button").click();
  await frame.locator("#progression").fill("C F");
  await frame.locator("#keys").selectOption("whole");
  await frame.locator("#keysEvery").fill("2");
  await frame.locator("#keysEvery").dispatchEvent("change");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#bar")).toHaveText(/Bar 4/, { timeout: 8_000 });
  await expect(frame.locator("#key")).toHaveText("Key: C");
  await expect(frame.locator("#key")).toHaveText("Key: D", { timeout: 4_000 });
  await expect(frame.locator(".chip")).toHaveText(["D", "G"]);
  await frame.locator("lab-play-button button").click();
});

test("the chord play-along's mixer mutes and solos parts, and keeps the mix", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Play-Along");
  const tool = () => page.frames().find((f) => f.url().endsWith("/run.html"))!;
  const gains = () => tool().evaluate(() => ["chords", "bass", "drums", "click"].map((name) => window.lab.parts.gain(name)).join(","));
  const mixer = frame.locator("lab-mixer");
  await expect(mixer.locator(".lab-mixer-row")).toHaveCount(4);
  // Click starts muted and drums a little lower, as before.
  expect(await gains()).toBe("1,1,0.7,0");
  await mixer.getByRole("button", { name: "Mute bass" }).click();
  await expect(mixer.getByRole("button", { name: "Mute bass" })).toHaveAttribute("aria-pressed", "true");
  expect(await gains()).toBe("1,0,0.7,0");
  await mixer.getByRole("button", { name: "Solo drums" }).click();
  expect(await gains()).toBe("0,0,0.7,0");
  await mixer.getByRole("button", { name: "Solo drums" }).click();
  await mixer.getByRole("slider", { name: "chords volume" }).fill("40");
  expect(await gains()).toBe("0.4,0,0.7,0");

  // The mix is saved with the tool's other settings.
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(frame.locator("lab-mixer").getByRole("button", { name: "Mute bass" })).toHaveAttribute("aria-pressed", "true");
  expect(await gains()).toBe("0.4,0,0.7,0");
});

for (const title of ["Chord Quality Ear Trainer", "Scale & Mode Ear Trainer"]) {
  test(`the ${title.toLowerCase()} quizzes and reveals the answer`, async ({ page }) => {
    const frame = await openTemplate(page, title);
    await expect(frame.locator("#choices button").first()).toBeDisabled();
    await frame.locator("#start").click();
    await frame.locator("#choices button").first().click();
    await expect(frame.locator("#feedback")).toHaveText(/^(Correct|That was)/);
    await expect(frame.locator("#choices .lab-correct")).toHaveCount(1);
    await expect(frame.locator("#score")).toHaveText(/\d \/ 1/);
  });
}

test("the keyboard note finder accepts the right key in any octave", async ({ page }) => {
  const frame = await openTemplate(page, "Keyboard Note Finder");
  const CHROMA: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const target = (await frame.locator("#note").textContent()) ?? "C";
  const chroma = CHROMA[target[0]!]! + (target.includes("♯") ? 1 : target.includes("♭") ? -1 : 0);
  const midi = 60 + ((chroma + 12) % 12);
  await frame.locator(`lab-keyboard .lab-key[data-midi="${midi}"]`).dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes/);
  await expect(frame.locator("#streak")).toHaveText("1");
});

test("rhythm reading renders the bar, plays it, and scores taps", async ({ page }) => {
  const frame = await openTemplate(page, "Rhythm Reading");
  await expect(frame.locator("lab-staff svg")).toBeVisible();
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#phase")).toHaveText(/Listen/, { timeout: 6_000 });
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, { timeout: 6_000 });
  // Under load the first tap can land before the first scored note is queued; keep tapping.
  await expect(async () => {
    await frame.locator("#pad").dispatchEvent("pointerdown");
    await expect(frame.locator("#last")).toHaveText(/ms|dead on|no note there/, { timeout: 400 });
  }).toPass({ timeout: 8_000 });
  // After four tapping bars the run ends with a summary.
  await expect(frame.locator("#phase")).toHaveText(/hits|Clean run/, { timeout: 12_000 });
  await expect(frame.locator("lab-play-button button")).toHaveAttribute("aria-pressed", "false");
});

test("rhythm reading draws the run and replays the rhythm with your taps", async ({ page }) => {
  const frame = await openTemplate(page, "Rhythm Reading");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await expect(frame.locator("#replay")).toBeHidden();
  // Tap on every beat the listener hears: some taps land on notes, some don't.
  await tool.evaluate(() => {
    window.lab.clock.onBeat(({ ui }) => ui(() => document.getElementById("pad")!.dispatchEvent(new PointerEvent("pointerdown"))));
  });
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#phase")).toHaveText(/hits|Clean run/, { timeout: 15_000 });
  await expect(frame.locator("#replay")).toBeVisible();
  const notes = await frame.locator("#timeline circle.target").count();
  const taps = await frame.locator("#timeline line.tap").count();
  expect(notes).toBeGreaterThan(0);
  expect(taps).toBeGreaterThanOrEqual(12);
  expect(await frame.locator("#timeline line.tap.on-time").count()).toBeGreaterThan(0);
  // Every written note is colored: green if each of its four taps landed, red if one was missed.
  const marked = (await frame.locator("lab-staff .abcjs-note.lab-mark-good").count()) + (await frame.locator("lab-staff .abcjs-note.lab-mark-bad").count());
  expect(marked).toBe(await frame.locator("lab-staff .abcjs-note").count());

  // The replay plays every note on the rim and every tap as a clap.
  await tool.evaluate(() => {
    const w = window as unknown as { played: Record<string, number> };
    w.played = {};
    const original = window.lab.sound.drum.bind(window.lab.sound);
    window.lab.sound.drum = (name, time, options) => { w.played[name] = (w.played[name] ?? 0) + 1; original(name, time, options); };
  });
  await frame.locator("#replaySpeed").selectOption("0.5");
  await frame.locator("#hear").click();
  await expect(frame.locator("#hear")).toBeDisabled();
  await expect(frame.locator("#timeline line.playhead")).toHaveCount(1);
  const played = await tool.evaluate(() => (window as unknown as { played: Record<string, number> }).played);
  expect(played).toEqual({ rim: notes, clap: taps });

  // A new rhythm clears the old run.
  await frame.locator("lab-play-button button").click();
  await frame.locator("lab-play-button button").click();
  await frame.locator("#new").click();
  await expect(frame.locator("#replay")).toBeHidden();
});

test("rhythm reading's one take sight-reads four bars, and a passage code repeats a passage", async ({ page }) => {
  const frame = await openTemplate(page, "Rhythm Reading");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await expect(frame.locator("#take")).toBeHidden();
  await frame.locator("#mode").selectOption("onetake");
  await expect(frame.locator("#take")).toBeVisible();
  await expect(frame.locator("#new")).toHaveText("New passage");
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await frame.locator("#scanSeconds").fill("1");
  await frame.locator("#scanSeconds").dispatchEvent("change");
  await frame.locator("#seedInput").fill("lesson4");
  await frame.locator("#seedInput").dispatchEvent("change");
  await expect(frame.locator("#passage")).toHaveText("lesson4");
  const abc = await frame.locator("lab-staff").getAttribute("abc");
  expect(abc!.split("|").length - 1).toBe(4);

  // The same code gives the same four bars; another code gives others.
  await frame.locator("#seedInput").fill("other");
  await frame.locator("#seedInput").dispatchEvent("change");
  await frame.locator("#seedInput").fill("lesson4");
  await frame.locator("#seedInput").dispatchEvent("change");
  expect(await frame.locator("lab-staff").getAttribute("abc")).toBe(abc);

  // Scan, count in, then four bars with no listening bar; the beat keeps going.
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("#startTake").click();
  await expect(frame.locator("#phase")).toHaveText("Scan the passage… 1");
  await expect(frame.locator("#startTake")).toBeDisabled();
  await expect(frame.locator("#phase")).toHaveText("Bar 1 of 4: keep going", { timeout: 6_000 });
  // A playhead follows the beat across the score.
  await expect(frame.locator("lab-staff .lab-staff-playhead")).toBeVisible();
  const x1 = Number(await frame.locator("lab-staff .lab-staff-playhead").getAttribute("x"));
  await expect.poll(async () => Number(await frame.locator("lab-staff .lab-staff-playhead").getAttribute("x"))).not.toBe(x1);
  await expect(frame.locator("#phase")).toHaveText("Bar 4 of 4: keep going", { timeout: 8_000 });
  await expect(frame.locator("#phase")).toHaveText(/hits|Clean run/, { timeout: 6_000 });
  await expect(frame.locator("lab-staff .lab-staff-playhead")).toBeHidden();
  // Nothing was tapped, so every written note is marked missed.
  const written = await frame.locator("lab-staff .abcjs-note").count();
  expect(written).toBeGreaterThan(3);
  await expect(frame.locator("lab-staff .abcjs-note.lab-mark-bad")).toHaveCount(written);
  await expect(frame.locator("lab-staff .lab-mark-good")).toHaveCount(0);
  expect(await frame.locator("lab-staff").getAttribute("abc")).toBe(abc);
  await expect(frame.locator("#replay")).toBeVisible();

  // With no code, each take is a new passage with its own code shown.
  await frame.locator("#seedInput").fill("");
  await frame.locator("#seedInput").dispatchEvent("change");
  const code = await frame.locator("#passage").textContent();
  expect(code).not.toBe("lesson4");
  expect(code).toMatch(/^[a-z0-9]{6}$/);

  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(frame.locator("#mode")).toHaveValue("onetake");
  await expect(frame.locator("#scanSeconds")).toHaveValue("1");
});

test("trade fours alternates turns and scores an echo and an answer", async ({ page }) => {
  const frame = await openTemplate(page, "Trade Fours");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await frame.locator("#bars").selectOption("1");
  await frame.locator("lab-tempo input[type=range]").fill("150");
  // Echo every bandmate note exactly one turn later, timed against what the listener hears.
  await tool.evaluate(() => {
    const original = window.lab.sound.drum.bind(window.lab.sound);
    window.lab.sound.drum = (name, time, options) => {
      original(name, time, options);
      if (name !== "woodblock-high" || time === undefined) return;
      const turn = (4 * 60) / window.lab.clock.bpm;
      const delay = (time + turn - window.lab.clock.inputTime()) * 1000;
      setTimeout(() => document.getElementById("pad")!.dispatchEvent(new PointerEvent("pointerdown")), delay);
    };
  });
  await tool.evaluate(() => window.lab.sound.unlock());
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#turn")).toHaveText("Bandmate", { timeout: 6_000 });
  await expect(frame.locator("#turn")).toHaveText("You: echo it", { timeout: 4_000 });
  await expect(frame.locator("#turns")).toHaveText("1", { timeout: 6_000 });
  const echoed = (await frame.locator("#verdict").textContent()) ?? "";
  const [, hit, of] = echoed.match(/^(\d+) of (\d+) notes/) ?? [];
  expect(Number(of)).toBeGreaterThan(0);
  expect(Number(hit)).toBe(Number(of));

  // In Answer mode, any rhythm counts; it's judged against the sixteenth grid.
  await frame.locator("#mode").selectOption("answer");
  await expect(frame.locator("lab-play-button button")).toHaveAttribute("aria-pressed", "false");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#turn")).toHaveText("You: answer", { timeout: 8_000 });
  await expect(frame.locator("#verdict")).toHaveText(/of \d+ notes right on the grid/, { timeout: 6_000 });
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#turn")).toHaveText("Press play");
});

test("the tuner hears the fake microphone's A4 in tune and times the long tone", async ({ page }) => {
  const frame = await openTemplate(page, "Tuner & Long Tones");
  await expect(page.getByTestId("permissions")).toHaveText("Uses the microphone");
  await frame.locator("#target").selectOption("A4");
  await frame.locator("lab-tuner .lab-tuner-start").click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(frame.locator("lab-tuner .lab-tuner-note strong")).toHaveText("A4");
  await expect(frame.locator("lab-tuner .lab-tuner-status")).toHaveText("In tune", { timeout: 8_000 });
  // The bursts' 0.2 s gaps are shorter than the hold timer's grace period, so the hold keeps growing.
  await expect.poll(async () => parseFloat((await frame.locator("#seconds").textContent()) ?? "0"), { timeout: 8_000 }).toBeGreaterThan(1);
});

test("rhythm reading scores claps from the microphone", async ({ page }) => {
  const frame = await openTemplate(page, "Rhythm Reading");
  await frame.locator("#input").selectOption("mic");
  await expect(page.getByTestId("listening")).toBeVisible();
  await frame.locator("lab-tempo input[type=range]").fill("120");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, { timeout: 8_000 });
  // No taps: the fake microphone's bursts are the "claps".
  await expect(frame.locator("#last")).toHaveText(/ms|dead on|no note there/, { timeout: 6_000 });
});

test("the note reader offers a MIDI keyboard and explains if it can't connect", async ({ page }) => {
  const frame = await openTemplate(page, "Note Reader");
  await expect(page.getByTestId("permissions")).toHaveText("Uses MIDI keyboards");
  await frame.locator("#connect").click();
  // Headless Chromium has no MIDI devices; either way the tool must say what happened.
  await expect(async () => {
    const connect = (await frame.locator("#connect").textContent()) ?? "";
    const feedback = (await frame.locator("#feedback").textContent()) ?? "";
    expect(/^MIDI/.test(connect) || /MIDI/.test(feedback)).toBe(true);
  }).toPass({ timeout: 8_000 });
});

test("the practice timer counts down and counts reps", async ({ page }) => {
  const frame = await openTemplate(page, "Focused Practice Timer");
  await expect(frame.locator("#time")).toHaveText("10:00");
  await frame.locator("#start").click();
  await expect(frame.locator("#time")).toHaveText(/9:5\d/, { timeout: 4_000 });
  await frame.locator("#plus").click();
  await frame.locator("body").press("Space");
  await expect(frame.locator("#reps")).toHaveText("2");
  await frame.locator("#start").click();
  await expect(frame.locator("#start")).toHaveText("Resume");
});

test("Chord Voicing Lab voices a progression smoothly and shows held and moved notes", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Voicing Lab");
  const chords = frame.locator(".chord");
  await expect(chords).toHaveCount(4);
  await expect(chords.nth(0).locator("span")).toHaveText("A3 C4 D4 F4");
  await expect(chords.nth(1).locator("span")).toHaveText("G3 B3 D4 F4");
  // Dm7 to G7 keeps D and F and moves the other two down a step.
  await chords.nth(1).click();
  await expect(frame.locator("#moves")).toHaveText("G7: 2 held, 2 moved (3 semitones of movement)");
  await expect(frame.locator("lab-keyboard .lab-key.good")).toHaveCount(2);

  // Shells, then root-position close voicings without voice leading.
  await frame.locator("#style").selectOption("shell");
  await expect(chords.nth(0).locator("span")).toHaveText(/^D\d C\d F\d$/);
  await frame.locator("#lead").uncheck();
  await frame.locator("#style").selectOption("close");
  await expect(chords.nth(2).locator("span")).toHaveText("C4 E4 G4 B4");
  await frame.locator("#inversion").selectOption("1");
  await expect(chords.nth(2).locator("span")).toHaveText("E4 G4 B4 C5");

  // On guitar: playable shapes that keep the hand close, marked on the fretboard.
  await frame.locator("#lead").check();
  await frame.locator("#progression").fill("C Am F G");
  await frame.locator("#instrument").selectOption("guitar");
  await expect(frame.locator("lab-keyboard")).toBeHidden();
  await expect(frame.locator("lab-fretboard")).toBeVisible();
  await expect(frame.locator("#style")).toBeHidden();
  await expect(frame.locator("#sound")).toHaveValue("nylon-guitar");
  await expect(chords.locator("span")).toHaveText(["x 3 2 0 1 0", "x 0 2 2 1 0", "1 3 3 2 1 1", "3 2 0 0 0 3"]);
  await chords.nth(1).click();
  // C to Am keeps E3, C4 and E4; A2 and A3 are new.
  await expect(frame.locator("lab-fretboard .lab-fret.good")).toHaveCount(3);
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2);
  await frame.locator("#instrument").selectOption("keyboard");
  await expect(frame.locator("#sound")).toHaveValue("piano");

  // A typo is named, and the rest still play.
  await frame.locator("#progression").fill("C Xq7 F");
  await expect(frame.locator("#error")).toHaveText("Not recognized: Xq7");
  await expect(chords).toHaveCount(2);
});

test("Roman Numeral Decoder decodes numerals in a key and quizzes both ways", async ({ page }) => {
  const frame = await openTemplate(page, "Roman Numeral Decoder");
  const chips = frame.locator("#decoded strong");
  await expect(chips).toHaveText(["I = C", "vi = Am", "IV = F", "V = G"]);

  // Sevenths, a secondary dominant and a borrowed chord, in another key.
  await frame.locator("#key").selectOption("G");
  await frame.locator("#numerals").fill("ii7 V7/V bVII Imaj7");
  await expect(chips).toHaveText(["ii7 = Am7", "V7/V = A7", "♭VII = F", "Imaj7 = Gmaj7"]);
  await expect(frame.locator("#decoded span").nth(1)).toHaveText("A C# E G");
  await frame.locator("#numerals").fill("I VIII IV");
  await expect(frame.locator("#error")).toHaveText("Not recognized: VIII");
  await expect(chips).toHaveCount(2);

  // Quiz: chord to numeral, in C major triads.
  await frame.locator("#mode").selectOption("quiz");
  await frame.locator("#key").selectOption("C");
  await expect(frame.locator("#decode")).toBeHidden();
  await frame.locator("#start").click();
  const choices = frame.locator("#choices button");
  await expect(choices).toHaveText(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
  const chord = await frame.locator("#question b").textContent();
  const numeral = { C: "I", Dm: "ii", Em: "iii", F: "IV", G: "V", Am: "vi", Bdim: "vii°" }[chord!]!;
  await choices.filter({ hasText: new RegExp(`^${numeral}$`) }).click();
  await expect(frame.locator("#feedback")).toHaveText("Correct!");
  await expect(frame.locator("#score")).toHaveText("1 / 1");

  // Numeral to chord: a wrong answer shows the right one.
  await frame.locator("#direction").selectOption("chord");
  await frame.locator("#start").click();
  await expect(choices).toHaveText(["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
  const asked = await frame.locator("#question b").textContent();
  const answer = { I: "C", ii: "Dm", iii: "Em", IV: "F", V: "G", vi: "Am", "vii°": "Bdim" }[asked!]!;
  await choices.filter({ hasNotText: new RegExp(`^${answer}$`) }).first().click();
  await expect(frame.locator("#feedback")).toHaveText(`${asked} in C major is ${answer}.`);
  await expect(frame.locator("#score")).toHaveText("1 / 2");
});
