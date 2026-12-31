import { expect, test } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "../helpers";
import { SANDBOX_ORIGIN } from "../origins";

/**
 * Tool failures a musician can read (package B2 of docs/plans/product/professionalization-pass-3.md): a tool that
 * can't start (E-10), one that throws while starting (E-11), instrument sounds that don't load (E-12) and
 * MIDI on an iPhone or iPad (E-13). Each says what happened in plain words and what to do next.
 */

test("a tool that throws while starting says so and offers Restart tool (E-11)", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "half-drawn",
      `<p id="top">Drawn</p><script>notDefinedAnywhere();</script><p id="rest">Also drawn</p>`,
    ),
  );
  const notice = page.getByTestId("tool-start-error");
  await expect(notice).toContainText("This tool hit a problem while starting");
  await expect(notice).toContainText("Press Restart tool");
  // The tool is still there underneath: it may only have lost a part.
  await expect(toolFrame(page).locator("#top")).toHaveText("Drawn");

  // Restart starts it again (and it throws again, so the notice comes back).
  await notice.getByRole("button", { name: "Restart tool" }).click();
  await expect(status(page)).toHaveText("running");
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Close" }).click();
  await expect(notice).toHaveCount(0);
});

test("a tool that starts cleanly, then throws on a press, gets no notice (E-11)", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "throws-later",
      `<button id="go">Go</button><script>document.getElementById("go").onclick = () => { notDefined(); };</script>`,
    ),
  );
  await page.waitForTimeout(2_500);
  await toolFrame(page).locator("#go").press("Enter");
  await page.waitForTimeout(300);
  await expect(page.getByTestId("tool-start-error")).toHaveCount(0);
});

test("instrument sounds that don't load are said once, in plain words (E-12)", async ({
  page,
}) => {
  // The sound library can't be reached (offline, say): a synth stands in.
  await page
    .context()
    .route(`${SANDBOX_ORIGIN}/sounds/**`, (route) =>
      route.abort("internetdisconnected"),
    );
  await runTool(
    page,
    toolFile(
      "plays-piano",
      `<button id="play">Play</button><script>document.getElementById("play").onclick = () => lab.sound.note("C4", "8n", undefined, { instrument: "piano" });</script>`,
    ),
  );
  const play = toolFrame(page).locator("#play");
  await play.press("Enter");
  const notice = page.getByTestId("tool-samples-failed");
  await expect(notice).toHaveText(
    /Some instrument sounds didn't load, so a simpler sound is playing instead\. Check your internet connection, then press Restart tool\./,
  );
  await notice.getByRole("button", { name: "Close" }).click();
  // Once: pressing again (another failed load) doesn't bring it back.
  await play.press("Enter");
  await page.waitForTimeout(1_000);
  await expect(notice).toHaveCount(0);
});

test("a tool that can't start says what to do, not how to run a server (E-10)", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/new?code");
  // The sandbox can't be reached from here on.
  await page
    .context()
    .route(`${SANDBOX_ORIGIN}/**`, (route) =>
      route.abort("internetdisconnected"),
    );
  await page
    .getByTestId("source")
    .fill(toolFile("never-starts", `<p>Hello</p>`));
  await page.getByTestId("run").click();
  const alert = page.getByRole("alert").filter({ hasText: "couldn't start" });
  await expect(alert).toContainText("This tool couldn't start", {
    timeout: 25_000,
  });
  await expect(alert).toContainText(
    "Check your internet connection, then press Restart tool.",
  );
  await expect(
    alert.getByRole("button", { name: "Restart tool" }),
  ).toBeVisible();
});

test("a run page whose script 404s once, as in a sandbox rollout, is loaded again and the tool starts", async ({
  page,
}) => {
  // Just after a sandbox deploy, Cloudflare can answer the run page from one deployment and its script
  // from the other: a 404 for a few seconds. The app loads the page once more (READY_AFTER_LOAD_MS).
  let failed = 0;
  await page
    .context()
    .route(`${SANDBOX_ORIGIN}/assets/run-*.js`, (route) =>
      failed++ === 0
        ? route.fulfill({ status: 404, body: "" })
        : route.continue(),
    );
  await runTool(page, toolFile("rollout", `<p id="hello">Hello</p>`));
  await expect(toolFrame(page).locator("#hello")).toHaveText("Hello");
  expect(failed).toBe(2);
  await expect(page.getByText("This tool couldn't start")).toHaveCount(0);
});

test.describe("MIDI on an iPhone or iPad (E-13)", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1",
  });

  test("says what's true there, never 'Try Chrome or Edge'", async ({
    page,
  }) => {
    // Every browser on an iPhone is WebKit, which has no MIDI.
    await page.addInitScript(() => {
      delete (Navigator.prototype as { requestMIDIAccess?: unknown })
        .requestMIDIAccess;
    });
    await runTool(
      page,
      toolFile(
        "midi-probe",
        `<button id="go">MIDI</button><pre id="out"></pre><script>document.getElementById("go").onclick = () => lab.midi.start().then(() => { out.textContent = "on"; }, (e) => { out.textContent = e.message; });</script>`,
        { permissions: ["midi"] },
      ),
    );
    await toolFrame(page).locator("#go").press("Enter");
    const out = toolFrame(page).locator("#out");
    await expect(out).toHaveText(
      "MIDI keyboards can't connect on iPhone or iPad. To play with one, open practicelabmusic.com in Chrome or Edge on a computer.",
    );
  });
});

test("a tool of one's own has all of lab from its first line, however it asks", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    const file = /\/assets\/([\w.-]+)\.js$/.exec(request.url())?.[1];
    if (file && request.url().startsWith(SANDBOX_ORIGIN)) scripts.push(file);
  });
  // Each takes a part in a way that can't be read off a tool's source.
  const ways = [
    `const L = window.lab; const k = "p" + "df"; return typeof L[k];`,
    `const { notation } = lab; const kind = "midi"; return notation[kind === "midi" ? "toMidi" : "toMusicXML"]([{ midi: 60, beat: 0, duration: 1 }], { bpm: 60 }) && "function";`,
    `const fn = "arr" + "ange"; return typeof lab.music[fn];`,
    `const m = "cre" + "ate"; return typeof lab.parts[m];`,
    `const { "pdf": make } = lab; return typeof make;`,
    `const all = Object.assign({}, lab); return typeof all["p" + "df"];`,
    `return customElements.get(document.createElement("LAB-KEYBOARD").localName) && "function";`,
    `return customElements.get(["lab", "staff"].join("-")) && "function";`,
  ];
  await runTool(
    page,
    toolFile(
      "own-ways",
      `<ol id="out"></ol><script id="lab-app">
        for (const way of [${ways.map((way) => `() => { ${way} }`).join(",")}]) {
          let said;
          try { said = String(way()); } catch (error) { said = String(error); }
          document.getElementById("out").insertAdjacentHTML("beforeend", "<li>" + said + "</li>");
        }
      </script>`,
    ),
  );
  await expect(page.getByTestId("tool-iframe")).not.toHaveAttribute("src", /#/);
  await expect(toolFrame(page).locator("#out li")).toHaveText(
    ways.map(() => "function"),
  );
  // All in one file, which takes less time than the parts one by one.
  expect(scripts).toEqual([expect.stringMatching(/^run-whole-/)]);
});
