import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

/**
 * Every way the app opens a microphone, and every way that can fail, on a phone-sized screen:
 * lab.mic (the tools' broker), lab.looper and lab.takes. getUserMedia is mocked in the app page,
 * which is where the app opens the microphone for all three.
 *
 * Each failure must say what happened and what to do: never a bare "Couldn't open the microphone".
 *
 * The last tests play WebKit's own rule (iPhone app and Safari): on a page whose
 * `navigator.audioSession.type` is "playback", getUserMedia refuses with "AudioSession category is
 * not compatible with audio capture". On 1.0 (3) the app put its page back to playback whenever a
 * microphone closed, so the Looper's second open (Record after its permission check, or an overdub)
 * failed. services/sound/audio-session.ts now switches to play-and-record before every open.
 */

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

const PROBE = toolFile(
  "mic-error-probe",
  `
  <button id="mic">Mic</button>
  <button id="looper">Looper</button>
  <button id="overdub">Overdub</button>
  <button id="take">Take</button>
  <pre id="out"></pre>
  <script>
    const out = (value) => { document.getElementById("out").textContent = value; };
    const fail = (error) => out("error: " + error.message);
    document.getElementById("mic").onclick = () => lab.mic.start().then(() => out("mic on"), fail);
    document.getElementById("looper").onclick = () => lab.looper.record({ bars: 1, bpm: 240 }).then((r) => out("looper " + r.id), fail);
    document.getElementById("overdub").onclick = () => lab.looper.record().then((r) => out("overdub " + r.id), fail);
    document.getElementById("take").onclick = () => lab.takes.record({ name: "Probe" }).then((r) => out("take " + r.id), fail);
  </script>`,
  { permissions: ["microphone", "record"] },
);

/**
 * `refuse`: getUserMedia throws a DOMException with this name (and `message`). `webkit`: play WebKit's
 * audio-session rule with a stand-in `navigator.audioSession` that starts at "playback".
 */
async function mockMicrophone(
  page: Page,
  options: { refuse?: string; message?: string; webkit?: boolean },
) {
  await page.addInitScript((o) => {
    if (window.top !== window) return; // only the app page opens the microphone
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    const session = { type: "playback" };
    const log: string[] = [];
    (window as unknown as { __sessionLog: string[] }).__sessionLog = log;
    if (o.webkit)
      Object.defineProperty(navigator, "audioSession", {
        configurable: true,
        get: () => session,
      });
    devices.getUserMedia = async (constraints) => {
      if (o.webkit && constraints?.audio) {
        log.push(session.type);
        if (session.type === "playback" || session.type === "ambient")
          throw new DOMException(
            "AudioSession category is not compatible with audio capture.",
            "InvalidStateError",
          );
      }
      if (o.refuse) throw new DOMException(o.message ?? "refused", o.refuse);
      return real(constraints);
    };
  }, options);
}

const out = (page: Page) => toolFrame(page).locator("#out");
const press = (page: Page, name: string) =>
  toolFrame(page).getByRole("button", { name, exact: true }).click();

const CASES: { name: string; message?: string; says: RegExp }[] = [
  { name: "NotAllowedError", says: /blocked|permission/ },
  { name: "NotFoundError", says: /No microphone was found/ },
  { name: "NotReadableError", says: /in use by another app/ },
  { name: "AbortError", says: /in use by another app/ },
  {
    name: "OverconstrainedError",
    message: "deviceId",
    says: /isn't connected any more|Choose another/,
  },
  {
    name: "InvalidStateError",
    message: "AudioSession category is not compatible with audio capture.",
    says: /playback only/,
  },
  {
    name: "TypeError",
    message: "Something odd",
    says: /\(Something odd\).*(try again|reload)/,
  },
];

for (const path of ["mic", "looper", "take"] as const) {
  for (const failure of CASES) {
    test(`${path}: a ${failure.name} says what happened and what to do`, async ({
      page,
    }) => {
      await mockMicrophone(page, {
        refuse: failure.name,
        message: failure.message,
      });
      await runTool(page, PROBE);
      await press(
        page,
        path === "mic" ? "Mic" : path === "looper" ? "Looper" : "Take",
      );
      await expect(out(page)).toContainText("error: ");
      const text = (await out(page).textContent()) ?? "";
      expect(text).toMatch(failure.says);
      expect(text).not.toMatch(/Couldn't open the microphone/);
    });
  }
}

test("the Looper records, then overdubs, on a page that starts in playback (1.0 (3)'s failure)", async ({
  page,
}) => {
  await mockMicrophone(page, { webkit: true });
  await runTool(page, PROBE);
  await press(page, "Looper");
  await expect(out(page)).toContainText("looper layer-");
  // The first layer closes by itself (1 bar at 240 BPM), and the page goes back to playback.
  await expect(page.getByTestId("looper-panel")).toContainText("1 layer", {
    timeout: 10_000,
  });
  await press(page, "Overdub");
  await expect(out(page)).toContainText("overdub layer-");
  const log = await page.evaluate(
    () => (window as unknown as { __sessionLog: string[] }).__sessionLog,
  );
  expect(log.length).toBeGreaterThanOrEqual(2);
  expect(log.every((type) => type === "play-and-record")).toBe(true);
});

test("a tool's microphone opens again after it was stopped, on a page set to playback", async ({
  page,
}) => {
  await mockMicrophone(page, { webkit: true });
  await runTool(page, PROBE);
  await press(page, "Mic");
  await expect(out(page)).toContainText("mic on");
  await page
    .getByTestId("listening")
    .getByRole("button", { name: /Stop/ })
    .click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await page.waitForTimeout(300);
  // Clear the first "mic on", so the second open is the one checked. (Waiting on the old text sent
  // Take while the microphone was still reopening: the listening bar then moved the frame under the
  // click, and headless Chromium gave the click to the app page's iframe element, not the tool.)
  await toolFrame(page)
    .locator("#out")
    .evaluate((element) => (element.textContent = ""));
  await press(page, "Mic");
  await expect(out(page)).toHaveText("mic on");
  await expect(page.getByTestId("listening")).toBeVisible();
  await press(page, "Take");
  await expect(out(page)).toContainText("take ");
  // Each open, the second Mic's and the take's too, found the page set to play-and-record.
  const log = await page.evaluate(
    () => (window as unknown as { __sessionLog: string[] }).__sessionLog,
  );
  expect(log.length).toBeGreaterThanOrEqual(3);
  expect(log.every((type) => type === "play-and-record")).toBe(true);
});
