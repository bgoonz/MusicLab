import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { CHROMIUM_MUTE } from "../../../mute";
import { status, toolFrame } from "../../helpers";

// The Looper plan's B2 (11 December): after a layer, one line under the pedal says what just happened.
// Here the fake microphone sends silence, so the take is almost silent and the pedal says so.

/** Four seconds of digital silence (it repeats), 48 kHz mono. */
function silentFile() {
  const dir = join(tmpdir(), "practice-lab-looper-messages");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "silence.wav");
  const rate = 48_000;
  const bytes = rate * 4 * 2;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(bytes, 40);
  writeFileSync(path, Buffer.concat([header, Buffer.alloc(bytes)]));
  return path;
}

test.use({
  // Tall enough that nothing moves under the length chips while the page settles (as in
  // looper-bug-hunt.spec.ts).
  viewport: { width: 1280, height: 2000 },
  launchOptions: {
    args: [
      "--autoplay-policy=no-user-gesture-required",
      CHROMIUM_MUTE,
      "--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND",
      "--site-per-process",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-audio-capture=${silentFile()}`,
    ],
  },
});

test("a silent take: the pedal says the layer is almost silent and how to fix it", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill("240");
  await frame.locator("#bpm").press("Tab");
  await frame.locator("#pedal").press("Enter");
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await expect(frame.locator("#message")).toHaveText(
    "That layer is almost silent. Check the input under Input, then Undo and try again.",
  );
});
