import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { status, toolFrame } from "./helpers";

// Song Studio (docs/plans/song-studio.md): open a song, get its key, tempo, sections and chords,
// then a written score. The recording is the chord test set's 30-second strummed song.

const FIXTURES = new URL("../fixtures/chords/", import.meta.url);

test("a song gives its key, tempo, sections and chords, then a score to save", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "01-strum-pop-c.mp3",
    mimeType: "audio/mpeg",
    buffer: readFileSync(fileURLToPath(new URL("01-strum-pop-c.mp3", FIXTURES))),
  });
  // It listens by itself once the song is open.
  await expect(frame.locator("#key")).toHaveText("C major", { timeout: 60_000 });
  const answer = JSON.parse(
    readFileSync(fileURLToPath(new URL("01-strum-pop-c.json", FIXTURES)), "utf8"),
  ) as { bpm: number; bars: number };
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm} BPM`);
  await expect(frame.locator("#bars")).toHaveText(String(answer.bars));
  await expect(frame.locator("#progression")).toContainText("Main progression: C");
  const sections = frame.locator("#sections button");
  expect(await sections.count()).toBeGreaterThan(0);
  await expect(frame.locator("#lanes")).toContainText("C");

  // A section loops when pressed.
  await sections.first().press("Enter");
  await expect(sections.first()).toHaveAttribute("aria-pressed", "true");

  // The score: notes heard, written on the bars, drawn, and offered as files.
  await frame.getByRole("button", { name: "Write the score" }).press("Enter");
  await expect(frame.locator("#score-status")).toContainText("bars,", { timeout: 120_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.getByRole("button", { name: "Save as MusicXML" })).toBeVisible();
  await expect(frame.getByRole("button", { name: "Save as MIDI" })).toBeVisible();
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
  const song = readFileSync(fileURLToPath(new URL("01-strum-pop-c.mp3", FIXTURES)));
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
      size: song.length,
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
    .setInputFiles({ name: "01-strum-pop-c.mp3", mimeType: "audio/mpeg", buffer: song });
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
  await expect(frame.locator("#drums-choice")).toBeVisible();
  await frame.getByRole("button", { name: "Write the score" }).press("Enter");
  await expect(frame.locator("#score-status")).toContainText("bars,", { timeout: 200_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator("#sheet")).toContainText("Drums");
});
});
