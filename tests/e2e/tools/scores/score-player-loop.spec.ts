import { expect, test, type Locator, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// Score Player's adaptive practice (plan rank 2, 19 December 2026): after a Wait for me run with a wrong
// note, the weakest bar loops in Wait for me; two clean passes (after a miss and a retry) start it in
// time from 70%, faster each pass up to the musician's speed, then back to the whole piece. MIDI keys
// are posted to the tool frame the way the app forwards them; nothing is heard.

async function key(page: Page, midi: number) {
  await page.evaluate((midi) => {
    const tool = document.querySelector<HTMLIFrameElement>(
      'iframe[data-testid="tool-iframe"]',
    )!.contentWindow!;
    const at = performance.timeOrigin + performance.now();
    for (const [type, velocity, t] of [
      ["note-on", 0.8, at],
      ["note-off", 0, at + 10],
    ] as const)
      tool.postMessage(
        {
          type: "input",
          event: { kind: "midi", type, midi, velocity, channel: 1, input: "Test keyboard", at: t },
        },
        "*",
      );
  }, midi);
}

const expected = (sheet: Locator) =>
  sheet.evaluate((el) => (el as HTMLElement & { expected: number[] }).expected);

/** Play the notes the cursor waits for, `steps` times (each step's notes), a wrong key first if asked. */
async function playSteps(page: Page, sheet: Locator, steps: number, wrongAt = -1) {
  for (let i = 0; i < steps; i++) {
    if ((await sheet.getAttribute("waiting")) !== "") return;
    const want = await expected(sheet);
    if (i === wrongAt) {
      await key(page, want[0]! + 1);
      await page.waitForTimeout(80);
    }
    for (const midi of want) await key(page, midi);
    await expect
      .poll(
        async () =>
          JSON.stringify(await expected(sheet)) !== JSON.stringify(want) ||
          (await sheet.getAttribute("waiting")) === null,
      )
      .toBe(true);
  }
}

/** Two bars for piano, a quarter note in each hand on every beat. */
const piano = (() => {
  const note = (step: string, octave: number, staff: number) =>
    `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>1</duration><voice>${staff}</voice><type>quarter</type><staff>${staff}</staff></note>`;
  const bar = (n: number, start: string) => {
    const hand = (octave: number, staff: number) =>
      [..."CDEF"].map((step) => note(step, octave, staff)).join("");
    return `<measure number="${n}">${start}${hand(5, 1)}<backup><duration>4</duration></backup>${hand(3, 2)}</measure>`;
  };
  const start =
    "<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number=\"1\"><sign>G</sign><line>2</line></clef><clef number=\"2\"><sign>F</sign><line>4</line></clef></attributes>";
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${bar(1, start)}${bar(2, "")}</part></score-partwise>`;
})();

test("the bar looped waits only for the hand being played, like the whole piece did", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => ({
        inputs: new Map(),
        outputs: new Map(),
        onstatechange: null,
        addEventListener() {},
        removeEventListener() {},
      }),
    });
  });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  const sheet = frame.locator("lab-sheet");
  await frame.locator("#file").setInputFiles({
    name: "Hands.musicxml",
    mimeType: "",
    buffer: Buffer.from(piano),
  });
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  // The musician plays the right hand; the left is heard.
  await frame.locator("#hear input").first().press("Space");
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByRole("checkbox", { name: /Wait for me/ }).press("Space");
  await frame.locator("#play button").press("Enter");
  await expect(sheet).toHaveAttribute("waiting", "");
  expect(await expected(sheet)).toEqual([72]);
  await playSteps(page, sheet, 8, 0); // both bars, a wrong key first
  await frame.locator("#loopWeak").press("Enter");
  await expect(sheet).toHaveAttribute("waiting", "");
  await expect(sheet).toHaveAttribute("data-bar", "1");
  expect(await expected(sheet)).toEqual([72]);
});

test("loops the bar with a wrong note in Wait for me, then in time up to speed, then the whole piece", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => ({
        inputs: new Map(),
        outputs: new Map(),
        onstatechange: null,
        addEventListener() {},
        removeEventListener() {},
      }),
    });
  });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sheet = frame.locator("lab-sheet");
  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  await frame.locator("#sampleList button").first().press("Enter"); // Ode to Joy: 8 bars, melody and bass
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  // Full speed would take 13 passes in time; 80% takes six.
  await frame.locator("#rate").selectOption("80");
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByRole("checkbox", { name: /Wait for me/ }).press("Space");
  const play = frame.locator("#play button");
  await play.press("Enter");
  await expect(sheet).toHaveAttribute("waiting", "");

  // The whole sample, with a wrong key in bar 3.
  let wrongAt = -1;
  for (let step = 0; step < 200; step++) {
    if ((await sheet.getAttribute("waiting")) !== "") break;
    const inBar3 = (await sheet.getAttribute("data-bar")) === "3";
    if (inBar3 && wrongAt < 0) wrongAt = step;
    await playSteps(page, sheet, 1, inBar3 && wrongAt === step ? 0 : -1);
  }
  await expect(sheet).not.toHaveAttribute("waiting", "");
  await expect(frame.locator("#loopWeak")).toHaveText("Loop bar 3, waiting for you");

  await frame.locator("#loopWeak").press("Enter");
  await expect(sheet).toHaveAttribute("waiting", "");
  await expect(sheet).toHaveAttribute("data-bar", "3");
  await expect(frame.locator("#drillNote")).toContainText("Looping bar 3");
  const stepsInBar = async () => {
    // Steps in one pass: play until the pass number changes.
    let n = 0;
    const where = () => frame.locator("#now").textContent();
    const start = await where();
    while ((await where()) === start && n < 20) {
      await playSteps(page, sheet, 1);
      n++;
    }
    return n;
  };
  // A pass with a wrong note: not clean.
  await key(page, (await expected(sheet))[0]! + 1);
  const steps = await stepsInBar();
  await expect(frame.locator("#drillNote")).toHaveText("Not clean yet. Again, waiting for you.");
  // The retry, clean: one of two.
  await playSteps(page, sheet, steps);
  await expect(frame.locator("#drillNote")).toHaveText("Clean (1 of 2). Again.");
  // Clean again: in time, from 55% (70% of 80%) up to 80%.
  await playSteps(page, sheet, steps);
  await expect(frame.locator("#drillNote")).toContainText("Now in time: Bar 3 from 55%");
  await expect(sheet).not.toHaveAttribute("waiting", "");
  await expect(sheet).toHaveAttribute("playing", "");
  await expect(frame.locator("#now")).toContainText("80%", { timeout: 60_000 });
  // One whole pass at 80%, then back to the whole piece.
  await expect(frame.locator("#drillNote")).toHaveText(
    "Bar 3 in time at 80%. Back to the whole piece: press Play.",
    { timeout: 20_000 },
  );
  await expect(sheet).not.toHaveAttribute("playing", "");
  await expect(frame.locator("#wholePiece")).toBeHidden();
  // The controls are the musician's own again: from the top, at their speed.
  await expect(play).toContainText("Play");
  await expect(frame.locator("#rate")).toHaveValue("80");
  await expect(frame.locator("#now")).toContainText("Bar 1 of 8");
});
