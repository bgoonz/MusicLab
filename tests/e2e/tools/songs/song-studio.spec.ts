import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "../../helpers";

/** Tick or untick a box in the tool by keyboard: a click just after a scroll can miss the tool (docs/gotchas/testing.md). */
async function setTick(box: Locator, on: boolean) {
  if ((await box.isChecked()) !== on) await box.press("Space");
  await expect(box).toBeChecked({ checked: on });
}

// Song Studio (docs/plans/song-studio.md, song-studio-3.md): open a song, get its chords bar by bar as it
// plays, its key, tempo and sections, then a lead sheet and a score. One page, with the tool's own Play
// (the app's player is tucked away); Stems, Fix timing and Save are screens that take the page's
// place and give it back. The recording is the chord test set's 30-second strummed song.

const FIXTURES = new URL("../../../fixtures/chords/", import.meta.url);

// A press on Open opens the file chooser at once. Intercepting it keeps headless Chromium from cancelling it.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

/** The tool's own, read inside its frame. */
declare const score: { timeOf(tick: number): number };
declare const perBeat: () => number;
declare const heardAt: (at: number) => number;

const song = (name = "01-strum-pop-c.mp3") => ({
  name,
  mimeType: "audio/mpeg",
  buffer: readFileSync(fileURLToPath(new URL(name, FIXTURES))),
});

/** A tune on its own as a WAV: no chords to find, as when someone hums or plays a melody. */
function tune(): Buffer {
  const rate = 22_050;
  const beat = 0.5;
  const line = [
    [60, 1], [62, 1], [64, 1], [65, 1], [67, 2], [67, 2], [69, 1], [69, 1], [69, 1], [69, 1], [67, 4],
    [65, 1], [65, 1], [65, 1], [65, 1], [64, 2], [64, 2], [62, 1], [62, 1], [62, 1], [62, 1], [60, 4],
  ] as const;
  const beats = line.reduce((sum, [, b]) => sum + b, 0);
  const out = new Float32Array(Math.round((beats * beat + 1) * rate));
  let at = 0.4;
  for (const [midi, b] of line) {
    const length = b * beat * 0.92;
    const hz = 440 * 2 ** ((midi + 12 - 69) / 12);
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate;
      const fade = Math.min(1, t / 0.01, (length - t) / 0.04);
      const x = 2 * Math.PI * hz * t;
      out[Math.round(at * rate) + i]! +=
        0.35 * fade * Math.exp(-t * 0.8) * (Math.sin(x) + 0.4 * Math.sin(2 * x) + 0.2 * Math.sin(3 * x));
    }
    at += b * beat;
  }
  return wav(out, rate);
}

test("one press opens a song; it is written down by itself, and saved as a PDF", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const chooser = page.waitForEvent("filechooser");
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await (await chooser).setFiles(song());

  // The chords come first, then the notes, with nothing else to press.
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  const answer = JSON.parse(
    readFileSync(fileURLToPath(new URL("01-strum-pop-c.json", FIXTURES)), "utf8"),
  ) as { bpm: number; bars: number };
  await expect(frame.locator("#key")).toHaveText("C major");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm} BPM`);
  await expect(frame.locator("#progression")).toContainText("Main progression: C");

  // One surface: the app's own player takes no room, and the tool's Play is the only one.
  await expect(page.getByTestId("media-panel")).toBeHidden();
  await expect(frame.locator("#play button")).toBeVisible();

  // Audio in, full score out: the score is on the page by itself, with nothing pressed.
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  // A lone strummed guitar (nothing under D2) is worked out as one instrument.
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  // The chords, a bar a box. A press on a bar goes there.
  await frame.getByRole("button", { name: "Chords" }).press("Enter");
  const bars = frame.locator("#grid .bar");
  await expect(bars.first()).toHaveAttribute("aria-label", "Bar 1: C");
  expect(await bars.count()).toBeGreaterThan(12);
  await bars.nth(4).press("Enter");
  await expect(bars.nth(4)).toHaveAttribute("aria-current", "true");
  await expect(frame.locator("#time-now")).not.toHaveText("0:00");

  // Loop two bars from the one that is playing, then the whole song again.
  await frame.getByLabel("Loop").selectOption("2");
  await expect(frame.locator("#grid .bar.in-loop")).toHaveCount(2);
  await expect(bars.nth(4)).toHaveClass(/in-loop/);
  await expect(frame.locator("#wave-loop")).toBeVisible();
  await frame.getByLabel("Loop").selectOption("off");
  await expect(frame.locator("#grid .bar.in-loop")).toHaveCount(0);
  await expect(frame.locator("#wave-loop")).toBeHidden();

  // Another key: the chords and the key's name follow, and back.
  await frame.getByLabel("Key").selectOption("2");
  await expect(frame.locator("#key")).toHaveText("D major");
  await expect(bars.first()).toHaveAttribute("aria-label", "Bar 1: D");
  await frame.getByLabel("Key").selectOption("0");
  await expect(frame.locator("#key")).toHaveText("C major");
  // Fix timing takes the page's place on a press, and keeps the written song under it to show each fix.
  // A press fixes the tempo, and back.
  await frame.getByRole("button", { name: "Fix timing" }).press("Enter");
  await expect(frame.getByRole("button", { name: "Fix timing" })).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#view")).toBeHidden();
  await expect(bars.first()).toBeVisible();
  await frame.getByRole("button", { name: "Double tempo" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm * 2} BPM`);
  await frame.getByRole("button", { name: "Half tempo" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm} BPM`);
  await frame.getByLabel("Beats in a bar").selectOption("3/4");
  await expect(frame.locator("#meter")).toHaveText("3/4");
  await frame.getByRole("button", { name: "As heard" }).press("Enter");
  await expect(frame.locator("#meter")).toHaveText("4/4");

  // A loop stays a loop, and says so, when a timing fix moves the bars under it.
  await bars.nth(4).press("Enter");
  await frame.getByLabel("Loop").selectOption("4");
  await expect(frame.locator("#grid .bar.in-loop")).not.toHaveCount(0);
  await page.waitForTimeout(1_000);
  await frame.getByRole("button", { name: "Double tempo" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm * 2} BPM`);
  // Past the moment the Loop choice reads the player again.
  await page.waitForTimeout(1_500);
  await expect(frame.getByLabel("Loop")).toHaveValue("4");
  await expect(frame.locator("#grid .bar.in-loop")).not.toHaveCount(0);
  await frame.getByRole("button", { name: "As heard" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm} BPM`);
  await page.waitForTimeout(1_500);
  await expect(frame.getByLabel("Loop")).toHaveValue("4");
  await frame.getByLabel("Loop").selectOption("off");
  await expect(frame.locator("#grid .bar.in-loop")).toHaveCount(0);
  await frame.getByRole("button", { name: "Fix timing" }).press("Enter");
  await expect(frame.getByRole("button", { name: "Double tempo" })).toBeHidden();
  await expect(frame.locator("#view")).toBeVisible();

  // The lead sheet, as it prints.
  await frame.getByRole("button", { name: "Lead sheet" }).press("Enter");
  const sheet = frame.locator("#page");
  await expect(sheet).toHaveAttribute("alt", /lead sheet, page 1/);
  await expect.poll(() => sheet.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(500);

  // Save takes the page's place on a press, and each choice saves at once. The chord chart, as a PDF.
  await frame.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(frame.locator("#page")).toBeHidden();
  const saved = async (button: string) => {
    await frame.getByRole("button", { name: button }).press("Enter");
    const download = page.waitForEvent("download");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).press("Enter");
    const file = await download;
    return { name: file.suggestedFilename(), bytes: readFileSync((await file.path())!) };
  };
  const chart = await saved("Chord chart, PDF");
  expect(chart.name).toMatch(/chords\.pdf$/);
  expect(chart.bytes.subarray(0, 5).toString()).toBe("%PDF-");
  await expect(frame.getByRole("button", { name: "MusicXML" })).toBeEnabled();
  await expect(frame.getByRole("button", { name: "MIDI, as written" })).toBeEnabled();
  // The full score prints from its sheet, drawn out of sight while Save is up: a real page, not an empty one.
  const printed = await saved("Full score, PDF");
  expect(printed.name).toMatch(/score\.pdf$/);
  expect(printed.bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(printed.bytes.length).toBeGreaterThan(20_000);
  await expect(frame.locator("#save-status")).toHaveText(/^Saved .*score\.pdf\.$/);
  await expect(frame.getByRole("button", { name: "Full score, PDF" })).toBeVisible();

  // Back gives the page back. The score, with its own notes to hear.
  await frame.getByRole("button", { name: "Back", exact: true }).press("Enter");

  await expect(frame.getByRole("button", { name: "Full score, PDF" })).toBeHidden();
  await frame.getByRole("button", { name: "Full score", exact: true }).press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  // On the score Play plays what is written until the musician says The recording (Bryan, 20 December).
  await expect(frame.locator('#source [data-source="written"]')).toHaveAttribute("aria-pressed", "true");
  await expect(frame.getByRole("button", { name: "What is written" })).toBeVisible();

  // Every player control is one press away in Settings, and goes away again.
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByRole("button", { name: "Show every player control" }).press("Enter");
  await expect(page.getByTestId("media-panel")).toBeVisible();
  await expect(page.getByTestId("media-panel").getByRole("button", { name: "Mark A" })).toBeVisible();
  await frame.getByRole("button", { name: "Show every player control" }).press("Enter");
  await expect(page.getByTestId("media-panel")).toBeHidden();
});

// The timing a musician fixed is the song's own: it is there when the song is opened again.
test("sixths, added ninths and diminished sevenths are named, and Simple chords takes them off", async ({ page }) => {
  // Bryan, 19 December 2026: a take that opens on Gm6 came out as Gm. The recording is a clean electric
  // guitar: Gm6, Cm(add9), D7, Ebmaj7, Cm6 and F#dim7 (tests/fixtures/chords/13-strum-minor-sixths).
  test.setTimeout(240_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song("13-strum-minor-sixths.mp3"));
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await expect(frame.locator("#key")).toHaveText("G minor");
  await expect(frame.locator("#tempo")).toHaveText("120 BPM");

  await frame.getByRole("button", { name: "Chords", exact: true }).click();
  const bars = frame.locator("#grid .bar .chords");
  const first = async (count: number) =>
    (await bars.evaluateAll((list) => list.map((bar) => bar.textContent?.trim() ?? ""))).slice(0, count);
  // The first ten bars as played, then (after the one bar of Cm6, whose sixth is voiced too high to be
  // sure of) F♯dim7: F♯, not G♭, in G minor.
  await expect
    .poll(() => first(10))
    .toEqual(["Gm6", "Gm6", "Cm(add9)", "Cm(add9)", "D7", "D7", "Gm6", "Gm6", "E♭maj7", "E♭maj7"]);
  expect((await first(16)).slice(11)).toEqual(["D7", "F♯dim7", "D7", "Gm6", "Gm6"]);

  // A jazz chart's signs, and the plain chords under them.
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#chord-style").selectOption("jazz");
  await expect.poll(() => first(4)).toEqual(["G-6", "G-6", "C-(add9)", "C-(add9)"]);
  await expect.poll(async () => (await first(13))[12]).toBe("F♯°7");
  await frame.locator("#chord-style").selectOption({ index: 0 });
  await setTick(frame.locator("#simple"), true);
  await expect.poll(() => first(16)).toEqual([
    "Gm", "Gm", "Cm", "Cm", "D", "D", "Gm", "Gm", "E♭", "E♭", "Cm", "D", "F♯dim", "D", "Gm", "Gm",
  ]);
  await setTick(frame.locator("#simple"), false);

  // The lead sheet and the MusicXML carry the same names.
  await frame.getByRole("button", { name: "Lead sheet", exact: true }).click();
  await expect(frame.locator("#lead-view img").first()).toHaveAttribute("alt", /Gm6 Cm\(add9\) D7 Gm6 Ebmaj7 Cm\d D7 F#dim7/, {
    timeout: 30_000,
  });
});

test("one instrument, separated: written whole on two staves, its empty parts named, and Play on the lead sheet plays the chart", async ({
  page,
}) => {
  // Bryan, 19 December 2026: one guitar came back from the separation as "bass" (its low strings) and
  // "other", and the score was a line picked out of each: stray notes. And Play on the lead sheet played
  // the recording, not the page.
  test.setTimeout(300_000);
  const recording = song("13-strum-minor-sixths.mp3");
  const rate = 22_050;
  const seconds = 67;
  const quiet = new Float32Array(seconds * rate);
  const half = (hz: number) =>
    Float32Array.from({ length: seconds * rate }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / rate));
  const parts = {
    vocals: quiet,
    drums: quiet,
    bass: half(98),
    other: half(294),
  };
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  await page.evaluate(
    async ({ files, size }) => {
      const root = await navigator.storage.getDirectory();
      const all = await root.getDirectoryHandle("stems", { create: true });
      for (const length of [65, 66, 67, 68]) {
        const dir = await all.getDirectoryHandle(`file_13-strum-minor-sixths.mp3_${size}_${length}`, { create: true });
        for (const [name, base64] of Object.entries(files)) {
          const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
          const writer = await (await dir.getFileHandle(name, { create: true })).createWritable();
          await writer.write(new Blob([bytes], { type: "audio/wav" }));
          await writer.close();
        }
      }
    },
    {
      size: recording.buffer.length,
      files: Object.fromEntries(
        (["vocals", "drums", "bass", "other"] as const).map((name) => [name, wav(parts[name], rate).toString("base64")]),
      ),
    },
  );
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page
    .getByTestId("media-panel-file")
    .setInputFiles(recording);
  await expect(frame.locator("#status")).toContainText("Written down as one instrument", { timeout: 240_000 });

  // The full score opens by itself: everything heard, on two staves, with the chords over it.
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  // It can still be written as a band, on the page itself, and put back.
  await frame.locator("#layout").selectOption("band");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Bass.");
  await frame.locator("#layout").selectOption("auto");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  // Stems says what the separation found: nothing sung, no drums, and (four parts) why the guitar is in two.
  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter");
  await expect(frame.locator("#one-note")).toContainText("No drums and no voice were heard");
  const part = (stem: string) => frame.locator(`.track[data-stem="${stem}"]`);
  await expect(part("vocals")).toContainText("Nothing heard");
  await expect(part("drums")).toContainText("Nothing heard");
  await expect(frame.getByRole("button", { name: "Solo vocals" })).toBeDisabled();
  await expect(frame.getByRole("button", { name: "Solo bass" })).toBeEnabled();
  await expect(part("other")).toContainText("guitars, keys and the rest");
  await expect(part("other").locator(".nothing")).toBeHidden();
  await frame.getByRole("button", { name: "Back", exact: true }).press("Enter");

  // The lead sheet: Play plays what is on it, and the recording stays still.
  await frame.getByRole("button", { name: "Lead sheet", exact: true }).press("Enter");
  await expect(frame.locator("#lead-view img").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator('#source [data-source="written"]')).toHaveAttribute("aria-pressed", "true");
  const player = page.locator('[data-testid="media-panel"] video');
  const paused = () => player.evaluate((video: HTMLVideoElement) => video.paused);
  const playing = () => frame.locator("#play").evaluate((button) => (button as unknown as { playing: boolean }).playing);
  // Stopped while its sounds still load, it stays stopped.
  await frame.locator("#play").evaluate(() => {
    const { sound } = (window as unknown as { lab: { sound: { load: (...names: string[]) => Promise<unknown> } } }).lab;
    const load = sound.load;
    sound.load = async (...names) => {
      sound.load = load;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return load(...names);
    };
  });
  await frame.locator("#play button").press("Enter");
  await expect.poll(playing).toBe(true);
  await frame.locator("#play button").press("Enter");
  await expect.poll(playing).toBe(false);

  await page.waitForTimeout(2500);
  expect(await playing()).toBe(false);
  await frame.locator("#play button").press("Enter");
  await expect.poll(playing).toBe(true);
  await expect(frame.locator("#transport")).toHaveClass(/written/);
  expect(await paused()).toBe(true);
  await frame.locator("#play button").press("Enter");
  await expect.poll(playing).toBe(false);

  // The recording is one press away, and then Play plays it.
  await frame.getByRole("button", { name: "The recording" }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Play now plays the recording.");
  await expect(frame.locator("#transport")).not.toHaveClass(/written/);
  await frame.locator("#play button").press("Enter");
  await expect.poll(paused).toBe(false);
  await frame.locator("#play button").press("Enter");
  await expect.poll(paused).toBe(true);

  // Settings: three named groups, and the two staves by the names they have on the page.
  await frame.locator("#advanced summary").press("Enter");
  // Only a page played from the notes service has a fourth.
  await expect(frame.locator("#advanced h3:visible")).toHaveText(["The page", "Chords", "Staves in the score"]);
  await expect(frame.locator("#melody-name")).toHaveText("Upper staff");
  await expect(frame.locator("#bass-name")).toHaveText("Lower staff");
});

test("a lone strummed guitar, worked out: one instrument on two staves, strums tied, and the lead sheet plays only chords", async ({
  page,
}) => {
  // Bryan, 20 December 2026: Written as left on "Work it out" writes a recording of one chordal instrument
  // with nothing under D2 as one instrument, each strum written and notes ringing as long as they were heard.
  test.setTimeout(300_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song("13-strum-minor-sixths.mp3"));
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await expect(frame.locator("#layout")).toHaveValue("auto");

  await frame.getByRole("button", { name: "Full score", exact: true }).press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");
  await expect(frame.locator("#strums-choice")).toBeVisible();
  await expect(frame.locator("#strums")).toHaveValue("each");
  await expect(frame.locator('#source [data-source="written"]')).toHaveAttribute("aria-pressed", "true");
  // A note held under others is tied: read from the MusicXML the Save screen gives.
  await frame.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await frame.getByRole("button", { name: "MusicXML" }).press("Enter");
  const download = page.waitForEvent("download");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).press("Enter");
  const xml = readFileSync((await (await download).path())!, "utf8");
  expect(xml).toContain('<tie type="start"/>');
  await frame.getByRole("button", { name: "Back", exact: true }).press("Enter");

  // The lead sheet: Play on What is written starts, and schedules no tune notes.
  await frame.getByRole("button", { name: "Lead sheet", exact: true }).press("Enter");
  await expect(frame.locator("#lead-view img").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator('#source [data-source="written"]')).toHaveAttribute("aria-pressed", "true");
  await frame.locator("#play").evaluate(() => {
    const w = window as unknown as { notesScheduled: number; lab: { sound: { note?: (...a: unknown[]) => unknown } } };
    w.notesScheduled = 0;
    const note = w.lab.sound.note;
    if (typeof note === "function")
      w.lab.sound.note = (...args) => {
        w.notesScheduled++;
        return note.apply(w.lab.sound, args);
      };
  });
  await frame.locator("#play button").press("Enter");
  await expect
    .poll(() => frame.locator("#play").evaluate((button) => (button as unknown as { playing: boolean }).playing))
    .toBe(true);
  await page.waitForTimeout(1500);
  expect(await frame.locator("#play").evaluate(() => (window as unknown as { notesScheduled: number }).notesScheduled)).toBe(0);
  await frame.locator("#play button").press("Enter");
});

test("MuScriptor on this computer (a development build): the instruments named, each on its own staff, nothing separated", async ({
  page,
}) => {
  // Bryan, 20 December 2026: Song Studio to use MuScriptor, the best on the band benchmark with the instruments
  // named (tests/bench/band/README.md). Development builds only, switched on in the browser, and the model on
  // this computer (here a stand-in for services/transcription/local_server.py).
  test.setTimeout(300_000);
  await page.addInitScript(() => localStorage.setItem("practice-lab:local-parts", "1"));
  const asked: { url: string; wav: boolean }[] = [];
  let down = false;
  const beat = 0.5;
  const at = (i: number) => 0.5 + i * beat;
  const answer = {
    notes: [
      ...Array.from({ length: 16 }, (_, i) => ({ midi: 72 + (i % 5), time: at(i), duration: 0.4, instrument: "flutes" })),
      ...Array.from({ length: 16 }, (_, i) => ({ midi: 36 + (i % 3) * 7, time: at(i), duration: 0.45, instrument: "electric_bass" })),
      ...Array.from({ length: 16 }, (_, i) => [60, 64, 67].map((midi) => ({ midi, time: at(i), duration: 0.45, instrument: "acoustic_piano" }))).flat(),
    ],
    drums: Array.from({ length: 16 }, (_, i) => ({ drum: i % 2 ? "snare" : "kick", time: at(i), strength: 1 })),
    beats: Array.from({ length: 16 }, (_, i) => at(i)),
    downbeats: Array.from({ length: 4 }, (_, i) => at(i * 4)),
    meter: 4,
  };
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "content-type" };
  await page.route("http://127.0.0.1:8790/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (down) return route.abort("connectionrefused");
    if (request.url().endsWith("/health")) return route.fulfill({ json: { ok: true }, headers: cors });
    asked.push({ url: request.url(), wav: (request.postDataBuffer() ?? Buffer.alloc(0)).subarray(0, 4).toString() === "RIFF" });
    return route.fulfill({ json: answer, headers: cors });
  });

  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  // Asked first which instruments are playing; not sure: the usual way.
  await frame.getByRole("dialog", { name: "What's playing in this song?" }).getByRole("button", { name: "Not sure: the usual way" }).press("Enter");
  await expect(frame.getByRole("dialog")).toBeHidden();
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  expect(asked).toEqual([]);

  // Settings: the instruments in the song. Ticked one by one; a band is written once two are named.
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.getByRole("heading", { name: "Instruments in the song" })).toBeVisible();
  const heardSet = frame.getByRole("region", { name: "Instruments in the song" });
  const tick = (name: string) => heardSet.getByRole("checkbox", { name, exact: true });
  for (const name of ["Piano", "Bass guitar", "Flute", "Drums"]) await setTick(tick(name), true);
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 60_000 });
  // A part for each instrument named, top to bottom tune, keys, bass, drums (20 December: the guitar and the
  // keys used to share one "Instruments" staff).
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Flute, Piano, Bass Guitar, Drums.");
  // The whole song went, as a WAV, with the instruments named in the list's order.
  const last = asked.at(-1)!;
  expect(last.wav).toBe(true);
  expect(new URL(last.url).searchParams.get("instruments")).toBe("acoustic_piano,electric_bass,drums,flutes");

  // The model not running: the page is written the usual way, and the page says why.
  down = true;
  await setTick(tick("Flute"), false);
  await expect(frame.locator("#status")).toContainText("MuScriptor isn't running on this computer", { timeout: 60_000 });
  await expect(frame.locator("#status")).toContainText("Written the usual way instead");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  // None ticked: Song Studio as it always was, nothing asked of the model.
  down = false;
  const before = asked.length;
  for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(tick(name), false);
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 60_000 });
  await expect(frame.locator("#status")).not.toContainText("MuScriptor");
  expect(asked.length).toBe(before);
});

/**
 * MuScriptor on this computer, stood in for: a bass, a piano and drums, whatever is sent. Returns each request's
 * address and how many channels its WAV had (a separated song's parts are a channel each).
 */
async function standInModel(page: import("@playwright/test").Page, count = 16, choices?: unknown, more: () => object = () => ({})) {
  await page.addInitScript(() => localStorage.setItem("practice-lab:local-parts", "1"));
  const asked: { url: string; channels: number }[] = [];
  const at = (i: number) => 0.5 + i * 0.5;
  const answer = {
    notes: [
      ...Array.from({ length: count }, (_, i) => ({ midi: 36 + (i % 3) * 7, time: at(i), duration: 0.45, instrument: "electric_bass" })),
      ...Array.from({ length: count }, (_, i) => [60, 64, 67].map((midi) => ({ midi, time: at(i), duration: 0.45, instrument: "acoustic_piano" }))).flat(),
    ],
    drums: Array.from({ length: count }, (_, i) => ({ drum: i % 2 ? "snare" : "kick", time: at(i), strength: 1 })),
    beats: Array.from({ length: count }, (_, i) => at(i)),
    downbeats: Array.from({ length: count / 4 }, (_, i) => at(i * 4)),
    meter: 4,
  };
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "content-type" };
  await page.route("http://127.0.0.1:8790/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = request.postDataBuffer() ?? Buffer.alloc(0);
    if (request.url().endsWith("/health")) return route.fulfill({ json: { ok: true, choices }, headers: cors });
    asked.push({ url: request.url(), channels: body.length > 24 ? body.readUInt16LE(22) : 0 });
    return route.fulfill({ json: { ...answer, ...more() }, headers: cors });
  });
  return asked;
}

// Bryan, 20 December 2026, by ear on his own song: the notes written after separating (the bass part with the bass
// named, the rest with the others) sound better than those from the whole song, as the eight test songs scored
// (tests/bench/band/README.md). One request, a channel per part; the drums from the drums part.
test("MuScriptor and a separated song: each part written with its own instruments, in one request", async ({ page }) => {
  test.setTimeout(300_000);
  const asked = await standInModel(page);
  const recording = song();
  const set = stems(43, true);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  await keepStems(page, recording, [42, 43, 44], Object.fromEntries(
    (["vocals", "drums", "bass", "other"] as const).map((name) => [name, wav(set[name], set.rate)]),
  ));
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(recording);
  await frame.getByRole("dialog", { name: "What's playing in this song?" }).getByRole("button", { name: "Not sure: the usual way" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  expect(asked).toEqual([]);

  // A bass and a guitar named: the bass part with the bass, the rest with the guitar, the drums part for the beat.
  await frame.locator("#advanced summary").press("Enter");
  const heardSet = frame.getByRole("region", { name: "Instruments in the song" });
  for (const name of ["Bass guitar", "Acoustic guitar"]) await setTick(heardSet.getByRole("checkbox", { name, exact: true }), true);
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 60_000 });
  expect(asked).toHaveLength(1);
  expect(new URL(asked[0]!.url).searchParams.get("takes")).toBe("electric_bass|acoustic_guitar|-");
  expect(asked[0]!.channels).toBe(3);
});

// Bryan, 30 December 2026: "if the guitar was loud in the recording at a certain point, it should be loud in the
// playback of the notes". The model gives no loudness; each note's is measured in its own separated part.
// The notes service hears beats and bar lines too: where its beats are the page's, its bar lines are taken (31 December 2026).
test("the bar lines the notes service hears are the page's; a song moved by hand before that stays where it was put", async ({ page }) => {
  test.setTimeout(300_000);
  let first = 0;
  await standInModel(page, 32, undefined, () => ({ downbeats: Array.from({ length: 7 }, (_, i) => 0.5 + (first + i * 4) * 0.5) }));
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const body = frame.locator("body");
  /** The beat of the recording (from 0) that bars start on, in fours. */
  const starts = async () => (((Math.round((Number(await body.evaluate("barTimes[2]")) - 0.5) / 0.5) % 4) + 4) % 4);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  const asks = frame.getByRole("dialog", { name: "What's playing in this song?" });
  for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(asks.getByRole("checkbox", { name, exact: true }), true);
  first = 2;
  await asks.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 200_000 });
  await expect(frame.locator("#meter")).toHaveText("4/4");
  expect(await starts()).toBe(2);
  // As the page read them itself, moved by two by hand and kept, before the service's bar lines had a say.
  await body.evaluate("fix = { ...fix, listened: false }; relayout()");
  const own = await starts();
  await body.evaluate("delete saved.songs[current].fix.listened; saved.songs[current].fix.shift = 2; recall(); relayout()");
  expect(await starts()).toBe((own + 2) % 4);
  // Moved now, from the service's.
  await body.evaluate("refit({ ...NO_FIX })");
  expect(await starts()).toBe(2);
  await body.evaluate("refit({ shift: 1 })");
  expect(await starts()).toBe(3);
  await body.evaluate("recall(); relayout()");
  expect(await starts()).toBe(3);
});

test("a separated song's notes play as loud as each part was, at each moment", async ({ page }) => {
  test.setTimeout(300_000);
  await standInModel(page);
  const recording = song();
  const set = stems(43, true);
  // The keys go down to a tenth halfway through the notes; the bass stays as it is.
  const half = Math.round(4.4 * set.rate);
  const keys = Float32Array.from(set.other, (x, i) => (i < half ? x : x * 0.1));
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  await keepStems(page, recording, [42, 43, 44], {
    vocals: wav(set.vocals, set.rate),
    drums: wav(set.drums, set.rate),
    bass: wav(set.bass, set.rate),
    other: wav(keys, set.rate),
  });
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(recording);
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 200_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 60_000 });

  await frame.locator("body").evaluate(() => {
    const w = window as unknown as {
      lab: { sound: { note: (...a: unknown[]) => void; drum: (...a: unknown[]) => void } };
      played: { on: string; loud?: number }[];
    };
    w.played = [];
    const { note, drum } = w.lab.sound;
    w.lab.sound.note = (...a) => {
      const how = a[3] as { instrument: string; velocity?: number };
      w.played.push({ on: how.instrument, loud: how.velocity });
      return note(...a);
    };
    w.lab.sound.drum = (...a) => {
      w.played.push({ on: "drums", loud: (a[2] as { velocity?: number }).velocity });
      return drum(...a);
    };
  });
  await frame.locator("#play button").press("Enter");
  const played = () =>
    frame.locator("body").evaluate(() => (window as unknown as { played: { on: string; loud?: number }[] }).played);
  await expect.poll(async () => (await played()).filter((n) => n.on === "electric-bass").length, { timeout: 60_000 }).toBeGreaterThan(14);
  const all = await played();
  const loud = (on: string) => all.filter((n) => n.on === on).map((n) => n.loud!);
  const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
  // Every note says how loud it is, the softest a tenth (written to a tenth of a percent, so a hair under).
  const odd = all.filter(({ loud }) => !(loud !== undefined && loud >= 0.099 && loud <= 1));
  expect(odd).toEqual([]);
  for (const on of ["piano", "electric-bass", "drums"]) expect(loud(on).length).toBeGreaterThan(0);
  const piano = loud("piano");
  // A tenth in the recording is about a fifth as played (balance() in song/score.ts), and the bass doesn't follow.
  expect(mean(piano.slice(-9)) / mean(piano.slice(0, 9))).toBeLessThan(0.45);
  const bass = loud("electric-bass");
  expect(mean(bass.slice(-3)) / mean(bass.slice(0, 3))).toBeGreaterThan(0.6);
  await frame.locator("#play button").press("Enter");
});

// Play on a band's page sounds as the band played it (31 December 2026; song/performance.ts).
test("a band's page plays each note when, and as long as, its own instrument played it", async ({ page }) => {
  test.setTimeout(300_000);
  // The bass and the piano on one pitch: the bass short and a little late, the piano long and on the beat.
  const at = (i: number) => 0.5 + i * 0.5;
  await standInModel(page, 16, undefined, () => ({
    notes: Array.from({ length: 16 }, (_, i) => [
      { midi: 60, time: at(i) + 0.04, duration: 0.12, instrument: "electric_bass" },
      ...[60, 64, 67].map((midi) => ({ midi, time: at(i), duration: 0.45, instrument: "acoustic_piano" })),
    ]).flat(),
  }));
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 200_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 60_000 });

  type Played = { on: string; seconds: number; time: number };
  await frame.locator("body").evaluate(() => {
    const w = window as unknown as { lab: { sound: { note: (...a: unknown[]) => void } }; played: Played[] };
    w.played = [];
    const { note } = w.lab.sound;
    w.lab.sound.note = (...a) => {
      w.played.push({ on: (a[3] as { instrument: string }).instrument, seconds: a[1] as number, time: a[2] as number });
      return note(...a);
    };
  });
  const played = () => frame.locator("body").evaluate(() => (window as unknown as { played: Played[] }).played);
  await frame.locator("#play button").press("Enter");
  await expect.poll(async () => (await played()).filter((n) => n.on === "electric-bass").length, { timeout: 60_000 }).toBeGreaterThan(5);
  const all = await played();
  await frame.locator("#play button").press("Enter");
  const bass = all.filter((n) => n.on === "electric-bass");
  const piano = all.filter((n) => n.on === "piano");
  for (const n of bass) expect(n.seconds).toBeCloseTo(0.12, 2);
  for (const n of piano) expect(n.seconds).toBeCloseTo(0.45, 2);
  /** How long after the piano's nearest chord each bass note comes. */
  const behind = (notes: Played[]) => {
    const chords = notes.filter((n) => n.on === "piano").map((n) => n.time);
    return notes
      .filter((n) => n.on === "electric-bass")
      .slice(1, 4)
      .map(({ time }) => time - chords.reduce((a, b) => (Math.abs(b - time) < Math.abs(a - time) ? b : a)));
  };
  for (const late of behind(all)) expect(late).toBeCloseTo(0.04, 2);

  // Settings: at one steady tempo, as the page is written.
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.getByRole("heading", { name: "Playing the score" })).toBeVisible();
  await frame.locator("#piano-play").selectOption("steady");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("body").evaluate(() => void ((window as unknown as { played: Played[] }).played = []));
  await frame.locator("#play button").press("Enter");
  await expect.poll(async () => (await played()).filter((n) => n.on === "electric-bass").length, { timeout: 60_000 }).toBeGreaterThan(3);
  const steady = await played();
  await frame.locator("#play button").press("Enter");
  // The two together, and the sixteenth the page has for the bass.
  for (const late of behind(steady)) expect(late).toBeCloseTo(0, 3);
  for (const n of steady.filter((n) => n.on === "electric-bass")) expect(n.seconds).toBeCloseTo(0.125, 3);
});

test("MuScriptor and a song separated after it was written: written again, once, from the parts", async ({ page }) => {
  test.setTimeout(300_000);
  const asked = await standInModel(page);
  const { offered } = await standInStems(page);

  // The template's own page: its Separate button sends the song with one press (the Workshop asks first).
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await frame.getByRole("dialog", { name: "What's playing in this song?" }).getByRole("button", { name: "Not sure: the usual way" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });

  // A band named: written by MuScriptor from the whole song, as a song not separated always is.
  await frame.locator("#advanced summary").press("Enter");
  const heardSet = frame.getByRole("region", { name: "Instruments in the song" });
  for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(heardSet.getByRole("checkbox", { name, exact: true }), true);
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 60_000 });
  await expect.poll(() => asked.length, { timeout: 30_000 }).toBe(1);
  expect(new URL(asked[0]!.url).searchParams.get("takes")).toBeNull();
  expect(asked[0]!.channels).toBe(1);

  // Separated with one press: written again, once, from the parts, a channel each with its own instruments.
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter");
  await frame.getByRole("button", { name: "Separate the instruments" }).press("Enter");
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => asked.length, { timeout: 120_000 }).toBe(2);
  const parts = new URL(asked[1]!.url).searchParams;
  expect(parts.get("instruments")).toBe("acoustic_piano,electric_bass,drums");
  expect(parts.get("takes")).toBe("electric_bass|acoustic_piano|drums");
  expect(asked[1]!.channels).toBe(3);
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 60_000 });
  // Nothing asked a third time.
  await page.waitForTimeout(2000);
  expect(asked).toHaveLength(2);
});

// Bryan, 30 December 2026: Auto is the best model for each part, and Settings may choose another. Only a developer's
// computer offers any (services/transcription/part_models.py).
test("A model for each part: Auto first, another chosen in Settings, remembered, and one that failed is said", async ({ page }) => {
  test.setTimeout(300_000);
  const two = (part: string, a: string, b: string) => ({
    part,
    options: [{ id: a.toLowerCase(), name: a, about: `${a} is steady` }, { id: b.toLowerCase(), name: b, about: `${b} is exact` }],
  });
  let fellBack: object[] = [];
  const asked = await standInModel(page, 16, [two("keys", "Dettato", "Transkun"), two("bass", "MuScriptor", "Tsumugi")], () => ({ fellBack }));
  const { offered } = await standInStems(page);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 200_000 });

  // Separated: the six parts, everything on Auto.
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter");
  await frame.getByRole("button", { name: "Separate the instruments" }).press("Enter");
  await expect.poll(() => asked.length, { timeout: 120_000 }).toBe(2);
  const sent = (i: number) => new URL(asked[i]!.url).searchParams;
  expect(sent(1).get("parts")).toBe("bass|vocals|guitar|piano|rest|drums");
  expect(sent(1).get("models")).toBeNull();
  expect(asked[1]!.channels).toBe(6);
  await expect(frame.locator("#status")).toContainText("Written down, each instrument named", { timeout: 60_000 });

  // Another for the keys: written again at once, what it is good at beside it, and a failure said in the status.
  await frame.locator("#advanced summary").press("Enter");
  const set = frame.getByRole("region", { name: "Who writes each part" });
  const keys = set.getByRole("combobox", { name: "Piano and keys" });
  await expect(keys.locator("option")).toHaveText(["Auto (Dettato)", "Transkun"]);
  await expect(set).toContainText("Dettato is steady");
  fellBack = [{ part: "keys", wanted: "Transkun" }];
  await keys.selectOption("transkun");
  await expect(set).toContainText("Transkun is exact");
  await expect.poll(() => asked.length, { timeout: 60_000 }).toBe(3);
  expect(sent(2).get("models")).toBe("keys:transkun");
  await expect(frame.locator("#status")).toContainText("Transkun couldn't write this part, so another model did: piano and keys.");

  // Remembered; Auto again asks for none.
  await page.reload();
  await expect(toolFrame(page).locator("#model-keys")).toHaveValue("transkun", { timeout: 60_000 });
  await expect(toolFrame(page).locator("#model-bass")).toHaveValue("auto");
});

test("MuScriptor on this computer: asked the instruments as the song opens, a staff each, one's clef pressed to see and hear it alone", async ({
  page,
}) => {
  // Bryan, 20 December 2026: naming the instruments makes the notes far more accurate, so the song asks for
  // them as it opens; Settings' staves are the instruments; a staff tapped is shown and heard alone.
  test.setTimeout(300_000);
  await page.addInitScript(() => localStorage.setItem("practice-lab:local-parts", "1"));
  const asked: string[] = [];
  const beat = 0.5;
  const at = (i: number) => 0.5 + i * beat;
  const answer = {
    notes: [
      ...Array.from({ length: 16 }, (_, i) => ({ midi: 72 + (i % 5), time: at(i), duration: 0.4, instrument: "flutes" })),
      ...Array.from({ length: 16 }, (_, i) => ({ midi: 36 + (i % 3) * 7, time: at(i), duration: 0.45, instrument: "electric_bass" })),
      ...Array.from({ length: 16 }, (_, i) => [52, 55].map((midi) => ({ midi, time: at(i), duration: 0.45, instrument: "clean_electric_guitar" }))).flat(),
    ],
    drums: Array.from({ length: 16 }, (_, i) => ({ drum: i % 2 ? "snare" : "kick", time: at(i), strength: 1 })),
    beats: Array.from({ length: 16 }, (_, i) => at(i)),
    downbeats: Array.from({ length: 4 }, (_, i) => at(i * 4)),
    meter: 4,
  };
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "content-type" };
  await page.route("http://127.0.0.1:8790/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (request.url().endsWith("/health")) return route.fulfill({ json: { ok: true }, headers: cors });
    asked.push(new URL(request.url()).searchParams.get("instruments") ?? "");
    return route.fulfill({ json: answer, headers: cors });
  });

  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  await expect(ask).toBeVisible();
  // While it is asked, the notes wait for the answer.
  await expect(frame.locator("#status")).toContainText("Waiting for your answer", { timeout: 60_000 });
  for (const name of ["Electric guitar, clean", "Bass guitar", "Flute", "Drums"])
    await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(ask).toBeHidden();
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 120_000 });
  // Written once, from the answer.
  expect(asked).toEqual(["clean_electric_guitar,electric_bass,drums,flutes"]);
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Flute, Electric Guitar, Bass Guitar, Drums.");
  // The answer is Settings' list too.
  await frame.locator("#advanced summary").press("Enter");
  const heardSet = frame.getByRole("region", { name: "Instruments in the song" });
  await expect(heardSet.getByRole("checkbox", { name: "Flute", exact: true })).toBeChecked();
  await expect(heardSet.getByRole("checkbox", { name: "Piano", exact: true })).not.toBeChecked();

  // Staves in the score: one per instrument (no Melody or Bass of their own); one left out is not written.
  const staves = frame.locator("#named-staves");
  await expect(staves.getByRole("checkbox")).toHaveCount(3);
  await expect(frame.locator("#want-melody")).toBeHidden();
  // (Again if this song's saved settings arrive just after the press and tick it back.)
  await expect(async () => {
    await setTick(staves.getByRole("checkbox", { name: "Electric guitar, clean" }), false);
    await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Flute, Bass Guitar, Drums.", { timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  await setTick(staves.getByRole("checkbox", { name: "Electric guitar, clean" }), true);
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Flute, Electric Guitar, Bass Guitar, Drums.");

  // A clef for each staff (a named kit too), each a button.
  await expect(frame.locator("#sheet .lab-sheet-clefs button:not([aria-hidden])")).toHaveCount(4);
  // One pressed: its staff is shown alone, and heard alone (Play plays what is written on the score).
  await frame.getByRole("button", { name: "Show only Bass Guitar", exact: true }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Showing and playing the Bass Guitar alone. Press its clef again for every part.");
  await frame.getByRole("button", { name: "Show only Bass Guitar", exact: true }).press("Enter");
  await expect(frame.locator("#sheet")).not.toHaveAttribute("isolated", "");
  expect(asked).toHaveLength(1);

  // Played as written, each part is its own instrument and the drums are the kit (20 December: all of it
  // was the piano). What the score asks the app's sound for, from its first second.
  const played = await frame.locator("#sheet").evaluate(async (sheet: HTMLElement & { play(): Promise<unknown>; stop(): void }) => {
    type Sound = { note(...a: unknown[]): unknown; drum(...a: unknown[]): unknown };
    const sound = (window as unknown as { lab: { sound: Sound } }).lab.sound;
    const calls: string[] = [];
    const note = sound.note.bind(sound);
    const drum = sound.drum.bind(sound);
    sound.note = (...a: unknown[]) => {
      calls.push(String((a[3] as { instrument?: string } | undefined)?.instrument));
      return note(...a);
    };
    sound.drum = (...a: unknown[]) => {
      calls.push(`drum:${String(a[0])}`);
      return drum(...a);
    };
    void sheet.play();
    await new Promise((done) => setTimeout(done, 2500));
    sheet.stop();
    sound.note = note;
    sound.drum = drum;
    return [...new Set(calls)].sort();
  });
  expect(played).toEqual(expect.arrayContaining(["drum:kick", "drum:snare", "electric-bass", "electric-guitar", "flute"]));
  expect(played).not.toContain("piano");
});

test("every instrument chosen has a staff with its name, also when nothing was heard; those a model can't tell apart share one", async ({
  page,
}) => {
  // Bryan, 31 December 2026: "it should label all the instruments … if I selected seven instruments, I should see
  // seven staffs"; "if it groups other instruments together, so be it".
  test.setTimeout(300_000);
  await page.addInitScript(() => localStorage.setItem("practice-lab:local-parts", "1"));
  const at = (i: number) => 0.5 + i * 0.5;
  const line = (instrument: string, midi: number, count = 16) =>
    Array.from({ length: count }, (_, i) => ({ midi: midi + (i % 3) * 2, time: at(i), duration: 0.4, instrument }));
  const answer = {
    // The organ three notes, the trumpet none (its notes are among the strings'), the guitar none at all.
    notes: [...line("voice", 67), ...line("string_ensemble", 60), ...line("electric_bass", 36), ...line("organ", 55, 3), ...line("acoustic_piano", 48)],
    drums: Array.from({ length: 16 }, (_, i) => ({ drum: i % 2 ? "snare" : "kick", time: at(i), strength: 1 })),
    models: { lead: "Tsumugi", keys: "MuScriptor", guitar: "MuScriptor", bass: "Tsumugi", voice: "MuScriptor", drums: "MuScriptor" },
    beats: Array.from({ length: 16 }, (_, i) => at(i)),
    downbeats: Array.from({ length: 4 }, (_, i) => at(i * 4)),
    meter: 4,
  };
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "content-type" };
  await page.route("http://127.0.0.1:8790/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    return route.fulfill({ json: request.url().endsWith("/health") ? { ok: true } : answer, headers: cors });
  });
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  await expect(ask).toBeVisible();
  for (const name of ["Voice", "Strings", "Trumpet", "Electric guitar, clean", "Piano", "Organ", "Bass guitar", "Drums"])
    await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("but for those it couldn't tell apart, which share one", { timeout: 120_000 });
  await expect(frame.locator("#staves")).toHaveText(
    "Staves, top to bottom: Voice, Electric Guitar, Strings and Trumpet, Piano, Organ, Bass Guitar, Drums. Nothing was heard for: Electric Guitar. Press a clef to see and hear its staff alone, or a bar to go there.",
  );
  // Seven instruments' staves, the piano's and the organ's two each, every one with its name and its clef's button.
  const clefs = frame.locator("#sheet .lab-sheet-clefs button:not([aria-hidden])");
  await expect(clefs).toHaveCount(9);
  // The page beside the AI's box is narrow: a name over 14 letters is written short there, a shared staff's too.
  for (const name of ["Voice", "E. Gtr.", "Str., Tpt.", "Piano", "Organ", "Bass Guitar", "Drums"])
    await expect(frame.locator("#sheet svg text").filter({ hasText: name }).first()).toBeAttached();
  // A clef big enough for a finger where the staves leave room, and never over the next.
  const boxes = await clefs.evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ top, bottom, width }) => ({ top, bottom, width })));
  for (const [i, box] of boxes.entries()) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    if (i) expect(box.top).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1);
  }

  // A bar pressed on a staff: the recording goes there, and no staff is shown alone.
  const pressed = await frame.locator("#sheet").evaluate((sheet) => {
    const bars = [...sheet.querySelectorAll<SVGGElement>(".vf-measure")].filter((g) => g.id.startsWith("osmd-m2-") || g.id === "3");
    const box = bars[0]!.getBoundingClientRect();
    return new Promise<number>((done) => {
      sheet.addEventListener("bar", (event) => done((event as CustomEvent<{ bar: number }>).detail.bar), { once: true });
      sheet.querySelector("svg")!.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
    });
  });
  expect(pressed).toBe(3);
  await expect(frame.locator("#sheet")).not.toHaveAttribute("isolated", "");
});

test("MuScriptor on the app's service: free, a ticket from the Worker, the song as a job; a spent budget writes it the usual way", async ({
  page,
}) => {
  // Bryan, 20 December 2026: Kyutai's permission, so MuScriptor goes live on Modal, free for everyone up to a
  // monthly budget (services/transcription/app.py, apps/worker/src/song-studio/notes.ts). No developer switch here.
  skipWithoutWorker();
  test.setTimeout(300_000);
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers": "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: import("@playwright/test").Route, json: unknown, status = 200) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({ status, json, headers: cors });
  const offered = page.waitForRequest("**/free/offer*", { timeout: 30_000 }).catch(() => null);
  await page.route("**/free/offer*", (route) =>
    answer(route, { limit: 2, tiers: [], assists: { model: "x", effort: "medium", builds: 0 }, packs: [], notes: { perDay: 15 } }),
  );
  let refuse = false;
  const tickets: unknown[] = [];
  await page.route("**/free/notes/ticket", (route) => {
    if (route.request().method() === "POST") tickets.push(route.request().postDataJSON());
    return refuse
      ? answer(route, { error: "Writing each instrument apart is used up for everyone this month.", code: "notes_monthly" }, 429)
      : answer(route, { url: "https://notes.test/transcribe", token: "t.k", expires: 0 });
  });
  const beat = 0.5;
  const at = (i: number) => 0.5 + i * beat;
  const notes = {
    notes: [
      ...Array.from({ length: 16 }, (_, i) => ({ midi: 36 + (i % 3) * 7, time: at(i), duration: 0.45, instrument: "electric_bass" })),
      ...Array.from({ length: 16 }, (_, i) => [60, 64, 67].map((midi) => ({ midi, time: at(i), duration: 0.45, instrument: "acoustic_piano" }))).flat(),
    ],
    drums: Array.from({ length: 16 }, (_, i) => ({ drum: i % 2 ? "snare" : "kick", time: at(i), strength: 1 })),
    beats: Array.from({ length: 16 }, (_, i) => at(i)),
    downbeats: Array.from({ length: 4 }, (_, i) => at(i * 4)),
    meter: 4,
  };
  const sent: { method: string; url: string; auth?: string; wav?: boolean }[] = [];
  let asks = 0;
  await page.route("https://notes.test/**", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    sent.push({
      method: request.method(),
      url: request.url(),
      auth: request.headers()["authorization"],
      wav: (request.postDataBuffer() ?? Buffer.alloc(0)).subarray(0, 4).toString() === "RIFF",
    });
    if (request.method() === "POST") return answer(route, { job: "job-0123456789abcdefghij" }, 202);
    // Still working the first time it is asked.
    asks += 1;
    return asks < 2 ? answer(route, { pending: true }, 202) : answer(route, notes);
  });

  // Its own page: the service takes songs from nowhere else (the test after this one).
  await page.goto("/templates/song-studio");
  test.skip(!(await offered), NO_WORKER);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  await expect(ask).toContainText("Notes by MuScriptor (Kyutai, Mirelo).");
  await expect(ask).not.toContainText("Private test");
  // Ticked in the page itself: a click sent while the page is busy finding the chords can land after the test
  // looks (the Mac under load), though it lands.
  const tick = async (box: import("@playwright/test").Locator, on: boolean) => {
    await box.evaluate((el: HTMLInputElement, want) => {
      if (el.checked !== want) el.click();
    }, on);
    await expect(box).toBeChecked({ checked: on });
  };
  for (const name of ["Piano", "Bass guitar", "Drums"]) await tick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  // Waiting is never a blank page: the website's spinner beside what is happening, until it's done.
  await expect(frame.locator("#busy-spin")).toBeVisible();
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 120_000 });
  await expect(frame.locator("#busy-spin")).toBeHidden();
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Piano, Bass Guitar, Drums.");
  // Signed out: the ticket asked with this browser's id; the song sent once as a WAV with its ticket, then asked after.
  expect(tickets).toEqual([{ device: expect.any(String) }]);
  expect(sent[0]).toMatchObject({ method: "POST", auth: "Bearer t.k", wav: true });
  expect(sent[0]!.url).toBe("https://notes.test/transcribe?instruments=acoustic_piano%2Celectric_bass%2Cdrums");
  expect(sent.slice(1).map((s) => [s.method, s.url])).toEqual([
    ["GET", "https://notes.test/transcribe/job-0123456789abcdefghij"],
    ["GET", "https://notes.test/transcribe/job-0123456789abcdefghij"],
  ]);

  // The month's budget spent: said, and the song written the usual way.
  refuse = true;
  await frame.locator("#advanced summary").press("Enter");
  const heardSet = frame.getByRole("region", { name: "Instruments in the song" });
  await expect(heardSet).toContainText("Notes by MuScriptor (Kyutai, Mirelo).");
  await tick(heardSet.getByRole("checkbox", { name: "Drums", exact: true }), false);
  await expect(frame.locator("#status")).toContainText("used up for everyone this month", { timeout: 60_000 });
  await expect(frame.locator("#status")).toContainText("Written the usual way instead");
  expect(sent.filter((s) => s.method === "POST")).toHaveLength(1);

  // Opened another day: the answer is remembered, and still nothing is sent until they press.
  refuse = false;
  tickets.length = sent.length = asks = 0;
  await page.goto("/templates/song-studio");
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(ask.getByRole("checkbox", { name: "Piano", exact: true })).toBeChecked();
  await expect(ask.getByRole("checkbox", { name: "Drums", exact: true })).not.toBeChecked();
  // The beat and the chords are found on the device meanwhile.
  await expect(frame.locator("#status")).toContainText("Waiting for your answer", { timeout: 200_000 });
  expect([tickets, sent]).toEqual([[], []]);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 120_000 });
  expect(sent.filter((s) => s.method === "POST")).toHaveLength(1);
});

// Bryan, 31 December 2026: a piano playing alone is written by Dettato, after a press on the Piano page (NOTES_PIANO).
test("a piano alone on the app's service: nothing sent before the press, then the page is written from its notes", async ({ page }) => {
  skipWithoutWorker();
  test.setTimeout(200_000);
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers": "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: import("@playwright/test").Route, json: unknown, status = 200) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({ status, json, headers: cors });
  const offered = page.waitForRequest("**/free/offer*", { timeout: 30_000 }).catch(() => null);
  await page.route("**/free/offer*", (route) =>
    answer(route, {
      limit: 2,
      tiers: [],
      assists: { model: "x", effort: "medium", builds: 0 },
      packs: [],
      notes: { perDay: 15, piano: true },
    }),
  );
  let refuse = true;
  const tickets: unknown[] = [];
  await page.route("**/free/notes/ticket", (route) => {
    if (route.request().method() === "POST") tickets.push(route.request().postDataJSON());
    return refuse
      ? answer(route, { error: "Used up for everyone this month.", code: "notes_monthly" }, 429)
      : answer(route, { url: "https://notes.test/transcribe", token: "t.k", expires: 0 });
  });
  const sent: string[] = [];
  await page.route("https://notes.test/**", (route) => {
    const request = route.request();
    if (request.method() === "POST") sent.push(request.url());
    return request.method() === "POST"
      ? answer(route, { job: "job-0123456789abcdefghij" }, 202)
      : answer(route, {
          // A waltz: bass, chord, chord, with a tune over them; the bar lines are what the service heard.
          notes: Array.from({ length: 8 }, (_, bar) =>
            [
              [44, 0],
              [72 + (bar % 3), 0],
              ...[1, 2].flatMap((beat) => [60, 63, 68].map((midi) => [midi, beat])),
            ].map(([midi, beat]) => ({
              midi: midi!,
              time: 0.5 + bar * 1.5 + beat! / 2,
              duration: beat ? 0.4 : 0.48,
              instrument: "acoustic_piano",
            })),
          ).flat(),
          drums: [],
          beats: Array.from({ length: 24 }, (_, i) => 0.5 + i / 2),
          downbeats: Array.from({ length: 8 }, (_, bar) => 0.5 + bar * 1.5),
          meter: null,
        });
  });

  await page.goto("/templates/song-studio");
  test.skip(!(await offered), NO_WORKER);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await frame.getByRole("button", { name: "Not sure: the usual way" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 120_000 });
  const offer = frame.locator("#piano-offer");
  await expect(offer).toBeHidden();
  await frame.locator("#layout").selectOption("piano");
  await expect(offer).toContainText("Modal, the company whose computers it runs on, can hold a copy");
  expect([tickets, sent]).toEqual([[], []]);

  // No room: said, the page stays as it was written, and the press is still there.
  const press = offer.getByRole("button", { name: "Write it more accurately" });
  await press.press("Enter");
  await expect(frame.locator("#status")).toContainText("Used up for everyone this month. The piano is written the usual way instead.", {
    timeout: 60_000,
  });
  await expect(press).toBeEnabled();
  expect(sent).toEqual([]);

  refuse = false;
  await press.press("Enter");
  await expect(offer).toContainText("Notes by Dettato (kobimusic).", { timeout: 60_000 });
  await expect(press).toBeHidden();
  expect(tickets.at(-1)).toEqual({ piano: true, device: expect.any(String) });
  expect(sent).toEqual(["https://notes.test/transcribe?instruments=acoustic_piano&piano=1"]);
  // Settings now offers one steady tempo instead of the player's own.
  await expect(frame.locator("#piano-play")).toHaveValue("played");
  await expect(frame.locator("#set-piano")).not.toHaveAttribute("hidden", "");
  // The beat is the notes', with the bar lines the service heard.
  await expect(frame.locator("#facts")).toContainText("3/4");

  // Play sounds as it was played: each note at its own moment, for as long as it was held.
  type Played = { midi: number; seconds: number; time: number };
  await frame.locator("#sheet").evaluate(() => {
    type Note = (midi: number, seconds: number, time: number, ...rest: unknown[]) => unknown;
    const page = window as unknown as { lab: { sound: { note: Note } }; heardNotes: Played[] };
    const note = page.lab.sound.note.bind(page.lab.sound);
    page.heardNotes = [];
    page.lab.sound.note = (midi, seconds, time, ...rest) => {
      page.heardNotes.push({ midi, seconds, time });
      return note(midi, seconds, time, ...rest);
    };
  });
  const heardNotes = () =>
    frame.locator("#sheet").evaluate(() => (window as unknown as { heardNotes: Played[] }).heardNotes);
  await frame.getByRole("button", { name: "Play", exact: true }).press("Enter");
  await expect.poll(async () => (await heardNotes()).filter((n) => n.midi === 44).length, { timeout: 20_000 }).toBeGreaterThan(1);
  const played = await heardNotes();
  await frame.getByRole("button", { name: "Stop", exact: true }).press("Enter");
  const bass = played.filter((n) => n.midi === 44);
  expect(bass[1]!.time - bass[0]!.time).toBeCloseTo(1.5, 1);
  expect(bass[0]!.seconds).toBeGreaterThan(0.45);

  // Another page and back: kept, and nothing sent again.
  await frame.locator("#layout").selectOption("auto");
  await expect(offer).toBeHidden();
  await frame.locator("#layout").selectOption("piano");
  await expect(offer).toContainText("Notes by Dettato (kobimusic).");
  expect(sent).toHaveLength(1);
});

// Bryan, 31 December 2026: the full Auto mix, a model for each separated part (NOTES_PARTS, off until he has tried it). From
// the song to its finished score, with the service as it answers (services/transcription/test_door.py has its own side).
test("A model for each part on the app's service: six parts sent, all on the score; one that fails is written by MuScriptor, and said", async ({
  page,
}) => {
  skipWithoutWorker();
  test.setTimeout(300_000);
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers": "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: import("@playwright/test").Route, json: unknown, status = 200) =>
    route.fulfill(route.request().method() === "OPTIONS" ? { status: 204, headers: cors } : { status, json, headers: cors });
  const offered = page.waitForRequest("**/free/offer*", { timeout: 30_000 }).catch(() => null);
  await page.route("**/free/offer*", (route) =>
    answer(route, { limit: 2, tiers: [], assists: { model: "x", effort: "medium", builds: 0 }, packs: [], notes: { perDay: 15, parts: true } }),
  );
  await page.route("**/free/notes/ticket", (route) => answer(route, { url: "https://notes.test/transcribe", token: "t.k", expires: 0 }));

  // Each part's pitch says who wrote it: MuScriptor's are a semitone under.
  const CHANNELS = ["bass", "vocals", "guitar", "piano", "rest", "drums"];
  const WRITES = [
    ["keys", "piano", "acoustic_piano", 64],
    ["bass", "bass", "electric_bass", 40],
    ["guitar", "guitar", "clean_electric_guitar", 57],
    ["voice", "vocals", "voice", 72],
  ] as const;
  let failing: { part: string; wanted: string }[] = [];
  const sent: { query: URLSearchParams; heard: string[] }[] = [];
  await page.route("https://notes.test/**", (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      const { query, heard } = sent.at(-1)!;
      const named = query.get("instruments")!.split(",");
      const at = Array.from({ length: 16 }, (_, i) => 0.5 + i * 0.5);
      return answer(route, {
        notes: WRITES.filter(([, channel, name]) => heard.includes(channel) && named.includes(name)).flatMap(([part, , instrument, midi]) =>
          at.map((time) => ({ midi: midi - (failing.some((f) => f.part === part) ? 1 : 0), time, duration: 0.45, instrument })),
        ),
        drums: heard.includes("drums") ? at.map((time, i) => ({ drum: i % 2 ? "snare" : "kick", time, strength: 1 })) : [],
        beats: at,
        downbeats: at.filter((_, i) => i % 4 === 0),
        meter: 4,
        models: { keys: "Tsumugi", bass: "Tsumugi", guitar: "Dettato", voice: "MuScriptor, whole song", drums: "MuScriptor" },
        fellBack: failing,
      });
    }
    if (request.method() === "POST") {
      const body = request.postDataBuffer()!;
      const count = body.readUInt16LE(22);
      const loudest = Array<number>(count).fill(0);
      for (let i = 44, c = 0; i + 1 < body.length; i += 2, c = (c + 1) % count) loudest[c] = Math.max(loudest[c]!, Math.abs(body.readInt16LE(i)));
      sent.push({ query: new URL(request.url()).searchParams, heard: CHANNELS.filter((_, c) => count === 6 && loudest[c]! > 1000) });
    }
    return answer(route, { job: "job-0123456789abcdefghij" }, 202);
  });

  const recording = song();
  const set = sevenStems(43);
  await page.goto("/templates/song-studio");
  test.skip(!(await offered), NO_WORKER);
  await keepStems(page, recording, [42, 43, 44], Object.fromEntries(
    (["vocals", "drums", "bass", "other", "guitar", "piano", "rest"] as const).map((name) => [name, wav(set[name], set.rate)]),
  ));
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(recording);
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  await expect(ask).toContainText("Notes by MuScriptor (Kyutai, Mirelo), Dettato (kobimusic) and Tsumugi (anime-song).");
  for (const name of ["Voice", "Piano", "Electric guitar, clean", "Bass guitar", "Drums"])
    await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");

  // The score: a staff each, every note its part's own model wrote, and no word that MuScriptor wrote it all.
  await expect(frame.locator("#status")).toContainText("Written down, each instrument named on its own staff", { timeout: 200_000 });
  await expect(frame.locator("#status")).not.toContainText("couldn't");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 60_000 });
  const staves = frame.locator("#staves");
  for (const name of ["Voice", "Piano", "Electric Guitar", "Bass Guitar", "Drums"]) await expect(staves).toContainText(name);
  const written = () =>
    frame.locator("body").evaluate(() =>
      Object.fromEntries(
        (score as unknown as { parts: { instrument?: string; notes: { midi: number }[]; hits?: unknown[] }[] }).parts.map((p) => [
          p.instrument ?? "drums",
          p.hits ? p.hits.length : [...new Set(p.notes.map((n) => n.midi))],
        ]),
      ),
    );
  expect(await written()).toEqual({ voice: [72], acoustic_piano: [64], clean_electric_guitar: [57], electric_bass: [40], drums: 16 });
  // One song, sent once: the six parts in their order, each where the service looks for it. Nothing was in the rest.
  expect(sent).toHaveLength(1);
  expect(sent[0]!.query.get("parts")).toBe("bass|vocals|guitar|piano|rest|drums");
  expect(sent[0]!.query.get("takes")).toBeNull();
  expect(sent[0]!.heard).toEqual(["bass", "vocals", "guitar", "piano", "drums"]);

  // Written again without the guitar, and Tsumugi fails on two parts: MuScriptor's are on the score, and the page says so once.
  failing = [{ part: "keys", wanted: "Tsumugi" }, { part: "bass", wanted: "Tsumugi" }];
  await frame.locator("#advanced summary").press("Enter");
  const heardSet = frame.getByRole("region", { name: "Instruments in the song" });
  await setTick(heardSet.getByRole("checkbox", { name: "Electric guitar, clean", exact: true }), false);
  await expect(frame.locator("#status")).toContainText("Tsumugi couldn't write these parts, so another model did: piano and keys, bass.", { timeout: 60_000 });
  expect(await written()).toEqual({ voice: [72], acoustic_piano: [63], electric_bass: [39], drums: 16 });
  expect(sent).toHaveLength(2);
});

/** The service offered, and every ticket asked for or song sent to it. */
async function watchService(page: import("@playwright/test").Page) {
  skipWithoutWorker();
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers": "authorization, content-type, x-firebase-appcheck",
  };
  const left: string[] = [];
  const offered = page.waitForRequest("**/free/offer*", { timeout: 30_000 }).catch(() => null);
  await page.route("**/free/offer*", (route) =>
    route.fulfill({
      json: { limit: 2, tiers: [], assists: { model: "x", effort: "medium", builds: 0 }, packs: [], notes: { perDay: 15 } },
      headers: cors,
    }),
  );
  for (const url of ["**/free/notes/ticket", "https://notes.test/**"])
    await page.route(url, (route) => {
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      left.push(route.request().url());
      return route.fulfill({ json: { url: "https://notes.test/transcribe", token: "t.k", expires: 0 }, headers: cors });
    });
  return { offered, left };
}

/** A tool that asks for the instruments by itself as soon as a song is open, and says what came back. */
const songAsker = (id: string) =>
  toolFile(
    id,
    `<p id="can"></p><p id="out">waiting</p>
<script>
  let asked = false;
  const out = document.getElementById("out");
  lab.media.onChange((state) => {
    document.getElementById("can").textContent = String(lab.media.canHearParts);
    if (asked || !state.loaded) return;
    asked = true;
    out.textContent = "asked";
    lab.media
      .transcribe({ from: 0, to: 8, instruments: ["acoustic_piano", "electric_bass"] })
      .then((heard) => (out.textContent = "heard " + (heard.parts ? "parts" : "notes")))
      .catch((error) => (out.textContent = "refused " + error.message));
  });
  lab.media.offer({ kind: "audio" });
</script>`,
    { title: "Song Asker", category: "Theory", permissions: ["media"] },
  );

// Like the one-press separation: only the app's own templates on their own pages may send a song. This tool asks by
// itself as soon as a song is open. It runs where a tool AI built or someone edited runs (the Workshop), on its own
// page once saved, and in the Community.
test("another tool that asks for the instruments sends no song: its notes are written on the device", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem("practice-lab:community", "device"));
  const { offered, left } = await watchService(page);
  const id = "song-asker-dd4444";
  const source = songAsker(id);
  const asks = async (where: string) => {
    await page.getByTestId("media-panel-file").setInputFiles(song());
    const frame = toolFrame(page);
    // Whichever comes first, so a song that left is named as the fault.
    const out = frame.locator("#out");
    await expect
      .poll(async () => left.length > 0 || /^(heard|refused)/.test(await out.innerText()), { timeout: 100_000 })
      .toBe(true);
    expect(left, where).toEqual([]);
    await expect(out, where).toHaveText("heard notes");
    await expect(frame.locator("#can"), where).toHaveText("false");
    expect(left, where).toEqual([]);
  };

  await runTool(page, source);
  test.skip(!(await offered), NO_WORKER);
  await asks("the Workshop");
  await page.goto(`/t/${id}`);
  await asks("its own page");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page.getByTestId("community-title")).toHaveText("Song Asker");
  await asks("the Community");
});

test("a copy of Song Studio that can be edited names no instruments, and writes the song the usual way", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const { offered, left } = await watchService(page);
  await page.goto("/templates/song-studio/edit");
  test.skip(!(await offered), NO_WORKER);
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await expect(frame.locator("#status")).not.toContainText("MuScriptor");
  await expect(frame.locator("#heard-instruments")).toHaveCount(0);
  expect(left).toEqual([]);
});

// The step is the site's own template as it was loaded, which the app knows by the tool itself, not by its name.
test("in a routine, Song Studio's step sends the song after its press, and another tool's step still sends none", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const { offered, left } = await watchService(page);
  await runTool(page, songAsker("song-asker-ee5555"));
  test.skip(!(await offered), NO_WORKER);
  await page.goto("/tools");
  await page.getByTestId("home-new-routine").click();
  const picker = page.getByTestId("step-picker");
  for (const name of ["Song Studio", "Song Asker"])
    await picker.getByRole("checkbox", { name, exact: true }).check();
  await page.getByTestId("step-picker-add").click();
  await expect(page.getByTestId("drill")).toHaveCount(2);
  await page.getByTestId("play-routine").click();

  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  // Without the service there is no question, and this says so at once.
  await expect(ask).toBeVisible({ timeout: 30_000 });
  for (const name of ["Piano", "Bass guitar"])
    await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  expect(left).toEqual([]);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  // The ticket, then the song (this stand-in then refuses it: what comes back is tested above).
  await expect.poll(() => left.length, { timeout: 120_000 }).toBe(2);
  expect(left[0]).toContain("/free/notes/ticket");
  expect(left[1]).toContain("https://notes.test/transcribe");

  left.length = 0;
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Song Asker");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#out")).toHaveText("heard notes", { timeout: 100_000 });
  await expect(frame.locator("#can")).toHaveText("false");
  expect(left).toEqual([]);
});

test("without MuScriptor switched on, Settings has no instruments to name", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#open")).toBeVisible();
  await expect(frame.locator("#heard-instruments")).toHaveCount(0);
  const can = await frame
    .locator("body")
    .evaluate(() => (window as unknown as { lab: { media: { canHearParts: boolean } } }).lab.media.canHearParts);
  expect(can).toBe(false);
});

test("the next song opens at its own speed and in its own key", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#key")).toHaveText("C major", { timeout: 120_000 });
  await frame.getByLabel("Key").selectOption("2");
  await expect(frame.locator("#key")).toHaveText("D major");
  await frame.getByRole("button", { name: "Another song" }).press("Enter");
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles({ ...song(), name: "another.wav" });
  await expect(frame.locator("#file")).toContainText("another", { timeout: 60_000 });
  await expect(frame.getByLabel("Key")).toHaveValue("0");
  await expect(frame.locator("#key")).toHaveText("C major", { timeout: 120_000 });
});

test("a song's timing fix is kept for the next time it is opened", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  let frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  const heard = (await frame.locator("#tempo").innerText()).replace(" BPM", "");
  await frame.getByRole("button", { name: "Fix timing" }).press("Enter");
  await frame.getByRole("button", { name: "Double tempo" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${Number(heard) * 2} BPM`);
  // The ways to open come back on a press, and Back returns to the song.
  await frame.getByRole("button", { name: "Another song" }).press("Enter");
  await expect(frame.getByRole("button", { name: "Open a song" })).toBeVisible();
  await expect(frame.locator("#stage")).toBeHidden();
  await frame.getByRole("button", { name: "Back to the song" }).press("Enter");
  await expect(frame.locator("#stage")).toBeVisible();
  // The same song opened again from there, before it was ever played, comes back too (it used to leave
  // the ways to open on screen).
  await frame.getByRole("button", { name: "Another song" }).press("Enter");
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#stage")).toBeVisible({ timeout: 60_000 });
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await expect(frame.locator("#tempo")).toHaveText(`${Number(heard) * 2} BPM`);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await expect(frame.locator("#tempo")).toHaveText(`${Number(heard) * 2} BPM`);
});

// Tap along with the song: the taps are the recording's own seconds, they give the beats, a marked bar holds,
// and all of it is there when the song is opened again.
test("tapping along with the song gives its beats; a marked bar holds, and the taps are kept", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  let frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  const heard = Number((await frame.locator("#tempo").innerText()).replace(" BPM", ""));
  const tempo = async () => Number((await frame.locator("#tempo").innerText()).replace(" BPM", ""));
  await frame.getByRole("button", { name: "Fix timing" }).press("Enter");
  // Not playing: the status says to press Play and tap along.
  await frame.getByRole("button", { name: "Tap the beat" }).press("Enter");
  await expect(frame.locator("#fix-status")).toContainText("Press Play and tap along");

  // Play, then eight taps at the song's own tempo, by the page's clock, from a beat of the song on: a person taps on
  // the beat, and taps begun two thirds of the way through one can be read as 6/8.
  await frame.locator("#play button").click();
  await expect(frame.locator("#time-now")).not.toHaveText("0:00", { timeout: 20_000 });
  const period = 60_000 / heard;
  await frame.locator("#tap").evaluate(
    (button, ms) =>
      new Promise<void>((done) => {
        const soon = performance.now() + 200;
        let beat = 0;
        while (score.timeOf(beat * perBeat()) < heardAt(soon)) beat++;
        const start = soon + (score.timeOf(beat * perBeat()) - heardAt(soon)) * 1000;
        for (let i = 0; i < 8; i++)
          setTimeout(() => {
            button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
            if (i === 7) done();
          }, start - performance.now() + i * ms);
      }),
    period,
  );
  await expect(frame.locator("#fix-status")).toHaveText(
    /^8 beats tapped, \d+ beats a minute\. The rest of the song follows from your taps\.$/,
  );
  expect(Math.abs((await tempo()) - heard)).toBeLessThanOrEqual(3);

  const meter = await frame.locator("#meter").innerText();

  // The taps are seconds of the recording, a beat apart.
  const taps = (await frame.locator("body").evaluate("fix.taps")) as number[];
  expect(taps).toHaveLength(8);
  for (let i = 1; i < taps.length; i++) expect(Math.abs((taps[i]! - taps[i - 1]!) * 1000 - period)).toBeLessThan(40);

  // Pause on a beat, and mark a bar there: a bar line is on the beat nearest.
  await frame.locator("#play button").click();
  await expect(frame.getByRole("button", { name: "A bar starts here" })).toBeEnabled();
  await frame.getByRole("button", { name: "A bar starts here" }).press("Enter");
  await expect(frame.locator("#fix-status")).toContainText(/^A bar starts at \d+:\d\d\. 8 beats tapped/);
  const one = (await frame.locator("body").evaluate("fix.one")) as number;
  const bars = (await frame.locator("body").evaluate("barTimes")) as number[];
  expect(Math.min(...bars.map((t) => Math.abs(t - one)))).toBeLessThan(period / 2000 + 0.06);
  // Only the bar lines move: the tapped tempo and the meter stay, whichever beat of the bar is marked.
  expect(Math.abs((await tempo()) - heard)).toBeLessThanOrEqual(3);
  await expect(frame.locator("#meter")).toHaveText(meter);
  for (const tap of taps.slice(0, 4)) {
    await frame.locator("body").evaluate(`refit({ one: ${tap} })`);
    expect(Math.abs((await tempo()) - heard), `a bar marked at ${tap} s`).toBeLessThanOrEqual(3);
    await expect(frame.locator("#meter")).toHaveText(meter);
  }
  await frame.locator("body").evaluate(`refit({ one: ${one} })`);

  // Double tempo doubles the tapped beats, and the taps are kept for the next time.
  await frame.getByRole("button", { name: "Double tempo" }).press("Enter");
  await expect.poll(tempo).toBeGreaterThan(heard * 1.8);
  await frame.getByRole("button", { name: "Half tempo" }).press("Enter");
  await expect.poll(async () => Math.abs((await tempo()) - heard)).toBeLessThanOrEqual(3);

  await page.reload();
  await expect(status(page)).toHaveText("running");
  frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  expect(await frame.locator("body").evaluate("fix.taps")).toEqual(taps);
  expect(await frame.locator("body").evaluate("fix.one")).toBe(one);
  expect(Math.abs((await tempo()) - heard)).toBeLessThanOrEqual(3);

  // As heard clears the taps and the marked bar.
  await frame.getByRole("button", { name: "Fix timing" }).press("Enter");
  await frame.getByRole("button", { name: "As heard" }).press("Enter");
  expect(await frame.locator("body").evaluate("fix.taps.length")).toBe(0);
  expect(await frame.locator("body").evaluate("fix.one")).toBeNull();
});

// A phone: the whole tool on one screen, and its Play in reach.
test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test("the song, its Play and what changes between two goes fit one screen", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.goto("/templates/song-studio");
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(song());
    await expect(frame.locator("#grid .bar").first()).toBeVisible({
      timeout: 120_000,
    });
    const size = await frame.locator("#stage").evaluate(() => {
      const box = (id: string) =>
        document.getElementById(id)!.getBoundingClientRect();
      return {
        stage: Math.round(box("stage").height),
        wide: document.documentElement.scrollWidth - innerWidth,
        views: [...document.querySelectorAll("#view button")].map((b) =>
          Math.round(b.getBoundingClientRect().top),
        ),
        go: [...document.querySelectorAll("#go button")].map((b) =>
          Math.round(b.getBoundingClientRect().top),
        ),
      };
    });
    // About 520 px is a phone's screen under the app's bars; the page inside scrolls by itself.
    expect(size.stage).toBeLessThanOrEqual(600);
    expect(size.wide).toBeLessThanOrEqual(0);
    // The three views sit in one row, and the three screens' buttons in another.
    expect(new Set(size.views).size).toBe(1);
    expect(size.views).toHaveLength(3);
    expect(new Set(size.go).size).toBe(1);
    await expect(frame.locator("#play button")).toBeVisible();
    for (const name of ["Stems", "Fix timing", "Save"])
      await expect(
        frame.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    await expect(frame.getByLabel("Speed")).toBeVisible();
    await expect(frame.getByLabel("Loop")).toBeVisible();
  });
});

// Bryan, 30 December 2026: "when the active bar goes below what is visible on your screen it should scroll". The app makes
// the tool as tall as its content, so a short window ends partway down the page: the bar must be in what shows of it.
test.describe("the bar playing stays on the screen in a short window", () => {
  test.use({ viewport: { width: 1000, height: 520 } });
  /** How far something in the tool is past the window's edges (0: all of it on the screen). */
  const past = async (page: import("@playwright/test").Page, box: { top: number; bottom: number }) => {
    const from = (await page.locator("iframe").first().boundingBox())!.y;
    return Math.max(0, from + box.bottom - 520, -(from + box.top));
  };

  test("the chords, with the recording", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto("/templates/song-studio");
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(song());
    const bars = frame.locator("#grid .bar");
    await expect(bars.first()).toBeVisible({ timeout: 120_000 });
    const box = (bar: Locator) =>
      bar.evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        return { top, bottom };
      });
    expect(await past(page, await box(bars.last()))).toBeGreaterThan(20); // under the window's edge
    // Bar 14, and on to 16: the last lines.
    await bars.nth(13).press("Enter");
    await frame.locator("#play button").press("Enter");
    const y = await page.evaluate(() => scrollY);
    const now = frame.locator("#grid .bar[aria-current]");
    await expect(now).toHaveCount(1);
    await expect.poll(async () => past(page, await box(now)), { timeout: 5_000 }).toBe(0);
    await expect(bars.nth(15)).toHaveAttribute("aria-current", "true", { timeout: 20_000 });
    await expect.poll(async () => past(page, await box(bars.nth(15))), { timeout: 5_000 }).toBe(0);
    // The music moved in its own box; the page around the tool stayed.
    expect(await page.evaluate(() => scrollY)).toBe(y);
  });

  test("the full score, played as written; scrolled by hand it stays until Back to playing", async ({ page }) => {
    test.setTimeout(300_000);
    await standInModel(page, 64);
    await page.goto("/templates/song-studio");
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(song());
    const dialog = frame.getByRole("dialog", { name: "What's playing in this song?" });
    for (const name of ["Piano", "Bass guitar", "Drums"]) await setTick(dialog.getByRole("checkbox", { name, exact: true }), true);
    await dialog.getByRole("button", { name: "Write it down" }).press("Enter");
    await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 120_000 });
    await frame.getByRole("button", { name: "Full score" }).press("Enter");
    await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 60_000 });
    await frame.locator('#source [data-source="written"]').press("Enter");
    const line = () =>
      frame.locator("#sheet").evaluate((el) => {
        const sheet = el as HTMLElement & { lineBox(bar: number): { top: number; bottom: number } | null };
        const [first, now] = [1, Number(sheet.dataset.bar || 1)].map((bar) => sheet.lineBox(bar)!);
        return { ...now!, below: now!.top - first!.top };
      });
    await frame.locator("#play button").press("Enter");
    // On to a line further down the score, whose top is then on the screen.
    const pane = frame.locator("#pane");
    const scrolled = () => pane.evaluate((el) => el.scrollTop);
    await expect.poll(async () => (await line()).below, { timeout: 60_000 }).toBeGreaterThan(40);
    await page.waitForTimeout(800);
    const later = await line();
    const there = await scrolled();
    expect(there).toBeGreaterThan(40);
    const from = (await page.locator("iframe").first().boundingBox())!.y;
    expect(from + later.top).toBeGreaterThanOrEqual(0);
    expect(from + later.top).toBeLessThan(520 - 80);
    // Scrolled by hand, it stays there and offers the way back, on the screen too.
    await pane.hover({ position: { x: 200, y: 60 } });
    await page.mouse.wheel(0, -2000);
    const back = frame.getByRole("button", { name: "Back to playing" });
    await expect(back).toBeVisible();
    await expect.poll(async () => { const b = (await back.boundingBox())!; return b.y + b.height; }).toBeLessThanOrEqual(520);
    await back.press("Enter");
    await expect(back).toBeHidden();
    await expect.poll(scrolled).toBeGreaterThanOrEqual(there - 1);
    // Another key while it plays: written again, and on from the bar it was at.
    const sheetNow = () =>
      frame.locator("#sheet").evaluate((el) => {
        const sheet = el as HTMLElement & { playing: boolean };
        return sheet.playing ? Number(sheet.dataset.bar) : 0;
      });
    const bar = await sheetNow();
    expect(bar).toBeGreaterThan(1);
    await frame.getByLabel("Key").selectOption("2");
    await expect(frame.locator("#key")).toHaveText("D major");
    await expect.poll(sheetNow, { timeout: 20_000 }).toBeGreaterThanOrEqual(bar);
  });
});

test.describe("reading ahead on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  // docs/plans/songs-and-scores/aria-sheet-music.md, A05.
  test("chords scrolled by hand while the song plays stay there, the bar playing still marked, until Back to playing", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.goto("/templates/song-studio");
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(song());
    await expect(frame.locator("#grid .bar").first()).toBeVisible({
      timeout: 120_000,
    });
    await frame.getByRole("button", { name: "Chords" }).press("Enter");
    const pane = frame.locator("#pane");
    const top = () => pane.evaluate((el) => el.scrollTop);
    const back = frame.getByRole("button", { name: "Back to playing" });
    const marked = () =>
      frame.locator("#grid .bar").evaluateAll((all) =>
        all.findIndex((bar) => bar.getAttribute("aria-current") === "true"),
      );
    expect(
      await pane.evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeGreaterThan(40);
    await pane.hover();
    await page.mouse.wheel(0, 40);
    await expect(back).toBeHidden(); // nothing plays yet
    await frame.locator("#grid .bar").first().press("Enter");
    await frame.locator("#play button").press("Enter");
    await expect(frame.locator("#time-now")).not.toHaveText("0:00", { timeout: 30_000 });
    await expect.poll(marked).toBeGreaterThanOrEqual(0);
    await expect(back).toBeHidden(); // a press on a chord is no scroll
    const height = await frame
      .locator("#stage")
      .evaluate((el) => el.getBoundingClientRect().height);
    await pane.evaluate((el) => (el.scrollTop = 0));
    await pane.hover();
    await page.mouse.wheel(0, 2000);
    await expect(back).toBeVisible();
    expect(
      await frame
        .locator("#stage")
        .evaluate((el) => el.getBoundingClientRect().height),
    ).toBe(height);
    await page.waitForTimeout(300);
    const there = await top();
    const bar = await marked();
    // Longer than the four seconds it used to wait.
    await page.waitForTimeout(5_000);
    expect(await marked()).toBeGreaterThan(bar);
    expect(await top()).toBe(there);
    const time = await frame.locator("#time-now").textContent();
    await back.press("Enter");
    await expect(back).toBeHidden();
    await expect
      .poll(() =>
        frame.locator("#grid .bar[aria-current]").evaluate((bar) => {
          const box = document.getElementById("pane")!.getBoundingClientRect();
          const at = bar.getBoundingClientRect();
          return at.top >= box.top && at.bottom <= box.bottom;
        }),
      )
      .toBe(true);
    // It went on from where it was: no jump in the song.
    const seconds = (text: string | null) =>
      Number(text!.split(":")[0]) * 60 + Number(text!.split(":")[1]);
    const later = seconds(await frame.locator("#time-now").textContent());
    expect(later - seconds(time)).toBeGreaterThanOrEqual(0);
    expect(later - seconds(time)).toBeLessThan(4);
    // With a finger too, from where the button comes up: the chords move, not the page. A stop ends it.
    await page.waitForTimeout(400);
    const from = await top();
    const box = (await pane.boundingBox())!;
    const x = box.x + box.width / 2;
    const foot = box.y + box.height - 24;
    const [start, way] = from > 20 ? [foot - 120, 1] : [foot, -1];
    const touch = await page.context().newCDPSession(page);
    const finger = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y }] });
    await finger("touchStart", start);
    for (let by = 10; by <= 100; by += 10) {
      await finger("touchMove", start + way * by);
      await page.waitForTimeout(16);
    }
    await finger("touchEnd");
    await expect(back).toBeVisible();
    expect(await top()).not.toBe(from);
    await frame.locator("#play button").press("Enter");
    await expect(back).toBeHidden();
  });
});

// A desktop: the written page is as tall as the screen has room for, not a 320 px slot.
test.describe("on a tall screen", () => {
  test.use({ viewport: { width: 1440, height: 1000 }, screen: { width: 1440, height: 1000 } });
  test("the page takes the room the screen has", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto("/templates/song-studio");
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(song());
    await expect(frame.locator("#grid .bar").first()).toBeVisible({ timeout: 120_000 });
    const pane = await frame.locator("#pane").evaluate((el) => Math.round(el.getBoundingClientRect().height));
    expect(pane).toBeGreaterThanOrEqual(420);
    // All sixteen bars of the song are on the page at once, with nothing to scroll.
    expect(await frame.locator("#pane").evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    // And the whole tool, down to Speed, Key and Loop, is on the screen.
    const bottom = await page
      .locator('iframe[data-testid="tool-iframe"]')
      .evaluate((el) => Math.round(el.getBoundingClientRect().top));
    const loop = await frame.getByLabel("Loop").evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    expect(bottom + loop).toBeLessThanOrEqual(1000);
  });
});

test("a tune with no chords is still written down", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page
    .getByTestId("media-panel-file")
    .setInputFiles({ name: "tune.wav", mimeType: "audio/wav", buffer: tune() });
  // Every page can be opened while it listens: one with nothing to show yet says so, then fills in.
  const lead = frame.getByRole("button", { name: "Lead sheet" });
  await expect(lead).toBeEnabled({ timeout: 60_000 });
  await lead.press("Enter");
  await expect(frame.locator("#pending")).toHaveText(/^Writing down the notes/);
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  // The musician chose the lead sheet: the finished score doesn't take them from it.
  await expect(lead).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#pending")).toBeHidden();
  await expect(frame.locator("#page")).toHaveAttribute("alt", /lead sheet, page 1/);
  await expect(frame.locator("#key")).toHaveText("C major");
  await expect(frame.locator("#tempo")).toHaveText(/^1(19|20|21) BPM$/);
});

// A separated song (docs/plans/song-studio.md, stems). The separation service can't run in a test, so
// the stems are put where the player keeps them after a visit to it: the browser's private files.
function wav(samples: Float32Array, rate: number): Buffer {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + samples.length * 2, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((x, i) =>
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2),
  );
  return out;
}

/**
 * Four stems for a 96 BPM song: a sung line, a bass note a bar, kick, snare and hi-hat, and silence, or
 * with `band` a guitar's broken chords, in the other instruments.
 */
function stems(seconds: number, band = false) {
  const rate = 22_050;
  const n = Math.round(seconds * rate);
  const beat = 60 / 96;
  const tone = (
    out: Float32Array,
    at: number,
    length: number,
    hz: number,
    gain: number,
  ) => {
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate;
      const k = Math.round(at * rate) + i;
      if (k >= n) break;
      const fade = Math.min(1, t / 0.01, (length - t) / 0.03);
      out[k]! +=
        gain *
        fade *
        (Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t));
    }
  };
  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
  const vocals = new Float32Array(n);
  const bass = new Float32Array(n);
  const drums = new Float32Array(n);
  const other = new Float32Array(n);
  let seed = 1;
  const noise = () =>
    ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let b = 0; b * beat < seconds - 1; b++) {
    const at = b * beat;
    tone(vocals, at, beat * 0.9, hz([72, 74, 76, 79][b % 4]!), 0.3);
    if (b % 4 === 0)
      tone(bass, at, beat * 3.8, hz([36, 43, 45, 41][(b / 4) % 4]!), 0.4);
    // The chord's notes one at a time, an eighth each, an octave under the voice.
    if (band)
      for (const [i, eighth] of [0, beat / 2].entries()) {
        const chord = [
          [60, 64],
          [55, 59],
          [57, 60],
          [53, 57],
        ][Math.floor(b / 4) % 4]!;
        tone(other, at + eighth, beat * 0.45, hz(chord[(b + i) % 2]!), 0.3);
      }
    // Kick on 1 and 3, snare on 2 and 4, a hat on every eighth.
    for (let i = 0; i < 0.12 * rate; i++) {
      const k = Math.round(at * rate) + i;
      if (k >= n) break;
      const t = i / rate;
      if (b % 2 === 0)
        drums[k]! += 0.8 * Math.exp(-t * 30) * Math.sin(2 * Math.PI * 60 * t);
      else
        drums[k]! +=
          0.5 *
          Math.exp(-t * 35) *
          Math.sin(2 * Math.PI * 400 * t + 3 * noise());
    }
    for (const eighth of [0, beat / 2]) {
      let last = 0;
      for (let i = 0; i < 0.03 * rate; i++) {
        const k = Math.round((at + eighth) * rate) + i;
        if (k >= n) break;
        const x = noise();
        drums[k]! += 0.25 * Math.exp((-i / rate) * 120) * (x - last);
        last = x;
      }
    }
  }
  return { vocals, bass, drums, other, rate };
}

/**
 * The same song as the six-source service gives it (20 December 2026): the four, and guitar (the broken
 * chords), piano (a held note a bar) and the rest (nothing), with other the three added.
 */
function sevenStems(seconds: number) {
  const set = stems(seconds, true);
  const n = set.other.length;
  const beat = 60 / 96;
  const guitar = set.other;
  const piano = new Float32Array(n);
  for (let b = 0; b * beat < seconds - 1; b += 4)
    for (let i = 0; i < beat * 2 * set.rate; i++) {
      const k = Math.round(b * beat * set.rate) + i;
      if (k >= n) break;
      const t = i / set.rate;
      piano[k]! += 0.2 * Math.exp(-t * 1.5) * Math.sin(2 * Math.PI * 392 * t);
    }
  const rest = new Float32Array(n);
  const other = Float32Array.from(guitar, (x, i) => x + piano[i]!);
  return { ...set, other, guitar, piano, rest };
}

/** Parts kept as the player keeps them, under the song's key (its name, size and length in seconds). */
async function keepStems(
  page: import("@playwright/test").Page,
  song: { name: string; buffer: Buffer },
  seconds: number[],
  files: Record<string, Buffer>,
) {
  await page.evaluate(
    async ({ name, size, lengths, files }) => {
      const root = await navigator.storage.getDirectory();
      const all = await root.getDirectoryHandle("stems", { create: true });
      for (const length of lengths) {
        const dir = await all.getDirectoryHandle(
          `file_${name}_${size}_${length}`,
          { create: true },
        );
        for (const [part, base64] of Object.entries(files)) {
          const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
          const writer = await (
            await dir.getFileHandle(part, { create: true })
          ).createWritable();
          await writer.write(new Blob([bytes], { type: "audio/wav" }));
          await writer.close();
        }
      }
    },
    {
      name: song.name,
      size: song.buffer.length,
      lengths: seconds,
      files: Object.fromEntries(
        Object.entries(files).map(([part, data]) => [
          part,
          data.toString("base64"),
        ]),
      ),
    },
  );
}

test("a separated song plays any parts together, one alone or all but one, and gets a drum part in its score", async ({ page }) => {
  test.setTimeout(240_000);
  const recording = song();
  const set = stems(43, true);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  // Kept as the player keeps them: stems/<the song's key>/<stem>.
  await page.evaluate(
    async ({ files, size }) => {
      const root = await navigator.storage.getDirectory();
      const all = await root.getDirectoryHandle("stems", { create: true });
      for (const seconds of [42, 43, 44]) {
        const dir = await all.getDirectoryHandle(`file_01-strum-pop-c.mp3_${size}_${seconds}`, {
          create: true,
        });
        for (const [name, base64] of Object.entries(files)) {
          const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
          const writer = await (await dir.getFileHandle(name, { create: true })).createWritable();
          await writer.write(new Blob([bytes], { type: "audio/wav" }));
          await writer.close();
        }
      }
    },
    {
      size: recording.buffer.length,
      files: Object.fromEntries(
        (["vocals", "drums", "bass", "other"] as const).map((name) => [
          name,
          wav(set[name], set.rate).toString("base64"),
        ]),
      ),
    },
  );
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page
    .getByTestId("media-panel-file")
    .setInputFiles(recording);
  await expect(frame.locator("#key")).toHaveText("C major", {
    timeout: 60_000,
  });

  // The parts are there, in Stems: the tool's own buttons (the player's levels stay tucked away),
  // and no offer to separate a song that is separated.
  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter");
  await expect(frame.locator("#hear")).toBeVisible();
  await expect(frame.locator("#offer")).toBeHidden();
  await expect(page.getByTestId("media-stems")).toHaveCount(0);
  await expect(frame.locator("#hearing")).toHaveText("Playing every part.");
  const player = page.locator('[data-testid="media-panel"] video');
  const whole = await player.getAttribute("src");
  /** How many bytes the player is playing: a part alone is that part's own file. */
  const playing = () =>
    player.evaluate(async (el: HTMLVideoElement) => (await (await fetch(el.src)).blob()).size);

  // Solo: that part alone, at once, from its own file (nothing to mix).
  const soloBass = frame.getByRole("button", { name: "Solo bass" });
  await soloBass.press("Enter");
  await expect(soloBass).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#hearing")).toHaveText("Playing the bass alone.");
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).not.toBe(whole);
  await expect.poll(playing).toBe(wav(set.bass, set.rate).length);
  await expect
    .poll(() => player.evaluate((el: HTMLVideoElement) => Math.round(el.duration)))
    .toBeGreaterThan(40);
  // Solo adds up, as on a mixer: drums and bass together, everything else silent. Pressed while the song
  // plays, the new mix carries on from the same place, and the sound comes back to full after its dip.
  const bassAlone = await player.getAttribute("src");
  await player.evaluate(async (el: HTMLVideoElement) => {
    el.currentTime = 5;
    await el.play();
  });
  const soloDrums = frame.getByRole("button", { name: "Solo drums" });
  await soloDrums.press("Enter");
  await expect(soloBass).toHaveAttribute("aria-pressed", "true");
  await expect(soloDrums).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#hearing")).toHaveText("Playing only the drums and the bass.");
  const silent = () =>
    frame
      .locator("#hear .track")
      .evaluateAll((rows) =>
        rows.filter((row) => row.classList.contains("silent")).map((row) => (row as HTMLElement).dataset.stem),
      );
  expect(await silent()).toEqual(["vocals", "other"]);
  // A mix of the two: neither part's own file nor the recording.
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).not.toBe(bassAlone);
  expect(await player.getAttribute("src")).not.toBe(whole);
  expect(await playing()).not.toBe(wav(set.bass, set.rate).length);
  await expect
    .poll(() =>
      player.evaluate((el: HTMLVideoElement) => ({
        playing: !el.paused,
        fromWhereItWas: el.currentTime >= 5,
        volume: el.volume,
      })),
    )
    .toEqual({ playing: true, fromWhereItWas: true, volume: 1 });
  await player.evaluate((el: HTMLVideoElement) => el.pause());
  // Solo again on bass takes it out: the drums alone, from their own file.
  await soloBass.press("Enter");
  await expect(soloBass).toHaveAttribute("aria-pressed", "false");
  await expect(frame.locator("#hearing")).toHaveText("Playing the drums alone.");
  await expect.poll(playing, { timeout: 30_000 }).toBe(wav(set.drums, set.rate).length);
  expect(await silent()).toEqual(["vocals", "bass", "other"]);
  // The last Solo off: everything.
  const alone = await player.getAttribute("src");
  await soloDrums.press("Enter");
  await expect(frame.locator("#hearing")).toHaveText("Playing every part.");
  expect(await silent()).toEqual([]);
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).toBe(whole);

  // Mute: everything but that part, to play it yourself.
  const muteVocals = frame.getByRole("button", { name: "Mute vocals" });
  await muteVocals.press("Enter");
  await expect(muteVocals).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#hearing")).toHaveText("Playing everything but the vocals.");
  // The player now plays a mix of the other three, still the same length.
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).not.toBe(whole);
  expect(await player.getAttribute("src")).not.toBe(alone);
  await expect
    .poll(() => player.evaluate((el: HTMLVideoElement) => Math.round(el.duration)))
    .toBeGreaterThan(40);
  await frame.getByRole("button", { name: "All parts" }).press("Enter");
  await expect(muteVocals).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).toBe(whole);

  // A set kept from before guitar and piano had parts of their own: the four tracks, each with its waveform.
  await expect(frame.locator("#hear .track")).toHaveCount(4);
  expect(
    await frame
      .locator("#hear .track")
      .evaluateAll((rows) =>
        rows.map((row) => (row as HTMLElement).dataset.stem),
      ),
  ).toEqual(["vocals", "drums", "bass", "other"]);
  await expect
    .poll(() =>
      frame
        .locator("#hear .track path")
        .evaluateAll((paths) =>
          paths.map((path) => (path.getAttribute("d") ?? "").length > 0),
        ),
    )
    .toEqual([true, true, true, true]);
  // Save keeps a part as a file. In a tool that can be changed (here the Workshop's copy) the app asks first.
  await frame.getByRole("button", { name: "Save bass" }).press("Enter");
  const download = page.waitForEvent("download");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toBe("01-strum-pop-c - Bass.wav");
  expect(readFileSync((await file.path())!).length).toBe(
    wav(set.bass, set.rate).length,
  );

  // The score: each line from its own part, and a drum part. The musician is still in Stems.
  await expect(frame.locator("#status")).toContainText("Written down, each instrument", { timeout: 200_000 });
  await expect(frame.locator("#hear")).toBeVisible();
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#drums-choice")).toBeVisible();
  await frame.getByRole("button", { name: "Show the full score" }).press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  // Which staff is which is said above the score: every part of the song has one, the other instruments
  // too, since the melody came from the voice.
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Instruments, Bass, Drums.");
  // Settings leaves a staff out, and brings it back.
  const others = frame.getByRole("checkbox", { name: "Other instruments" });
  await others.press("Space");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Bass, Drums.");
  await frame.getByRole("checkbox", { name: "Drums" }).press("Space");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Bass.");
  await others.press("Space");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Instruments, Bass.");
});

/** A MIDI file's time signature (FF 58 04 beats log2(beat type)) and how many tempo events (FF 51 03) it has. */
function midiHeader(bytes: Buffer) {
  expect(bytes.subarray(0, 4).toString()).toBe("MThd");
  let meter = "";
  let tempos = 0;
  for (let i = 0; i + 4 < bytes.length; i++) {
    if (bytes[i] !== 0xff) continue;
    if (!meter && bytes[i + 1] === 0x58 && bytes[i + 2] === 4) meter = `${bytes[i + 3]}/${2 ** bytes[i + 4]!}`;
    if (bytes[i + 1] === 0x51 && bytes[i + 2] === 3) tempos++;
  }
  return { meter, tempos };
}

// Bryan, 19 December 2026: a guitar written as one held chord a bar isn't how it was played, and a page the
// musician chose as one instrument gained a bass and drums when a separation came in.
test("the page as chosen: each strum or held, kept for the song, no parts a separation guessed, and MIDI as written and as played", async ({
  page,
}) => {
  test.setTimeout(600_000);
  // Nothing is sent anywhere by listening, writing or saving: no ticket, no upload.
  const sent: string[] = [];
  page.on("request", (request) => {
    if (/stems\/ticket|\/separate|stems\.test/.test(request.url())) sent.push(request.url());
  });
  const recording = song();
  const set = stems(43, true);
  const open = async () => {
    await page.goto("/templates/song-studio/edit");
    await expect(status(page)).toHaveText("running");
    // The song separated on an earlier visit: its parts are in the browser's private files.
    await page.evaluate(
      async ({ files, size }) => {
        const root = await navigator.storage.getDirectory();
        const all = await root.getDirectoryHandle("stems", { create: true });
        for (const seconds of [42, 43, 44]) {
          const dir = await all.getDirectoryHandle(`file_01-strum-pop-c.mp3_${size}_${seconds}`, { create: true });
          for (const [name, base64] of Object.entries(files)) {
            const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
            const writer = await (await dir.getFileHandle(name, { create: true })).createWritable();
            await writer.write(new Blob([bytes], { type: "audio/wav" }));
            await writer.close();
          }
        }
      },
      {
        size: recording.buffer.length,
        files: Object.fromEntries(
          (["vocals", "drums", "bass", "other"] as const).map((name) => [name, wav(set[name], set.rate).toString("base64")]),
        ),
      },
    );
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(recording);
    return frame;
  };
  let frame = await open();
  await expect(frame.locator("#status")).toContainText("Written down, each instrument", { timeout: 200_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Instruments, Bass, Drums.");
  await expect(frame.locator("#strums-choice")).toBeHidden();
  // The written page plays swung eighths swung: the offbeat at two thirds of the beat.
  expect(
    await frame.locator("#sheet").evaluate(() => {
      const at = (window as unknown as { writtenSeconds: (tick: number, second: number, swing?: boolean) => number })
        .writtenSeconds;
      return [at(6, 1), at(6, 1, true), at(18, 1, true), at(-6, 1, true), at(9, 0.5, true)];
    }),
  ).toEqual([6, 8, 20, -4, 5]);

  // The score as the sheet is given it, to count its notes.
  const watch = () =>
    frame.locator("#sheet").evaluate((element) => {
      const sheet = element as unknown as { load: (xml: string) => unknown };
      const load = sheet.load.bind(sheet);
      sheet.load = (xml) => {
        (window as unknown as { shownXml: string }).shownXml = xml;
        return load(xml);
      };
    });
  const notesShown = () =>
    frame
      .locator("#sheet")
      .evaluate(() => ((window as unknown as { shownXml?: string }).shownXml ?? "").match(/<note[\s>]/g)?.length ?? 0);
  await watch();

  // One instrument playing chords, chosen: written from the whole recording, on two staves, with no bass,
  // drums or other part from the separation. The parts stay there to hear.
  await frame.locator("#layout").selectOption("chords");
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  await expect(frame.locator("#status")).toContainText("Written down from listening", { timeout: 200_000 });
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  // Each strum is written, by default; Held writes each chord once, at once.
  await expect(frame.locator("#strums-choice")).toBeVisible();
  await expect(frame.locator("#strums")).toHaveValue("each");
  await expect.poll(notesShown).toBeGreaterThan(0);
  const eachStrum = await notesShown();
  await frame.locator("#strums").selectOption("held");
  await expect.poll(notesShown).toBeLessThan(eachStrum);

  // Both MIDI files have the score's meter; the one as played follows the song's tempo.
  const meter = await frame.locator("#meter").innerText();
  await frame.getByRole("button", { name: "Save", exact: true }).press("Enter");
  const saved = async (button: string) => {
    await frame.getByRole("button", { name: button }).press("Enter");
    const download = page.waitForEvent("download");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).press("Enter");
    const file = await download;
    return { name: file.suggestedFilename(), bytes: readFileSync((await file.path())!) };
  };
  const written = await saved("MIDI, as written");
  expect(written.name).toMatch(/\.mid$/);
  expect(midiHeader(written.bytes)).toEqual({ meter, tempos: 1 });
  const played = await saved("MIDI, as played");
  expect(played.name).toMatch(/as played\.mid$/);
  const heard = midiHeader(played.bytes);
  expect(heard.meter).toBe(meter);
  expect(heard.tempos).toBeGreaterThan(1);
  await frame.getByRole("button", { name: "Back", exact: true }).press("Enter");

  // Opened again on another visit: the page as the musician left it, still with nothing from the parts.
  frame = await open();
  await expect(frame.locator("#status")).toContainText("Written down from listening", { timeout: 200_000 });
  await expect(frame.locator("#layout")).toHaveValue("chords");
  await expect(frame.locator("#strums")).toHaveValue("held");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");

  // A band again: each part from its own stem, drums and all.
  await frame.locator("#layout").selectOption("band");
  await expect(frame.locator("#strums-choice")).toBeHidden();
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Melody, Instruments, Bass, Drums.", {
    timeout: 200_000,
  });
  expect(sent).toEqual([]);
});

// Songs of other lengths than the fixtures' 40 seconds. The note model's library can't cut a recording
// into its windows when one is left over after sixteens (17 windows, 33 … 129): about one song in
// sixteen, of any length, got no notes at all, and the score's pages stayed shut. 26.887 seconds is such a
// length. A song of ordinary length is heard a stretch at a time (apps/web/src/sandbox/transcription/model-pieces.ts).
for (const [seconds, what] of [
  [26.887, "a song whose length leaves the note model one window over"],
  [200, "a song over three minutes"],
] as const)
  test(`${what} is written down too, notes and all`, async ({ page }) => {
    test.setTimeout(420_000);
    const set = stems(Math.ceil(seconds) + 1, true);
    const mix = new Float32Array(Math.round(seconds * set.rate));
    for (let i = 0; i < mix.length; i++)
      mix[i] =
        0.6 * (set.vocals[i]! + set.bass[i]! + set.drums[i]! + set.other[i]!);
    await page.goto("/templates/song-studio");
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page
      .getByTestId("media-panel-file")
      .setInputFiles({
        name: "a-song.wav",
        mimeType: "audio/wav",
        buffer: wav(mix, set.rate),
      });
    await expect(frame.locator("#status")).toContainText(
      "Written down from listening",
      { timeout: 400_000 },
    );
    // The whole song, 4/4 at 96 beats a minute, and a score with notes in it.
    const bars = Number(
      (await frame.locator("#bars").innerText()).replace(/ bars?$/, ""),
    );
    expect(bars).toBeGreaterThan(seconds / 2.5 - 3);
    await expect(frame.locator("#sheet svg").first()).toBeVisible({
      timeout: 60_000,
    });
    await expect(frame.locator("#staves")).toContainText(
      "Staves, top to bottom: Melody, Bass.",
    );
    await frame
      .getByRole("button", { name: "Save", exact: true })
      .press("Enter");
    await expect(
      frame.getByRole("button", { name: "MIDI, as written" }),
    ).toBeEnabled();
  });

/** A zip with its files stored, as the separation service answers (services/stems/app.py). */
function storedZip(files: Record<string, Buffer>): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of Object.entries(files)) {
    const n = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(n.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(n.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, n, data);
    central.push(entry, n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((sum, c) => sum + c.length, 0);
  const count = Object.keys(files).length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...central, end]);
}

/**
 * The Worker's stems routes and the separation service, stood in for: a free song signed out, a ticket, and
 * a zip of seven parts (or four). Returns the tickets asked for, how many songs were sent, and the parts.
 */
async function standInStems(
  page: import("@playwright/test").Page,
  offerAfter = 0,
  parts: 4 | 7 = 7,
) {
  skipWithoutWorker();
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers":
      "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: import("@playwright/test").Route, json: unknown) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({ json, headers: cors });
  const offered = page
    .waitForRequest("**/free/offer*", { timeout: 30_000 })
    .catch(() => null);
  // The whole offer (the app reads all of it), with separating set up.
  await page.route("**/free/offer*", async (route) => {
    // A slow connection: the app hears that it can separate songs only after a while.
    if (offerAfter)
      await new Promise((resolve) => setTimeout(resolve, offerAfter));
    return answer(route, {
      limit: 2,
      tiers: [
        { model: "anthropic/claude-opus-5.5", effort: "medium", builds: 2 },
      ],
      assists: {
        model: "deepseek/deepseek-v4.1-flash",
        effort: "medium",
        builds: 10,
      },
      packs: [],
      stems: { perDay: 10, visitorPerDay: 2 },
    });
  });
  await page.route("**/free/stems/status", (route) =>
    answer(route, { pay: "free", left: 2, of: 2, signedIn: false }),
  );
  const sent = { tickets: [] as unknown[], uploads: 0, held: Promise.resolve() };
  await page.route("**/free/stems/ticket", (route) => {
    if (route.request().method() === "POST")
      sent.tickets.push(route.request().postDataJSON());
    return answer(route, {
      url: "https://stems.test/separate",
      pay: "free",
      token: "t",
      expires: 0,
    });
  });
  // Seven parts, as the six-source service sends them; four, as a service from before (or rolled back) does.
  const set = sevenStems(43);
  const names =
    parts === 7
      ? ([
          "vocals",
          "drums",
          "bass",
          "other",
          "guitar",
          "piano",
          "rest",
        ] as const)
      : (["vocals", "drums", "bass", "other"] as const);
  const zip = storedZip(
    Object.fromEntries(
      names.map((name) => [`${name}.wav`, wav(set[name], set.rate)]),
    ),
  );
  await page.route("https://stems.test/**", async (route) => {
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    sent.uploads += 1;
    await sent.held;
    return route.fulfill({
      status: 200,
      headers: { ...cors, "Content-Type": "application/zip" },
      body: zip,
    });
  });
  return { offered, sent, set };
}

const NO_WORKER =
  "This app has no Worker address, so it offers no separating: run with E2E_FREE_API=https://free.test.";
/** Set empty (the release suite's way), the app has no address: skip at once, not after 30 s without a request. */
const skipWithoutWorker = () => test.skip(process.env.E2E_FREE_API === "", NO_WORKER);

// Bryan, 31 December 2026: the work goes on when they go to another page, and they are told there.
test("a song being separated is finished after its page is left, and downloaded or opened from the notice", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const { offered, sent } = await standInStems(page);
  let arrive = () => {};
  sent.held = new Promise<void>((resolve) => (arrive = resolve));
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await expect(frame.locator("#start-help")).toContainText("You can go to another page while it works");
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await frame.getByRole("button", { name: "Separate the instruments" }).press("Enter");
  await expect(frame.locator("#parts-help")).toContainText("You can go to another page meanwhile");
  await expect.poll(() => sent.uploads).toBe(1);

  await page.getByRole("link", { name: "Community" }).first().click();
  await expect(page).toHaveURL(/community/);
  const notice = page.getByTestId("song-notice");
  await page.waitForTimeout(1000);
  await expect(notice).toHaveCount(0);
  arrive();
  await expect(notice).toContainText("Your song is ready", { timeout: 200_000 });
  await expect(notice).toContainText("01-strum-pop-c.mp3");
  // No folder picked for My files: the parts and the score come down as one zip.
  const download = page.waitForEvent("download");
  await notice.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("01-strum-pop-c.zip");
  await expect(notice).toHaveCount(0);

  // Song Studio shows it by itself on the next visit, separated and written, with nothing sent again.
  await page.goto("/templates/song-studio");
  await expect(frame.locator("#status")).toContainText("Written down, each instrument", { timeout: 60_000 });
  expect(sent.uploads).toBe(1);
  expect(sent.tickets).toHaveLength(1);
});

// One press does it (Bryan, 17 December 2026): the template's own button sends the song, with no second
// button in the player.
test("one press on Separate the instruments separates the song, signed out, with the free count shown", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const { offered, sent } = await standInStems(page);
  // The template's own page (no Workshop status bar): the tool is ready when its Open is.
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);

  // The song is written down first, from the whole song at once: a melody and a bass line. The offer to
  // separate is on the score's own page, where a fuller score is wanted.
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#staves")).toContainText("Staves, top to bottom: Upper staff, Lower staff.");
  const separateButton = frame.getByRole("button", { name: "Separate the instruments" });
  await expect(separateButton).toBeVisible({ timeout: 60_000 });

  // Before the press: what leaves the device and what it costs, in the tool, and nothing sent. The same
  // offer is in Stems.
  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter");
  await expect(separateButton).toBeVisible();
  await expect(frame.locator("#parts-help")).toContainText("can hold a copy of the song and the result for up to 7 days");
  await expect(frame.locator("#parts-status")).toHaveText("2 of 2 free separations left today without an account.");
  expect(sent.tickets).toEqual([]);

  // One press: the song goes at once, and the parts come back.
  await separateButton.press("Enter");
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);
  expect(sent.tickets).toEqual([
    { device: expect.stringMatching(/^[\w-]{16,64}$/) },
  ]);
  await expect(page.getByTestId("media-stems-separate")).toHaveCount(0);

  // The musician stays in Stems while each part is written down again (they used to be thrown back
  // to Chords, away from the parts they had just asked for), and the score gains its drum staff.
  await expect(frame.locator("#status")).toContainText("Written down, each instrument", { timeout: 200_000 });
  await expect(frame.locator("#hear")).toBeVisible();
  await expect(
    frame.getByRole("button", { name: "Stems", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#offer")).toBeHidden();
  await frame.getByRole("button", { name: "Show the full score" }).press("Enter");
  await expect(frame.locator("#staves")).toContainText(/^Staves, top to bottom: .*Drums\. (Nothing was heard for: .*\. )?Press a clef/, { timeout: 30_000 });
  await expect(frame.locator("#offer")).toBeHidden();
});

// Bryan, 31 December 2026: the songs kept on this device are listed in Settings, each with a Delete.
test("Settings lists the separated songs; one deleted comes back with Undo, and without it is offered to be separated again", async ({ page }) => {
  test.setTimeout(300_000);
  const { offered, sent } = await standInStems(page);
  // Little room left for the site, so the warning shows without half a gigabyte of songs.
  await page.addInitScript(() => {
    navigator.storage.estimate = async () => ({ quota: 1e9, usage: 0.95e9 });
  });
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter");
  await expect(frame.locator("#parts-stored")).toBeHidden(); // no songs yet
  await frame.getByRole("button", { name: "Separate the instruments" }).press("Enter");
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);

  await page.goto("/settings#songs");
  const list = page.getByTestId("songs");
  const row = list.getByTestId("songs-row");
  await expect(row).toHaveCount(1);
  await expect(list.getByTestId("songs-total")).toContainText("1 song,");
  await expect(list.getByTestId("songs-a-lot")).toBeVisible();
  await row.getByRole("button", { name: /^Delete/ }).press("Enter");
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: /^Delete/ }).press("Enter");
  await page.getByTestId("undo-close").press("Enter");
  await expect(list.getByTestId("songs-empty")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const all = await (await navigator.storage.getDirectory()).getDirectoryHandle("stems");
        let count = 0;
        for await (const _ of (all as unknown as { keys(): AsyncIterable<string> }).keys()) count++;
        return count;
      }),
    )
    .toBe(0);

  await page.goto("/templates/song-studio");
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter");
  await expect(frame.getByRole("button", { name: "Separate the instruments" })).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);
});

test("before another song is separated, Song Studio says when those kept take a lot, and opens their list", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered } = await standInStems(page);
  await page.addInitScript(() => {
    navigator.storage.estimate = async () => ({ quota: 1e9, usage: 0.95e9 });
  });
  await page.goto("/settings");
  await page.evaluate(async () => {
    const all = await (await navigator.storage.getDirectory()).getDirectoryHandle("stems", { create: true });
    const dir = await all.getDirectoryHandle("file_Old_song.mp3_1_2", { create: true });
    const writer = await (await dir.getFileHandle("vocals", { create: true })).createWritable();
    await writer.write(new Uint8Array(2_000_000));
    await writer.close();
  });
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter");
  await expect(frame.locator("#parts-stored")).toContainText("1 separated song takes 2 MB on this device.", { timeout: 60_000 });
  // A real click: leaving the page needs a press in the tool.
  await frame.getByRole("button", { name: "See them in Settings" }).click();
  await expect(page).toHaveURL(/\/settings#songs$/);
  await expect(page.getByTestId("songs-row")).toContainText("Old song.mp3");
});

// On the live site a press that wasn't counted (31 December 2026) left the tool's button dead: only the player's sent.
test("a press on Separate that didn't count is followed by one that does", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered, sent } = await standInStems(page);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter", { timeout: 60_000 });
  const button = frame.getByRole("button", { name: "Separate the instruments" });
  await expect(button).toBeVisible({ timeout: 60_000 });
  // From a script, with the focus on the app and not in the tool: not the musician's press.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await button.evaluate((el: HTMLElement) => el.click());
  await expect(frame.locator("#parts-status")).toContainText("in the player's Instruments");
  expect(sent.uploads).toBe(0);
  // A real mouse press counts by itself: Chrome remembers an earlier one for 5 s, so wait until it can't help.
  await page.waitForTimeout(6_000);
  await button.click();
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);
});

// A song is never sent to be separated twice (Bryan, 29 December 2026).
test("a song opened again while it is being separated waits for the same parts, sent once", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered, sent } = await standInStems(page);
  let release = () => {};
  sent.held = new Promise<void>((done) => (release = done));
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await frame.getByRole("button", { name: "Stems", exact: true }).press("Enter");
  await frame.getByRole("button", { name: "Separate the instruments" }).press("Enter");
  await expect.poll(() => sent.uploads).toBe(1);

  await page.getByTestId("media-panel-file").setInputFiles(song());
  // A song just opened shows the page itself again; the wait shows in Stems, as the player keeps out of the way.
  const toStems = frame.getByRole("button", { name: "Stems", exact: true });
  await expect(toStems).toHaveAttribute("aria-pressed", "false");
  await toStems.press("Enter");
  await expect(frame.locator("#parts-help")).toContainText("Separating the song");
  release();
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);
  expect(sent.tickets).toHaveLength(1);
});

// A developer's own computer separates instead of the service (local-stems.ts, services/stems/local_server.py):
// only in a development build told where it runs. No ticket, no Worker, no price.
test("with the local switch on, Separate sends the song to this computer and the parts come back", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:local-stems", "1"),
  );
  const set = sevenStems(43);
  const names = ["vocals", "drums", "bass", "other", "guitar", "piano", "rest"] as const;
  const zip = storedZip(
    Object.fromEntries(names.map((name) => [`${name}.wav`, wav(set[name], set.rate)])),
  );
  const sent: { type: string | undefined; riff: string }[] = [];
  const tickets: string[] = [];
  await page.route("**/free/stems/**", (route) => {
    tickets.push(route.request().url());
    return route.abort();
  });
  await page.route("http://127.0.0.1:8791/**", (route) => {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST",
      "Access-Control-Allow-Headers": "content-type",
    };
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataBuffer();
    sent.push({
      type: route.request().headers()["content-type"],
      riff: body?.subarray(0, 4).toString("latin1") ?? "",
    });
    return route.fulfill({
      status: 200,
      headers: { ...cors, "Content-Type": "application/zip" },
      body: zip,
    });
  });
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());

  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter", { timeout: 60_000 });
  const separateButton = frame.getByRole("button", { name: "Separate the instruments" });
  await expect(separateButton).toBeVisible({ timeout: 60_000 });
  await separateButton.press("Enter");
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  // The browser decoded the mp3 and sent a WAV; nothing asked the Worker for a ticket.
  expect(sent).toEqual([{ type: "audio/wav", riff: "RIFF" }]);
  expect(tickets).toEqual([]);
});

// The app asks whether it can separate songs when the tool first offers it. A song that was open before the
// answer came used to go without the offer until it was opened again.
test("a song opened before the app knows it can separate songs still gets the offer", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered } = await standInStems(page, 3_000);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);

  // The song is open, and its chords are on the page, before the answer is.
  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter", { timeout: 60_000 });
  await expect(frame.getByRole("button", { name: "Separate the instruments" })).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#parts-status")).toHaveText("2 of 2 free separations left today without an account.");
});

// A tool the app didn't write (here the Workshop's copy, which AI can change) can't send a song on a press
// of its own: the player opens its Instruments, and its own button is the one press.
test("in a tool that can be changed, the player's own button sends the song", async ({ page }) => {
  test.setTimeout(240_000);
  // A service from before guitar and piano (or rolled back to it): four parts, and four tracks.
  const { offered, sent } = await standInStems(page, 0, 4);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);

  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter", { timeout: 60_000 });
  await frame.getByRole("button", { name: "Separate the instruments" }).press("Enter", { timeout: 60_000 });
  const playerButton = page.getByTestId("media-stems-separate");
  await expect(playerButton).toBeVisible();
  await expect(playerButton).toHaveText("Separate the instruments");
  await expect(frame.locator("#parts-status")).toContainText(
    "To send the song, press Separate the instruments in the player's Instruments.",
  );
  expect(sent.uploads).toBe(0);
  await playerButton.click();
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);
  await expect(frame.locator("#hear .track")).toHaveCount(4);
  await expect(frame.locator('.track[data-stem="other"]')).toContainText(
    "guitars, keys and the rest",
  );
});

// Bryan, 20 December 2026: "a button that takes me to a screen where I can look at the audio file broken up
// into stems, one for guitar, one for bass, one for piano ... I don't want that to get confused with the
// existing functionality." One screen, Stems, in place of Instruments.
test("Stems: one press splits the song into six tracks, each heard alone, left out or saved", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const { offered, sent, set } = await standInStems(page);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);

  // Before separating: what the screen is, what it costs and what leaves the device, and Bring out below.
  const stemsButton = frame.getByRole("button", { name: "Stems", exact: true });
  await stemsButton.press("Enter", { timeout: 60_000 });
  await expect(stemsButton).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#screen-title")).toHaveText("Stems");
  await expect(frame.locator("#parts-help")).toContainText(
    "Split the recording into its instruments: vocals, drums, bass, guitar, piano and the rest.",
  );
  await expect(frame.locator("#parts-help")).toContainText("can hold a copy of the song and the result for up to 7 days");
  await expect(frame.locator("#parts-status")).toHaveText(
    "2 of 2 free separations left today without an account.",
    {
      timeout: 30_000,
    },
  );
  await expect(frame.getByRole("heading", { name: "Bring out" })).toBeVisible();
  await expect(frame.getByRole("group", { name: "Bring out" })).toBeVisible();
  expect(sent.tickets).toEqual([]);

  // One press: the song goes, and six tracks come back in order, Other instruments last.
  await frame
    .getByRole("button", { name: "Separate the instruments" })
    .press("Enter");
  const tracks = frame.locator("#hear .track");
  await expect(tracks).toHaveCount(6, { timeout: 60_000 });
  expect(sent.uploads).toBe(1);
  expect(
    await tracks.evaluateAll((rows) =>
      rows.map((row) => (row as HTMLElement).dataset.stem),
    ),
  ).toEqual(["vocals", "drums", "bass", "guitar", "piano", "rest"]);
  await expect(tracks.locator("> span")).toHaveText([
    /^Vocals/,
    /^Drums/,
    /^Bass/,
    /^Guitar/,
    /^Piano/,
    /^Other instruments/,
  ]);
  await expect(frame.getByRole("heading", { name: "Bring out" })).toBeHidden();
  // Each with its own waveform, and the place in the song on every one.
  await expect
    .poll(() =>
      tracks
        .locator("path")
        .evaluateAll((paths) =>
          paths.map((path) => (path.getAttribute("d") ?? "").length > 0),
        ),
    )
    .toEqual([true, true, true, true, true, true]);
  await expect(tracks.locator(".wave-head")).toHaveCount(6);
  // A part with nothing in it says so, and can't be pressed.
  const rest = frame.locator('.track[data-stem="rest"]');
  await expect(rest).toContainText("Nothing heard", { timeout: 30_000 });
  await expect(
    frame.getByRole("button", { name: "Solo other instruments" }),
  ).toBeDisabled();
  await expect(
    frame.getByRole("button", { name: "Save other instruments" }),
  ).toBeDisabled();
  await expect(
    frame.locator('.track[data-stem="guitar"] .nothing'),
  ).toBeHidden();

  const player = page.locator('[data-testid="media-panel"] video');
  const whole = await player.getAttribute("src");
  const playing = () =>
    player.evaluate(async (el: HTMLVideoElement) => (await (await fetch(el.src)).blob()).size);

  // Solo on Guitar plays the guitar's own file, at once.
  const soloGuitar = frame.getByRole("button", { name: "Solo guitar" });
  await soloGuitar.press("Enter");
  await expect(soloGuitar).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#hearing")).toHaveText(
    "Playing the guitar alone.",
  );
  await expect
    .poll(playing, { timeout: 30_000 })
    .toBe(wav(set.guitar, set.rate).length);
  const alone = await player.getAttribute("src");
  // Mute on Guitar: the whole song without it, mixed from the other parts.
  const muteGuitar = frame.getByRole("button", { name: "Mute guitar" });
  await muteGuitar.press("Enter");
  await expect(muteGuitar).toHaveAttribute("aria-pressed", "true");
  await expect(soloGuitar).toHaveAttribute("aria-pressed", "false");
  await expect(frame.locator("#hearing")).toHaveText(
    "Playing everything but the guitar.",
  );
  await expect
    .poll(() => player.getAttribute("src"), { timeout: 30_000 })
    .not.toBe(alone);
  expect(await player.getAttribute("src")).not.toBe(whole);
  await expect
    .poll(() => player.evaluate((el: HTMLVideoElement) => Math.round(el.duration)))
    .toBeGreaterThan(40);
  await expect(frame.locator('.track[data-stem="guitar"]')).toHaveClass(
    /silent/,
  );

  // All parts: the recording itself again.
  await frame.getByRole("button", { name: "All parts" }).press("Enter");
  await expect(muteGuitar).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).toBe(whole);

  await expect(frame.locator("#hearing")).toHaveText("Playing every part.");
  // A press on a track's waveform goes to that place in the song.
  const box = (await frame
    .locator('.track[data-stem="piano"] .wave')
    .boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect
    .poll(() =>
      player.evaluate((el: HTMLVideoElement) => el.currentTime / el.duration),
    )
    .toBeGreaterThan(0.4);

  // Save: the guitar's own file, named for the song and the part, at once (the app's own template).
  const download = page.waitForEvent("download");
  await frame.getByRole("button", { name: "Save guitar" }).press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toBe("01-strum-pop-c - Guitar.wav");
  expect(readFileSync((await file.path())!).length).toBe(
    wav(set.guitar, set.rate).length,
  );
  await expect(frame.locator("#status")).toHaveText(
    "Saving the guitar as a file.",
  );
});

// Bryan's live performance may be one he records here: a take gets the same screen and the same offer.
test("a recorded take gets Stems and the offer to separate it", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const { offered } = await standInStems(page);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Record yourself" }).press("Enter");
  await expect(frame.locator("#recording-now")).toBeVisible({
    timeout: 30_000,
  });
  await page.waitForTimeout(2500);
  await frame.locator("#stop-recording").press("Enter");
  test.skip(!(await offered), NO_WORKER);

  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter", { timeout: 60_000 });
  await expect(frame.getByRole("button", { name: "Separate the instruments" })).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#parts-status")).toHaveText("2 of 2 free separations left today without an account.");
});

// Where the app can't separate at all, the screen says so instead of showing nothing.
test("Stems says when separating isn't available here, and Bring out still works", async ({
  page,
}) => {
  test.setTimeout(240_000);
  // An app whose Worker offers no separating (or none at all, without E2E_FREE_API).
  await page.route("**/free/offer*", (route) =>
    route.fulfill({
      json: { limit: 2, tiers: [], packs: [] },
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  await expect(frame.locator("#key")).toHaveText("C major", {
    timeout: 60_000,
  });
  await frame
    .getByRole("button", { name: "Stems", exact: true })
    .press("Enter");
  await expect(frame.locator("#parts-status")).toHaveText(
    "Separating isn't available here.",
  );
  await expect(frame.locator("#parts-help")).toContainText(
    "Split the recording into its instruments",
  );
  await expect(frame.locator("#parts-help")).not.toContainText("sent to");
  await expect(
    frame.getByRole("button", { name: "Separate the instruments" }),
  ).toBeHidden();
  const treble = frame
    .getByRole("group", { name: "Bring out" })
    .getByRole("button", { name: "Treble" });
  await treble.press("Enter");
  await expect(treble).toHaveAttribute("aria-pressed", "true");
});

// A phone: six tracks, each its name and buttons on a line and its waveform under them, nothing wider than
// the screen. A kept set: no Worker needed.
test.describe("Stems on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test("six tracks fit the screen", async ({ page }) => {
    test.setTimeout(240_000);
    const recording = song();
    const set = sevenStems(43);
    await page.goto("/templates/song-studio");
    await keepStems(
      page,
      { name: "01-strum-pop-c.mp3", buffer: recording.buffer },
      [42, 43, 44],
      Object.fromEntries(
        (
          [
            "vocals",
            "drums",
            "bass",
            "other",
            "guitar",
            "piano",
            "rest",
          ] as const
        ).map((name) => [name, wav(set[name], set.rate)]),
      ),
    );
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Open a song" }).press("Enter");
    await page.getByTestId("media-panel-file").setInputFiles(recording);
    // The chords come first here too, while the notes of each part are still being written.
    await expect
      .poll(
        () =>
          frame
            .locator("body")
            .evaluate(() =>
              ["key", "status"]
                .map((id) => document.getElementById(id)!.textContent)
                .join(": "),
            ),
        { timeout: 60_000, intervals: [250] },
      )
      .toMatch(/^C major: Writing down /);
    await frame
      .getByRole("button", { name: "Stems", exact: true })
      .press("Enter");
    const tracks = frame.locator("#hear .track");
    await expect(tracks).toHaveCount(6);
    await expect(frame.locator("#offer")).toBeHidden();
    const fit = await frame.locator("#hear").evaluate(() => {
      const top = (el: Element) => el.getBoundingClientRect();
      // As tall as the screen's own buttons (All parts, under the tracks).
      const screenButton = top(document.getElementById("hear-all")!).height;
      return {
        wide: document.documentElement.scrollWidth - innerWidth,
        rows: [...document.querySelectorAll("#hear .track")].map((row) => ({
          over: row.scrollWidth - row.clientWidth,
          // The waveform under the name and the buttons.
          stacked:
            top(row.querySelector(".wave")!).top >=
            top(row.querySelector("span")!).bottom - 1,
          waveWide: top(row.querySelector(".wave")!).width,
          buttons: [...row.querySelectorAll("button")].map(
            (b) =>
              [Math.round(top(b).height), Math.round(screenButton)] as [
                number,
                number,
              ],
          ),
        })),
      };
    });
    expect(fit.wide).toBeLessThanOrEqual(0);
    for (const row of fit.rows) {
      expect(row.over).toBeLessThanOrEqual(0);
      expect(row.stacked).toBe(true);
      expect(row.waveWide).toBeGreaterThan(200);
      expect(row.buttons).toHaveLength(3);
      for (const [height, screenButton] of row.buttons)
        expect(height).toBeGreaterThanOrEqual(screenButton - 1);
    }
  });
});

/**
 * The Worker's offer with MuScriptor in it, held back until `arrive()`: a slow connection. The ticket and the notes are
 * answered here. Returns the tickets asked for.
 */
async function lateNotesOffer(page: import("@playwright/test").Page) {
  const { offered } = await standInStems(page);
  let arrive = () => {};
  const held = new Promise<void>((done) => (arrive = done));
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers": "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: import("@playwright/test").Route, json: unknown, status = 200) =>
    route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers }) : route.fulfill({ status, json, headers });
  await page.route("**/free/offer*", async (route) => {
    await held;
    return answer(route, {
      limit: 2,
      tiers: [{ model: "anthropic/claude-opus-5.5", effort: "medium", builds: 2 }],
      assists: { model: "deepseek/deepseek-v4.1-flash", effort: "medium", builds: 10 },
      packs: [],
      stems: { perDay: 10, visitorPerDay: 2 },
      notes: { perDay: 15 },
    });
  });
  const tickets: unknown[] = [];
  await page.route("**/free/notes/ticket", (route) => {
    if (route.request().method() === "POST") tickets.push(route.request().postDataJSON());
    return answer(route, { url: "https://notes.test/transcribe", token: "t" });
  });
  const at = (i: number) => 0.5 + i * 0.5;
  const notes = Array.from({ length: 16 }, (_, i) => [
    { midi: 36 + (i % 3) * 7, time: at(i), duration: 0.45, instrument: "electric_bass" },
    { midi: 60 + (i % 3) * 4, time: at(i), duration: 0.45, instrument: "acoustic_piano" },
  ]).flat();
  await page.route("https://notes.test/**", (route) =>
    route.request().method() === "POST"
      ? answer(route, { job: "job-1" }, 202)
      : answer(route, { notes, drums: [], beats: Array.from({ length: 16 }, (_, i) => at(i)), downbeats: [0, 4, 8, 12].map(at), meter: 4 }),
  );
  return { offered, tickets, arrive };
}

// 31 December 2026: on the live site the Worker's answer beat the tool's start by a tenth of a second. A visitor whose
// answer came later was never asked, and got the plainer notes.
test("a visitor whose offer comes late is still asked what is playing, while the song is being written down", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered, tickets, arrive } = await lateNotesOffer(page);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  const ask = frame.getByRole("dialog", { name: "What's playing in this song?" });
  // Two seconds late, and past the chords: the notes are being written already.
  await page.waitForTimeout(2_000);
  await expect(frame.locator("#status")).toContainText("Writing down", { timeout: 60_000 });
  await expect(ask).toHaveCount(0);
  arrive();
  await expect(ask).toBeVisible();
  // Asking sends nothing. The press does, once, and the song is written from the answer.
  expect(tickets).toEqual([]);
  for (const name of ["Piano", "Bass guitar"]) await setTick(ask.getByRole("checkbox", { name, exact: true }), true);
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down by MuScriptor", { timeout: 60_000 });
  expect(tickets).toHaveLength(1);
});

test("a late offer doesn't interrupt a song that is playing: its list waits in Settings", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered, tickets, arrive } = await lateNotesOffer(page);
  await page.goto("/templates/song-studio");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);
  await expect(frame.locator("#grid .bar").first()).toBeVisible({ timeout: 60_000 });
  await frame.locator("#play button").press("Enter");
  await expect(frame.locator("#time-now")).not.toHaveText("0:00");
  await expect(frame.locator("#set-heard")).toHaveCount(0);
  arrive();
  await expect(frame.locator("#set-heard")).toHaveCount(1);
  await expect(frame.getByRole("dialog", { name: "What's playing in this song?" })).toHaveCount(0);
  await frame.locator("#play button").press("Enter");
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.getByRole("region", { name: "Instruments in the song" })).toBeVisible();
  expect(tickets).toEqual([]);
});
