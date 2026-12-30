import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { runTool, toolFile, toolFrame } from "../../helpers";

// A quiet microphone (Bryan, 10 December: "it picks up my voice extremely faintly, but in playback
// you basically can't hear it"). The app page's microphone is a 440 Hz tone at -30 dBFS, about what a
// dynamic microphone gives with no preamp gain; the recorded layer must come back at -6 dBFS
// (services/recordings/makeup-gain.ts), with no clipping.

const PROBE = toolFile(
  "looper-level",
  `
  <button id="record">Record</button>
  <pre id="out"></pre>
  <script>
    const out = (value) => { document.getElementById("out").textContent = value; };
    document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240 }).then((r) => out("started " + r.id), (error) => out("error: " + error.message));
  </script>`,
  { permissions: ["record"] },
);

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

async function quietMicrophone(page: Page, level: number) {
  await page.addInitScript((amplitude) => {
    if (window.top !== window) return;
    const devices = navigator.mediaDevices;
    devices.getUserMedia = async () => {
      const context = new AudioContext();
      await context.resume();
      const tone = context.createOscillator();
      tone.frequency.value = 440;
      const gain = context.createGain();
      gain.gain.value = amplitude;
      const out = context.createMediaStreamDestination();
      tone.connect(gain).connect(out);
      tone.start();
      const stream = out.stream;
      const track = stream.getAudioTracks()[0]!;
      const stop = track.stop.bind(track);
      track.stop = () => {
        stop();
        void context.close();
      };
      return stream;
    };
  }, level);
}

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

test("a quiet microphone's loop plays back at -6 dBFS, not at the level it was heard", async ({
  page,
}) => {
  await quietMicrophone(page, 0.03);
  await runTool(page, PROBE);
  await toolFrame(page).getByRole("button", { name: "Record" }).click();
  await expect(toolFrame(page).locator("#out")).toContainText("started layer-");
  await expect(page.getByTestId("looper-panel")).toContainText("1 layer", {
    timeout: 10_000,
  });
  const peak = await toolRealm(page).evaluate(
    () => window.lab.looper.state.layers[0]!.peak,
  );
  // -6 dBFS is 0.501. Never above it (no clipping), and far above the 0.03 that came in.
  expect(peak).toBeGreaterThan(0.45);
  expect(peak).toBeLessThanOrEqual(0.502);
});
