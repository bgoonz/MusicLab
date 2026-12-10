import { devices, expect, test, type Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../mute";
import { toolFrame } from "./helpers";

// Bryan, 10 December: on his iPhone the Looper's "With a click" Record and the Polyrhythm Trainer's play
// did nothing. lab.clock.start() never sent a beat in WebKit. A clock tool must count in and run here.
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(MUTE_SCRIPT); // WebKit has no mute switch (tests/mute.ts).
});

test("Standard Metronome's clock starts and runs in WebKit", async ({ page }) => {
  await page.goto("/templates/standard-metronome");
  const view = toolFrame(page);
  await view.getByRole("button", { name: "Play" }).click();
  await expect(view.locator("#status")).toContainText("Bar 2", {
    timeout: 10_000,
  });
  await view.getByRole("button", { name: "Stop" }).click();
});

test("the Polyrhythm Trainer counts in and plays in WebKit", async ({ page }) => {
  await page.goto("/templates/polyrhythm-trainer");
  const view = toolFrame(page);
  await view.locator("lab-play-button button").click();
  await expect(view.getByText(/Cycle \d/).first()).toBeVisible({
    timeout: 10_000,
  });
});

/** The tool's own page (the sandbox frame), where lab lives. */
const realm = (page: Page) =>
  page.frames().find((frame) => frame.url().includes("/run"))!;

test("Improv Jam's band starts and keeps time in WebKit", async ({ page }) => {
  await page.goto("/templates/improv-jam-tracks");
  const view = toolFrame(page);
  await expect(view.locator("lab-play-button button")).toBeVisible();
  await realm(page).evaluate(() => {
    const w = window as unknown as {
      __beats: number;
      lab: { clock: { onBeat(cb: () => void): unknown } };
    };
    w.__beats = 0;
    w.lab.clock.onBeat(() => {
      w.__beats += 1;
    });
  });
  await view.locator("lab-play-button button").click();
  await expect
    .poll(() => realm(page).evaluate(() => (window as unknown as { __beats: number }).__beats), {
      timeout: 10_000,
    })
    .toBeGreaterThan(4);
});

/** A microphone that plays a quiet tone: WebKit has no fake capture device. In the app page only. */
const FAKE_MIC = () => {
  if (window.top !== window) return;
  // An own property doesn't take in WebKit: replace it on the prototype.
  const fake = async () => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    const level = context.createGain();
    level.gain.value = 0.1;
    const out = context.createMediaStreamDestination();
    tone.connect(level).connect(out);
    tone.start();
    void context.resume();
    return out.stream;
  };
  Object.defineProperty(MediaDevices.prototype, "getUserMedia", {
    configurable: true,
    writable: true,
    value: fake,
  });
  // And the browser says it's allowed, as it does once the musician has said yes.
  const permissions = navigator.permissions;
  const query = permissions.query.bind(permissions);
  const granted = {
    state: "granted",
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
  } as unknown as PermissionStatus;
  try {
    Object.defineProperty(permissions, "query", {
      configurable: true,
      value: (descriptor: PermissionDescriptor) =>
        descriptor.name === ("microphone" as PermissionName)
          ? Promise.resolve(granted)
          : query(descriptor),
    });
  } catch {
    /* then the first press asks, and the second records */
  }
};

test("the Looper's \"With a click\" Record counts in and records in WebKit", async ({
  page,
}) => {
  await page.addInitScript(FAKE_MIC);
  await page.goto("/templates/looper");
  const view = toolFrame(page);
  const pedal = view.locator("#pedal");
  const status = view.locator("#status");
  await expect(status).toHaveText("Ready to record");
  await pedal.click();
  // The first press may only ask for the microphone: then one more press starts it.
  const started = /Get ready|Recording/;
  await expect(async () => {
    const text = (await status.textContent()) ?? "";
    if (!started.test(text)) {
      const hint = (await view.locator("body").textContent()) ?? "";
      if (/Press Record again/.test(hint)) await pedal.click();
    }
    await expect(status).toHaveText(started, { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(status).toHaveText(/Recording|Playing/, { timeout: 10_000 });
  await expect(status).toHaveText("Playing", { timeout: 15_000 });
});
