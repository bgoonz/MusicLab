import { expect, test } from "@playwright/test";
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
          document.getElementById("onsets").dataset.gaps = onsets.slice(-4).map((t, i, all) => i ? (t - all[i - 1]).toFixed(3) : "").join(" ").trim();
        });
      } catch (error) {
        document.getElementById("error").textContent = error.message;
      }
    });
  </script>`;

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
  // Bursts start every 0.5 s. A busy computer drops some of the sound now and then, and a burst with it:
  // wait for four in a row that arrived whole, each at its time.
  await expect(frame.locator("#onsets")).toHaveAttribute(
    "data-gaps",
    /^0\.(4[7-9]|5[0-2])\d( 0\.(4[7-9]|5[0-2])\d){2}$/,
    { timeout: 15_000 },
  );
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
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
