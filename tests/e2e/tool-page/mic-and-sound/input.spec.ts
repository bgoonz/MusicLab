import { expect, test, type Page } from "@playwright/test";
import {
  consolePanel,
  openCode,
  runTool,
  toolFile,
  toolFrame,
} from "../../helpers";

// Chromium's fake microphone plays A4 bursts (see playwright.config.ts).

const LISTENER = `
  <button id="listen">Listen</button>
  <output id="pitch">–</output>
  <output id="onsets">0</output>
  <output id="error"></output>
  <script>
    let onsets = [];
    document.getElementById("listen").addEventListener("click", async () => {
      try {
        await lab.mic.start();
        lab.mic.onPitch((p) => { document.getElementById("pitch").textContent = p.note + " " + p.cents; });
        lab.mic.onOnset((o) => {
          onsets.push(o.time);
          document.getElementById("onsets").textContent = String(onsets.length);
          document.getElementById("onsets").dataset.times = onsets.map((t) => (t - onsets[0]).toFixed(3)).join(" ");
        });
      } catch (error) {
        document.getElementById("error").textContent = error.message;
      }
    });
  </script>`;

/** The most of `beats` bursts in a row, 0.5 s apart, that have an attack within 30 ms of one even beat. */
const inTime = (times: number[], beats: number) =>
  Math.max(
    0,
    ...times.map(
      (from) =>
        Array.from({ length: beats }, (_, n) => from + n * 0.5).filter((at) =>
          times.some((t) => Math.abs(t - at) < 0.03),
        ).length,
    ),
  );

/** How many bursts have an attack 0.5 s after theirs, within 35 ms: step by step, so sound lost on the way can't add up. */
function evenSteps(times: number[]) {
  let steps = 0;
  let last = -1;
  for (const at of times) {
    if (at - last < 0.3) continue; // the same burst again
    if (!times.some((t) => Math.abs(t - at - 0.5) < 0.035)) continue;
    steps++;
    last = at;
  }
  return steps;
}

/** When each attack was, from the first (s). */
const attacks = async (page: Page) =>
  ((await toolFrame(page).locator("#onsets").getAttribute("data-times")) ?? "")
    .split(" ")
    .filter(Boolean)
    .map(Number);

/** A note whose sound breaks off for a moment counts twice (known: docs/gotchas/app-sdk-tools.md): see if it gets worse. */
function logExtra(what: string, times: number[]) {
  const bursts = Math.round((times.at(-1) ?? 0) / 0.5) + 1;
  console.log(
    `${what}: ${Math.max(0, times.length - bursts)} extra attacks in ${bursts} bursts (${times.join(" ")})`,
  );
}

test("a tool with the microphone permission hears pitch and attacks in the sandbox", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("mic-check", LISTENER, { permissions: ["microphone"] }),
  );
  const frame = toolFrame(page);
  await frame.locator("#listen").click();
  await expect(frame.locator("#error")).toHaveText("");
  await expect(frame.locator("#pitch")).toHaveText(/^A4 -?[0-5]$/, {
    timeout: 8_000,
  });
  // Bursts start every 0.5 s: four in time. A busy computer drops some of its sound now and then, so a burst can go
  // missing or count twice: what lies between the beats doesn't matter.
  await expect
    .poll(async () => inTime(await attacks(page), 4), { timeout: 15_000 })
    .toBe(4);
  logExtra("microphone", await attacks(page));
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
});

test("an attack keeps its time when the audio is held up just as it is heard", async ({
  page,
}) => {
  // Beside the app's own listening: 60 ms of work on the audio thread as every other burst starts. Its clock
  // stands still meanwhile, and an attack dated from it then was late by all of that: a limping beat.
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const busy = `registerProcessor("busy", class extends AudioWorkletProcessor {
      constructor() { super(); this.quiet = 0; this.count = 0; this.bursts = 0; }
      process([[sound]]) {
        if (!sound) return true;
        if (!sound.some((v) => Math.abs(v) > 0.05)) this.quiet++;
        else {
          if (this.quiet > 30 && ++this.bursts % 2) this.count = 3;
          this.quiet = 0;
        }
        // Three blocks in, the detector has just sent the attack.
        if (this.count && --this.count === 0) for (const until = Date.now() + 60; Date.now() < until; );
        return true;
      }
    });`;
    const { createMediaStreamSource } = AudioContext.prototype;
    AudioContext.prototype.createMediaStreamSource = function (stream) {
      const source = createMediaStreamSource.call(this, stream);
      void this.audioWorklet
        .addModule(
          URL.createObjectURL(new Blob([busy], { type: "text/javascript" })),
        )
        .then(() => {
          source
            .connect(new AudioWorkletNode(this, "busy"))
            .connect(this.destination);
          document.documentElement.dataset.heldUp = "yes";
        });
      return source;
    };
  });
  await runTool(
    page,
    toolFile("mic-busy", LISTENER, { permissions: ["microphone"] }),
  );
  await toolFrame(page).locator("#listen").click();
  await expect(page.locator("html")).toHaveAttribute("data-held-up", "yes");
  const sinceFirst = async () => (await attacks(page)).at(-1) ?? 0;
  await expect.poll(sinceFirst, { timeout: 15_000 }).toBeGreaterThan(3.7);
  // The first eight bursts, judged once: later on a limping beat can fall into step by chance.
  const first = (await attacks(page)).filter((t) => t < 3.7);
  logExtra("held up", first);
  // Seven steps when nothing is lost (six on GitHub once); with every other one late it was three at most.
  expect(evenSteps(first)).toBeGreaterThanOrEqual(5);
});

test("the app shows when it's listening, and its stop button stops the tool's input", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "mic-indicator",
      `${LISTENER}
    <output id="active">off</output>
    <script>lab.mic.onChange((on) => { document.getElementById("active").textContent = on ? "on" : "off"; });</script>`,
      { permissions: ["microphone"] },
    ),
  );
  await expect(page.getByTestId("permissions")).toHaveText(
    "Uses the microphone",
  );
  await expect(page.getByTestId("listening")).toHaveCount(0);
  const frame = toolFrame(page);
  await frame.locator("#listen").click();
  await expect(frame.locator("#active")).toHaveText("on");
  await expect(page.getByTestId("listening")).toContainText(
    "Listening to the microphone",
  );
  await page.getByRole("button", { name: "Stop mic" }).click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await expect(frame.locator("#active")).toHaveText("off");
});

// From the UX research of 7 December 2026 (ux-research/RANKED.md).
test("the listening sign shows how loud the microphone hears you", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "mic-level",
      `<button id="go">Listen</button><script>document.getElementById("go").onclick = () => lab.mic.start();</script>`,
      { permissions: ["microphone"] },
    ),
  );
  await toolFrame(page).locator("#go").click();
  const sign = page.getByTestId("listening");
  await expect(sign).toBeVisible();
  const meter = sign.getByTestId("mic-level");
  await expect(meter).toBeVisible();
  // The test microphone plays bursts of A4: the bar moves.
  await expect
    .poll(
      () =>
        meter
          .locator("span")
          .evaluate((bar) =>
            Number((bar as HTMLElement).style.getPropertyValue("--level") || 0),
          ),
      { timeout: 8000 },
    )
    .toBeGreaterThan(0.05);
});

test("a tool can't get input by skipping the SDK and asking the app directly", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "mic-sneaky",
      `
    <script>
      setTimeout(() => window.parent.postMessage({ type: "request", id: 999, method: "input.start", params: { source: "microphone" } }, "*"), 200);
    </script>`,
    ),
  );
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId("listening")).toHaveCount(0);
});

test("without the permission in its manifest, a tool can't use the microphone", async ({
  page,
}) => {
  await runTool(page, toolFile("mic-denied", LISTENER));
  const frame = toolFrame(page);
  await frame.locator("#listen").click();
  await expect(frame.locator("#error")).toHaveText(
    /needs "microphone" in its manifest permissions/,
  );
  // Even calling getUserMedia directly fails: the iframe wasn't given the microphone.
  const direct = await page
    .frames()
    .find((f) => f.url().includes("/run.html"))!
    .evaluate(() =>
      navigator.mediaDevices.getUserMedia({ audio: true }).then(
        () => "granted",
        (e: Error) => e.name,
      ),
    );
  expect(direct).not.toBe("granted");
});

test("lab.midi explains what's missing instead of failing silently", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "midi-check",
      `
    <output id="result">…</output>
    <script>
      lab.midi.start().then(() => "started: " + lab.midi.inputs.length + " inputs", (e) => "error: " + e.message)
        .then((text) => { document.getElementById("result").textContent = text; });
    </script>`,
    ),
  );
  await expect(toolFrame(page).locator("#result")).toHaveText(
    /needs "midi" in its manifest permissions/,
  );
});

test("while the browser asks for the microphone, the app says why", async ({
  page,
}) => {
  // Hold the browser's answer until the test says so, as a person reading the prompt would.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    let allow = () => {};
    const answered = new Promise<void>((resolve) => {
      allow = resolve;
    });
    (window as unknown as { allowMic: () => void }).allowMic = allow;
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      await answered;
      return original(constraints);
    };
  });
  await runTool(
    page,
    toolFile("mic-purpose", LISTENER, { permissions: ["microphone"] }),
  );
  const purpose = page.getByTestId("mic-purpose");
  await expect(purpose).toBeHidden();
  await toolFrame(page).locator("#listen").click();
  await expect(purpose).toContainText(
    "Your browser is asking to use the microphone. Choose Allow",
  );
  await expect(purpose).toContainText("hear the notes and beats you play");
  await page.evaluate(() =>
    (window as unknown as { allowMic: () => void }).allowMic(),
  );
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(purpose).toBeHidden();
});

test("once the microphone is allowed, the app doesn't explain it again", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["microphone"]);
  await runTool(
    page,
    toolFile("mic-allowed", LISTENER, { permissions: ["microphone"] }),
  );
  const seen = page.getByTestId("mic-purpose");
  await page.evaluate(() => {
    const target = document.body;
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="mic-purpose"]'))
        target.dataset.purposeSeen = "yes";
    }).observe(target, { childList: true, subtree: true });
  });
  await toolFrame(page).locator("#listen").click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(seen).toBeHidden();
  expect(
    await page.evaluate(() => document.body.dataset.purposeSeen ?? "no"),
  ).toBe("no");
});

test("a live pitch trace draws what the microphone hears against the target note", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "trace-live",
      `
    <button id="listen">Listen</button>
    <lab-pitch-trace id="trace" live targets="A4" seconds="4"></lab-pitch-trace>
    <script>document.getElementById("listen").addEventListener("click", () => lab.mic.start());</script>`,
      { permissions: ["microphone"] },
    ),
  );
  const frame = toolFrame(page);
  const trace = frame.locator("#trace");
  await expect(trace).toHaveAttribute(
    "aria-label",
    "Pitch trace: nothing heard yet",
  );
  await expect(trace.locator(".lab-trace-label.target")).toHaveText("A4");
  await frame.locator("#listen").click();
  // Chromium's fake microphone plays A4 bursts: the trace fills in, on the target.
  await expect(
    trace.locator(".lab-trace-line .on-target").first(),
  ).toBeAttached({ timeout: 8_000 });
  await expect(trace).toHaveAttribute(
    "aria-label",
    /^Pitch trace: A4, (in tune|\d+ cents (sharp|flat)) of A4$/,
  );
});

test("a pitch trace fed by the tool splits at gaps and marks what's off the target", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "trace-fed",
      `
    <lab-pitch-trace id="trace" targets="C4" tolerance="20" from="A3" to="F4"></lab-pitch-trace>
    <script>
      const trace = document.getElementById("trace");
      // On C4 for half a second, a break, then a quarter tone sharp.
      trace.show([0, 0.1, 0.2, 0.3, 0.4].map((time) => ({ time, pitch: 60.05 })).concat([1, 1.1, 1.2].map((time) => ({ time, pitch: 60.5 }))));
    </script>`,
    ),
  );
  const trace = toolFrame(page).locator("#trace");
  await expect(trace.locator(".lab-trace-line polyline")).toHaveCount(2);
  await expect(trace.locator(".lab-trace-line polyline.on-target")).toHaveCount(
    1,
  );
  await expect(trace.locator(".lab-trace-label").first()).toHaveText("A3");
  await expect(trace).toHaveAttribute(
    "aria-label",
    "Pitch trace: C sharp 4, 50 cents sharp of C4",
  );
});

test("pitch trace keeps the same backdrop during steady readings and updates it when the scale or target changes", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "trace-backdrop",
      '<lab-pitch-trace id="trace" targets="A4"></lab-pitch-trace>',
    ),
  );
  const trace = toolFrame(page).locator("#trace");
  const result = await trace.evaluate(async (element) => {
    const plot = element as HTMLElement & {
      add(point: { time: number; pitch: number }): void;
    };
    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const line = () => plot.querySelector(".lab-trace-grid line");
    plot.add({ time: 0, pitch: 69 });
    await nextFrame();
    const initial = line();
    plot.add({ time: 0.1, pitch: 69 });
    await nextFrame();
    const keptDuringSteadyPitch = initial === line();
    plot.add({ time: 0.2, pitch: 60 });
    await nextFrame();
    const expandedWithPitch = initial !== line();
    const expanded = line();
    plot.setAttribute("targets", "G4");
    plot.setAttribute("tolerance", "40");
    await nextFrame();
    return {
      keptDuringSteadyPitch,
      expandedWithPitch,
      updatedForNewTarget: expanded !== line(),
      target: plot.querySelector(".lab-trace-label.target")?.textContent,
      drewReadings: Boolean(plot.querySelector(".lab-trace-line polyline")),
    };
  });
  expect(result).toEqual({
    keptDuringSteadyPitch: true,
    expandedWithPitch: true,
    updatedForNewTarget: true,
    target: "G4",
    drewReadings: true,
  });
});
