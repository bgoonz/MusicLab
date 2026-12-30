import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

// The automatic sound check (apps/web/src/sandbox/sound-check/sound-check.ts): the app plays chirps and finds them in
// what the microphone hears. loopback() joins the two in the page, so a real browser plays, hears and
// measures without a sound in the room. Without it Chromium's fake microphone plays its own A4 bursts and
// never hears the app, which is the "nothing was heard" case.

// A device that has never been checked (playwright.config.ts marks it checked for every other spec).
test.use({ storageState: { cookies: [], origins: [] } });

/** What the app page plays comes back through its microphone `delayMs` later, `level` as loud. */
const loopback = (page: Page, delayMs: number, level = 0.5) =>
  page.addInitScript(
    ({ delayMs, level }) => {
      if (window.top !== window) return;
      let room: { context: AudioContext; delay: DelayNode } | null = null;
      const connect = AudioNode.prototype.connect;
      const join = (from: AudioNode, to: AudioNode) =>
        connect.call(from, to as never);
      const heard = new WeakMap<
        BaseAudioContext,
        MediaStreamAudioDestinationNode
      >();
      AudioNode.prototype.connect = function (
        this: AudioNode,
        to: never,
        ...rest: never[]
      ) {
        const context = this.context as AudioContext;
        if (
          room &&
          (to as unknown) === context.destination &&
          context !== room.context
        ) {
          let tap = heard.get(context);
          if (!tap) {
            tap = context.createMediaStreamDestination();
            heard.set(context, tap);
            join(room.context.createMediaStreamSource(tap.stream), room.delay);
          }
          join(this, tap);
        }
        return connect.call(this, to, ...rest) as never;
      } as typeof connect;
      // A speaker, so the whole delay is the microphone's (late on an unnamed output would mean Bluetooth).
      navigator.mediaDevices.enumerateDevices = async () => [
        {
          kind: "audiooutput",
          deviceId: "default",
          groupId: "",
          label: "MacBook Pro Speakers",
          toJSON: () => ({}),
        },
      ];
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext();
        await context.resume();
        const delay = context.createDelay(1);
        delay.delayTime.value = delayMs / 1000;
        const gain = context.createGain();
        gain.gain.value = level;
        const out = context.createMediaStreamDestination();
        join(delay, gain);
        join(gain, out);
        room = { context, delay };
        return out.stream;
      };
    },
    { delayMs, level },
  );

// A tool that judges timing by ear: it starts its "clock" once its microphone has started.
const listener = `<button id="go">Start</button><output id="state">stopped</output><output id="latency"></output>
<output id="heard">0</output><script>
  const $ = (id) => document.getElementById(id);
  lab.mic.onOnset(() => { $("heard").textContent = Number($("heard").textContent) + 1; });
  $("go").addEventListener("click", async () => {
    $("state").textContent = "starting";
    await lab.mic.start();
    $("state").textContent = "playing";
    $("latency").textContent = String(Math.round(lab.mic.latency * 1000));
  });
</script>`;
const open = (
  page: Page,
  id = "listener",
  html = listener,
  permissions = ["microphone"],
) => runTool(page, toolFile(id, html, { permissions: permissions as never }));

const saved = (page: Page, key: string) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);

test("a tool that judges timing checks the sound by itself, then starts, and no tool asks again", async ({
  page,
}) => {
  await loopback(page, 120);
  await open(page);
  const frame = toolFrame(page);
  const cover = page.getByTestId("sound-check");
  await expect(cover).toHaveCount(0);
  await frame.locator("#go").click();
  await expect(cover).toContainText("Checking your sound");
  await expect(frame.locator("#state")).toHaveText("starting");
  await expect(frame.locator("#state")).toHaveText("playing", {
    timeout: 15_000,
  });
  await expect(cover).toHaveCount(0);
  // The delay put in, and what the browser adds without saying. The same number reaches the tool.
  const { latencyMs, source } = await saved(page, "practice-lab:mic-latency");
  expect(source).toBe("measured");
  expect(latencyMs).toBeGreaterThan(100);
  expect(latencyMs).toBeLessThan(300);
  await expect(frame.locator("#latency")).toHaveText(String(latencyMs));
  // The tool never heard the chirps as playing.
  await expect(frame.locator("#heard")).toHaveText("0");
  await expect(page.getByTestId("sound-check-bar")).toContainText(
    "Timing is set",
  );

  await open(page, "listener-2");
  await toolFrame(page).locator("#go").click();
  await expect(toolFrame(page).locator("#state")).toHaveText("playing", {
    timeout: 4_000,
  });
  await expect(toolFrame(page).locator("#latency")).toHaveText(
    String(latencyMs),
  );
});

test("when nothing is heard it asks for one side at the microphone, and goes on as soon as it hears", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const list = navigator.mediaDevices.enumerateDevices.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.enumerateDevices = async () => [
      ...(await list()).filter((device) => device.kind !== "audiooutput"),
      {
        kind: "audiooutput",
        deviceId: "default",
        groupId: "",
        label: "Headphones",
        toJSON: () => ({}),
      },
    ];
  });
  await open(page);
  const cover = page.getByTestId("sound-check");
  await toolFrame(page).locator("#go").click();
  await expect(cover).toContainText("Hold one side to the microphone", {
    timeout: 15_000,
  });
  // Skip starts the tool at once, on the device's own figures, with nothing made up.
  await page.getByTestId("sound-check-skip").click();
  await expect(toolFrame(page).locator("#state")).toHaveText("playing");
  await expect(cover).toHaveCount(0);
  expect(await saved(page, "practice-lab:mic-latency")).toBeNull();
  await expect(page.getByTestId("sound-check-bar")).toContainText(
    "hasn't been checked",
  );
  // Not asked again in the next tool.
  await open(page, "listener-2");
  await toolFrame(page).locator("#go").click();
  await expect(toolFrame(page).locator("#state")).toHaveText("playing", {
    timeout: 4_000,
  });
});

test("stopping the microphone stops the check", async ({ page }) => {
  await open(
    page,
    "stopper",
    listener +
      `<button id="stop">Stop</button><script>setTimeout(() => {}, 0); $("stop").addEventListener("click", () => lab.mic.stop());
      $("go").addEventListener("click", () => setTimeout(() => lab.mic.stop(), 2500));</script>`,
  );
  await toolFrame(page).locator("#go").click();
  await expect(page.getByTestId("sound-check")).toBeVisible();
  await expect(page.getByTestId("sound-check")).toHaveCount(0, {
    timeout: 6_000,
  });
  await expect(page.getByTestId("listening")).toHaveCount(0);
});

test("a tool that only listens for pitch is never checked", async ({
  page,
}) => {
  await open(
    page,
    "pitch-probe",
    `<button id="go">Start</button><output id="state"></output><script>
    lab.mic.onPitch(() => {});
    document.getElementById("go").addEventListener("click", async () => { await lab.mic.start(); document.getElementById("state").textContent = "playing"; });
  </script>`,
  );
  await toolFrame(page).locator("#go").click();
  await expect(toolFrame(page).locator("#state")).toHaveText("playing");
  await expect(page.getByTestId("sound-check")).toHaveCount(0);
  await expect(page.getByTestId("sound-check-bar")).toHaveCount(0);
});

test("a device's measured latency reaches tools that listen, and only those", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "practice-lab:mic-latency",
      JSON.stringify({
        latencyMs: 42,
        source: "measured",
        at: new Date().toISOString(),
      }),
    ),
  );
  const show = `<output id="now"></output><script>document.getElementById("now").textContent = String(Math.round(lab.mic.latency * 1000));</script>`;
  await open(page, "latency-probe", show + listener);
  await expect(toolFrame(page).locator("#now")).toHaveText("42");
  await expect(page.getByTestId("sound-check-bar")).toHaveCount(0);
  await open(page, "latency-quiet", show, []);
  await expect(toolFrame(page).locator("#now")).toHaveText("0");
});

const ask = (
  call: string,
) => `<button id="go">Check</button><output id="out">…</output><script>
  document.getElementById("go").addEventListener("click", async () => {
    const out = document.getElementById("out");
    try { const r = await ${call}; out.textContent = r === null ? "null" : r.ok === false ? r.reason + " " + r.heard + "/" + r.clicks : "ok"; }
    catch (e) { out.textContent = "error " + e.message; }
  });
</script>`;

test("lab.mic.calibrate runs the check, and says so when it heard nothing, with the details to send", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, "calibrate-check", ask("lab.mic.calibrate()"));
  await toolFrame(page).locator("#go").click();
  await expect(page.getByTestId("listening")).toContainText(
    "Listening to the microphone",
  );
  await expect(toolFrame(page).locator("#out")).toHaveText(
    /^not-heard \d+\/5$/,
    { timeout: 60_000 },
  );
  await expect(page.getByTestId("listening")).toHaveCount(0);
  expect(await saved(page, "practice-lab:mic-latency")).toBeNull();
  const bar = page.getByTestId("sound-check-bar");
  await expect(bar.getByRole("button", { name: "Try again" })).toBeVisible();
  await bar.getByRole("button", { name: "Details" }).click();
  await expect(page.getByTestId("sound-check-details")).toContainText(
    "rounds:",
  );
  await bar.getByRole("button", { name: "Close" }).click();
  await expect(bar).not.toContainText("Try again");
});

test("lab.timing.measure checks the sound for a tool that only takes taps", async ({
  page,
}) => {
  await loopback(page, 120);
  await open(page, "tap-tool", ask("lab.timing.measure()"), []);
  await toolFrame(page).locator("#go").click();
  await expect(page.getByTestId("sound-check")).toBeVisible();
  await expect(toolFrame(page).locator("#out")).toHaveText("ok", {
    timeout: 15_000,
  });
});

test("lab.mic.calibrate needs the microphone permission unless it's from a press", async ({
  page,
}) => {
  await open(
    page,
    "calibrate-denied",
    `<output id="out">…</output><script>lab.mic.calibrate().catch((e) => { document.getElementById("out").textContent = e.message; });</script>`,
    [],
  );
  await expect(toolFrame(page).locator("#out")).toHaveText(
    /needs "microphone" in its manifest permissions/,
  );
});
