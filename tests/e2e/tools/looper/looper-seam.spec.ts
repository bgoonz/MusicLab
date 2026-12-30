import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { CHROMIUM_MUTE } from "../../../mute";
import { runTool, toolFile, toolFrame } from "../../helpers";

// Bryan, 11 December: "when the loop is recorded, we should trim the relative silence on either side
// of the recording", so a loop played straight through comes round with no pause before the restart.
// The fake microphone here strums without ever stopping (each note rings into the next), so every recorded
// loop should hold sound from end to end (docs/plans/looper-seamless.md, A5). First run 11 December: with
// the old trim rule (A1 reverted) the two-bar loop had 0.044 s of dead silence at its end (one bucket of
// its waveform) and failed; the free loop, strummed right up to the press, passes either way.

/** Strums that never stop: a note every 0.5 s that dies away 20 dB by the next, 4 s (it repeats seamlessly). */
function toneFile() {
  const dir = join(tmpdir(), "practice-lab-looper-seam");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "strums.wav");
  const rate = 48_000;
  const beat = rate / 2;
  const samples = new Int16Array(rate * 4);
  for (let i = 0; i < samples.length; i++) {
    const into = i % beat;
    const level = 0.4 * 10 ** (-into / beat) * Math.min(1, into / 96);
    samples[i] = Math.round(
      level * 32767 * Math.sin((2 * Math.PI * 196 * i) / rate),
    );
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.byteLength, 40);
  writeFileSync(path, Buffer.concat([header, Buffer.from(samples.buffer)]));
  return path;
}

test.use({
  launchOptions: {
    args: [
      "--autoplay-policy=no-user-gesture-required",
      CHROMIUM_MUTE,
      "--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND",
      "--site-per-process",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-audio-capture=${toneFile()}`,
    ],
  },
});

const PROBE = toolFile(
  "looper-seam",
  `
  <button id="bars">Bars</button>
  <button id="free">Free</button>
  <button id="finish">Finish</button>
  <pre id="out"></pre>
  <script>
    const out = (value) => { document.getElementById("out").textContent = value; };
    const fail = (error) => out("error: " + error.message);
    document.getElementById("bars").onclick = () =>
      lab.looper.clear().then(() => lab.looper.record({ bars: 2, bpm: 90, beatsPerBar: 4, playAfter: false })).then(() => out("recording"), fail);
    document.getElementById("free").onclick = () =>
      lab.looper.clear().then(() => lab.looper.record({ bars: null, quantize: "none", playAfter: false })).then(() => out("recording"), fail);
    document.getElementById("finish").onclick = () => lab.looper.finish().then(() => out("finished"), fail);
  </script>`,
  { permissions: ["record"] },
);

const realm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** The one layer's waveform (120 buckets) and the loop's length, once it is kept and cleaned. */
async function layerShape(page: Page) {
  await expect
    .poll(
      async () =>
        await realm(page).evaluate(() => window.lab.looper.state.status),
      { timeout: 8_000 },
    )
    .toBe("stopped");
  // The take is cleaned in a worker a moment after it is kept.
  await page.waitForTimeout(800);
  return realm(page).evaluate(async () => {
    const state = window.lab.looper.state;
    const layer = state.layers[0]!;
    return {
      length: state.length,
      peaks: await window.lab.looper.peaks(layer.id),
    };
  });
}

/** Seconds of dead silence (the trim mutes to exactly zero) at the start and the end. */
function edges(shape: { length: number; peaks: number[] }) {
  const quiet = (p: number) => p < 0.002;
  let head = 0;
  while (head < shape.peaks.length && quiet(shape.peaks[head]!)) head++;
  let tail = 0;
  while (
    tail < shape.peaks.length &&
    quiet(shape.peaks[shape.peaks.length - 1 - tail]!)
  )
    tail++;
  const bucket = shape.length / shape.peaks.length;
  return {
    head: head * bucket,
    tail: tail * bucket,
    gap: (head + tail) * bucket,
  };
}

test("a loop played straight through has no silence at its seam: two bars", async ({
  page,
}) => {
  await runTool(page, PROBE);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Bars" }).click();
  await expect(frame.locator("#out")).toHaveText("recording");
  const shape = await layerShape(page);
  const seam = edges(shape);
  console.log("bars seam", JSON.stringify(seam), shape.length);
  expect(seam.gap).toBeLessThan(0.03);
});

test("a loop played straight through has no silence at its seam: free, closed by a press", async ({
  page,
}) => {
  await runTool(page, PROBE);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Free" }).click();
  await expect(frame.locator("#out")).toHaveText("recording");
  await page.waitForTimeout(2_000);
  await frame.getByRole("button", { name: "Finish" }).click();
  const shape = await layerShape(page);
  const seam = edges(shape);
  console.log("free seam", JSON.stringify(seam), shape.length);
  expect(seam.gap).toBeLessThan(0.03);
});
