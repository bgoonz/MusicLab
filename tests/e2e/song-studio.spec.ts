import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { status, toolFrame } from "./helpers";

// Song Studio (docs/plans/song-studio.md): open a song, get its key, tempo, sections and chords,
// then a written score. The recording is the chord test set's 30-second strummed song.

const FIXTURES = new URL("../fixtures/chords/", import.meta.url);

// A press on Open opens the file chooser at once. Intercepting it keeps headless Chromium from cancelling it.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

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
  await expect(frame.locator("#lanes")).toContainText("C");
  const sheet = frame.locator("#page");
  await expect(sheet).toHaveAttribute("alt", /lead sheet, page 1/);
  expect(await sheet.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(500);

  // A press fixes the tempo, and back.
  await frame.getByRole("button", { name: "Double tempo" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm * 2} BPM`);
  await frame.getByRole("button", { name: "Half tempo" }).press("Enter");
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm} BPM`);
  await frame.getByLabel("Beats in a bar").selectOption("3/4");
  await expect(frame.locator("#meter")).toHaveText("3/4");
  await frame.getByLabel("Beats in a bar").selectOption("");
  await expect(frame.locator("#meter")).toHaveText("4/4");

  // The chord chart, as a PDF.
  await frame.getByRole("button", { name: "Chords", exact: true }).press("Enter");
  await expect(sheet).toHaveAttribute("alt", /chord chart, page 1/);
  await frame.getByRole("button", { name: "Save as PDF" }).press("Enter");
  const download = page.waitForEvent("download");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/chords\.pdf$/);
  expect(readFileSync((await file.path())!).subarray(0, 5).toString()).toBe("%PDF-");

  // The score to play from, and its PDF.
  await frame.getByRole("button", { name: "Full score" }).press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.getByRole("button", { name: "Save as MusicXML" })).toBeVisible();
  await expect(frame.getByRole("button", { name: "Save as MIDI" })).toBeVisible();

  // A section loops when pressed.
  const sections = frame.locator("#sections button");
  expect(await sections.count()).toBeGreaterThan(0);
  await sections.first().press("Enter");
  await expect(sections.first()).toHaveAttribute("aria-pressed", "true");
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
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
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

/** Four stems for a 96 BPM song: a sung line, a bass note a bar, kick, snare and hi-hat, and silence. */
function stems(seconds: number) {
  const rate = 22_050;
  const n = Math.round(seconds * rate);
  const beat = 60 / 96;
  const tone = (out: Float32Array, at: number, length: number, hz: number, gain: number) => {
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate;
      const k = Math.round(at * rate) + i;
      if (k >= n) break;
      const fade = Math.min(1, t / 0.01, (length - t) / 0.03);
      out[k]! += gain * fade * (Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t));
    }
  };
  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
  const vocals = new Float32Array(n);
  const bass = new Float32Array(n);
  const drums = new Float32Array(n);
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let b = 0; b * beat < seconds - 1; b++) {
    const at = b * beat;
    tone(vocals, at, beat * 0.9, hz([72, 74, 76, 79][b % 4]!), 0.3);
    if (b % 4 === 0) tone(bass, at, beat * 3.8, hz([36, 43, 45, 41][(b / 4) % 4]!), 0.4);
    // Kick on 1 and 3, snare on 2 and 4, a hat on every eighth.
    for (let i = 0; i < 0.12 * rate; i++) {
      const k = Math.round(at * rate) + i;
      if (k >= n) break;
      const t = i / rate;
      if (b % 2 === 0) drums[k]! += 0.8 * Math.exp(-t * 30) * Math.sin(2 * Math.PI * 60 * t);
      else drums[k]! += 0.5 * Math.exp(-t * 35) * Math.sin(2 * Math.PI * 400 * t + 3 * noise());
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
  return { vocals, bass, drums, other: new Float32Array(n), rate };
}

test("a separated song plays without a part and gets a drum part in its score", async ({ page }) => {
  test.setTimeout(240_000);
  const recording = song();
  const set = stems(43);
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
  await expect(frame.locator("#key")).toHaveText("C major", { timeout: 60_000 });

  // The parts are there: the tool's buttons and the player's levels.
  await expect(frame.locator("#hear")).toBeVisible();
  await expect(page.getByTestId("media-stems")).toBeAttached();
  const player = page.locator('[data-testid="media-panel"] video');
  const whole = await player.getAttribute("src");
  const vocals = frame.getByRole("button", { name: "Vocals" });
  await vocals.press("Enter");
  await expect(vocals).toHaveAttribute("aria-pressed", "false");
  // The player now plays a mix of the other three, still the same length.
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).not.toBe(whole);
  await expect
    .poll(() => player.evaluate((el: HTMLVideoElement) => Math.round(el.duration)))
    .toBeGreaterThan(40);
  await frame.getByRole("button", { name: "All", exact: true }).press("Enter");
  await expect.poll(() => player.getAttribute("src"), { timeout: 30_000 }).toBe(whole);

  // The score: each line from its own part, and a drum part.
  await expect(frame.locator("#status")).toContainText("Written down", { timeout: 200_000 });
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#drums-choice")).toBeVisible();
  await frame.getByRole("button", { name: "Full score" }).press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#sheet")).toContainText("Drums");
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
 * a zip of four parts. Returns the tickets asked for and how many songs were sent.
 */
async function standInStems(page: import("@playwright/test").Page) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers": "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: import("@playwright/test").Route, json: unknown) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({ json, headers: cors });
  const offered = page.waitForRequest("**/free/offer*", { timeout: 30_000 }).catch(() => null);
  // The whole offer (the app reads all of it), with separating set up.
  await page.route("**/free/offer*", (route) =>
    answer(route, {
      limit: 2,
      tiers: [{ model: "anthropic/claude-opus-5.5", effort: "medium", builds: 2 }],
      assists: { model: "deepseek/deepseek-v4.1-flash", effort: "medium", builds: 10 },
      packs: [],
      stems: { perDay: 20, visitorFree: 5, accountFree: 10, priceMicro: 50_000 },
    }),
  );
  await page.route("**/free/stems/status", (route) =>
    answer(route, { pay: "free", left: 5, of: 5, signedIn: false }),
  );
  const sent = { tickets: [] as unknown[], uploads: 0 };
  await page.route("**/free/stems/ticket", (route) => {
    if (route.request().method() === "POST") sent.tickets.push(route.request().postDataJSON());
    return answer(route, { url: "https://stems.test/separate", pay: "free", token: "t", expires: 0 });
  });
  const set = stems(43);
  const zip = storedZip(
    Object.fromEntries(
      (["vocals", "drums", "bass", "other"] as const).map((name) => [
        `${name}.wav`,
        wav(set[name], set.rate),
      ]),
    ),
  );
  await page.route("https://stems.test/**", (route) => {
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    sent.uploads += 1;
    return route.fulfill({
      status: 200,
      headers: { ...cors, "Content-Type": "application/zip" },
      body: zip,
    });
  });
  return { offered, sent };
}

const NO_WORKER =
  "This app has no Worker address, so it offers no separating: run with E2E_FREE_API=https://free.test.";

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

  // Before the press: what leaves the device and what it costs, in the tool, and nothing sent.
  const separateButton = frame.getByRole("button", { name: "Separate the instruments" });
  await expect(separateButton).toBeVisible({ timeout: 60_000 });
  await expect(frame.locator("#parts-help")).toContainText("deleted there straight after");
  await expect(frame.locator("#parts-status")).toHaveText(
    "5 of 5 free separations left without an account.",
  );
  expect(sent.tickets).toEqual([]);

  // One press: the song goes at once, and the parts come back.
  await separateButton.press("Enter");
  await expect(frame.locator("#hear")).toBeVisible({ timeout: 60_000 });
  expect(sent.uploads).toBe(1);
  expect(sent.tickets).toEqual([
    { expect: "free", device: expect.stringMatching(/^[\w-]{16,64}$/) },
  ]);
  await expect(page.getByTestId("media-stems-separate")).toHaveCount(0);
});

// A tool the app didn't write (here the Workshop's copy, which AI can change) can't send a song on a press
// of its own: the player opens its Instruments, and its own button is the one press.
test("in a tool that can be changed, the player's own button sends the song", async ({ page }) => {
  test.setTimeout(240_000);
  const { offered, sent } = await standInStems(page);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(song());
  test.skip(!(await offered), NO_WORKER);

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
});
