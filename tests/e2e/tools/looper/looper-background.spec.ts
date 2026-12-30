import { expect, test, type Page } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "../../helpers";

// Bryan, 10 December, Chrome on iPhone, the live site: Record worked, he switched apps, came back,
// and Record did nothing, with no sentence. After another app, WebKit can leave the tool's sound
// context paused ("interrupted"), with resume() never answering: the clock never beat, the template
// waited for its first beat forever, and the pedal stayed busy, ignoring every press. Here the
// tool's context is paused like that after a trip away; Record must say so, and work again once the
// sound can start.

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** In the tool's frame: remember its AudioContexts, and let the test make resume() hang. */
const STUCK_RESUME = `
  if (location.pathname.endsWith("/run.html")) {
    const resume = AudioContext.prototype.resume;
    window.__contexts = new Set();
    window.__stuck = false;
    AudioContext.prototype.resume = function () {
      window.__contexts.add(this);
      if (!window.__stuck) return resume.call(this);
      // Chromium starts a context made after a press on its own: hold it paused, like the phone.
      void this.suspend();
      return new Promise(() => {});
    };
  }
`;

/**
 * The page goes to another app and back; meanwhile the tool's sound is paused and won't resume.
 * `everything`: every context the tool makes from now on is stuck too (the phone won't let sound
 * start at all); otherwise only the ones it had, so a fresh context works (what the SDK makes).
 */
async function leaveAndComeBack(page: Page, everything = true) {
  const visibility = (state: "hidden" | "visible") =>
    Promise.all(
      page.frames().map((frame) =>
        frame
          .evaluate((value) => {
            Object.defineProperty(document, "visibilityState", {
              configurable: true,
              get: () => value,
            });
            Object.defineProperty(document, "hidden", {
              configurable: true,
              get: () => value === "hidden",
            });
            document.dispatchEvent(new Event("visibilitychange"));
          }, state)
          .catch(() => undefined),
      ),
    );
  await visibility("hidden");
  await toolRealm(page).evaluate(async (all) => {
    const w = window as unknown as {
      __contexts: Set<AudioContext>;
      __stuck: boolean;
    };
    if (all) w.__stuck = true;
    for (const context of w.__contexts) {
      context.resume = () => new Promise(() => {});
      await context.suspend();
    }
  }, everything);
  await visibility("visible");
}

async function openLooper(page: Page) {
  await page.addInitScript(STUCK_RESUME);
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill("180");
  await frame.locator("#bpm").press("Tab");
  return frame;
}

test("after another app paused the sound for good, Record records again on a fresh sound context, with no reload", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openLooper(page);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await frame.locator("#clear").click();
  await expect(frame.locator("#status")).toHaveText("Ready to record");

  await leaveAndComeBack(page, false);
  // The page asked its old context to resume when it came back; it never answers.
  await page.waitForTimeout(1_500);

  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await expect(frame.locator("#message")).toHaveText("");
  // The loop has a layer, and the tool's sound now runs on a new context.
  expect(
    await toolRealm(page).evaluate(() => ({
      layers: window.lab.looper.state.layers.length,
      contexts: (window as unknown as { __contexts: Set<AudioContext> })
        .__contexts.size,
    })),
  ).toEqual({ layers: 1, contexts: 2 });
});

test("pressed straight after coming back, Record still records: the old context gets a second, then a fresh one", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openLooper(page);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await frame.locator("#clear").click();
  await leaveAndComeBack(page, false);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await expect(frame.locator("#message")).toHaveText("");
});

// Every tool's clock and sound go through the same SDK path: a bare tool with a clock and a drone.
const CLOCK_AND_DRONE = toolFile(
  "clock-and-drone",
  `
  <button id="start">Start</button>
  <button id="drone">Drone</button>
  <pre id="out"></pre>
  <script>
    let beats = 0;
    lab.clock.bpm = 240;
    lab.clock.onBeat(() => { beats += 1; });
    window.__beats = () => beats;
    document.getElementById("start").onclick = () =>
      lab.clock.start().then(() => (document.getElementById("out").textContent = "started"),
        (error) => (document.getElementById("out").textContent = "error: " + error.message));
    document.getElementById("drone").onclick = () => { window.__drone = lab.sound.drone("A3"); };
  </script>`,
);

test("a metronome that was playing keeps beating after the sound context is replaced, with a drone sounding", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(STUCK_RESUME);
  await runTool(page, CLOCK_AND_DRONE);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Start" }).click();
  await expect(frame.locator("#out")).toHaveText("started");
  await frame.getByRole("button", { name: "Drone" }).click();
  const beats = () =>
    toolRealm(page).evaluate(() =>
      (window as unknown as { __beats: () => number }).__beats(),
    );
  await expect.poll(beats).toBeGreaterThan(2);

  await leaveAndComeBack(page, false);
  await page.waitForTimeout(1_500);
  const paused = await beats();
  await page.waitForTimeout(500);
  expect(await beats()).toBe(paused); // the old context is stuck: no beats

  // Any press brings the sound back on a fresh context; the clock goes on beating.
  await frame.locator("#out").click();
  await expect.poll(beats, { timeout: 5_000 }).toBeGreaterThan(paused + 2);
  expect(
    await toolRealm(page).evaluate(() => ({
      running: window.lab.clock.running,
      contexts: (window as unknown as { __contexts: Set<AudioContext> })
        .__contexts.size,
    })),
  ).toEqual({ running: true, contexts: 2 });
});

test("when the phone won't let sound start at all, Record says so instead of doing nothing, then records once it does", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openLooper(page);

  // Record works the first time.
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await frame.locator("#clear").click();
  await expect(frame.locator("#status")).toHaveText("Ready to record");

  await leaveAndComeBack(page);

  // Record: a sentence, not silence; and the pedal isn't left busy (a second press answers too).
  await frame.locator("#pedal").click();
  await expect(frame.locator("#message")).toContainText(
    "The sound didn't start",
    { timeout: 8_000 },
  );
  await expect(frame.locator("#status")).toHaveText("Ready to record");
  await frame.locator("#message").evaluate((el) => (el.textContent = ""));
  await frame.locator("#pedal").click();
  await expect(frame.locator("#message")).toContainText(
    "The sound didn't start",
    { timeout: 8_000 },
  );

  // The phone lets the sound go again: the next press records.
  await toolRealm(page).evaluate(() => {
    (window as unknown as { __stuck: boolean }).__stuck = false;
  });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await expect(frame.locator("#message")).toHaveText("");
});
