import { devices, expect, test, type Page } from "@playwright/test";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isTemplateAvailable } from "../../../templates/feature-flags";
import { runTool, toolFile, toolFrame } from "../helpers";

/**
 * Every tool fits one phone screen (Bryan, 8 December 2026: "This needs to be fixed for ALL tools").
 * iPhone Safari on a 390pt phone shows about 393×659 of page. Opening a tool's page lands on the tool,
 * and the whole tool is on that first screen: its frame ends above the bottom edge, and nothing scrolls
 * inside it. How to lay a tool out for this: templates/README.md (Conventions) and REFERENCE.md (Phones).
 *
 * This is the one phone sweep (test trim, 20 December 2026): the same page load also checks that neither the
 * page nor the tool scrolls sideways, at 393 px and at 360 px (Android's common width, narrower than the iPhone
 * SE's 375), and that WebKit logs no ResizeObserver loop error. A per-tool "fits a phone" test repeats this one;
 * a tool's own spec checks a phone only for a state this sweep doesn't reach (a mode, an open card, a result).
 */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
// The config's Chromium flags (fake microphone) mean nothing to WebKit.
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

/**
 * Templates that don't fit yet, and by how many pixels they may run past the bottom today. Each number
 * only goes down; delete the line when the template fits. A template not listed here must fit.
 * Empty since 8 December: every template fits, its settings in the Settings panel.
 */
const STILL_TOO_TALL: Record<string, number> = {};

/**
 * Tools whose frame scrolls sideways at 360 px, and by how many pixels (the same rule: each number only goes
 * down). Empty since 20 December 2026, when Rhythm Reading's 1 px in WebKit was fixed.
 */
const STILL_TOO_WIDE_AT_360: Record<string, number> = {};

const templatesDir = fileURLToPath(
  new URL("../../../templates/", import.meta.url),
);
const TEMPLATES = readdirSync(templatesDir)
  .filter((f) => f.endsWith(".html"))
  .map((f) => f.slice(0, -5))
  .filter((file) => isTemplateAvailable(file));

/** How far the tool's frame runs past the bottom of the first screen (≤ 0 fits), once its height settles. */
async function overflowBelow(page: Page) {
  const frame = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(frame).toBeVisible({ timeout: 15_000 });
  let last = -1;
  await expect
    .poll(
      async () => {
        const box = await frame.boundingBox();
        const height = Math.round(box?.height ?? 0);
        const settled = height > 80 && height === last;
        last = height;
        return settled;
      },
      { intervals: [400], timeout: 15_000 },
    )
    .toBe(true);
  return page.evaluate(() => {
    const rect = document
      .querySelector('iframe[data-testid="tool-iframe"]')!
      .getBoundingClientRect();
    return Math.round(rect.bottom + scrollY - innerHeight);
  });
}

/** Nothing scrolls inside the tool: its page is no taller than its frame. */
async function innerScroll(page: Page) {
  const frame = page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"));
  if (!frame) return 0;
  return frame.evaluate(
    () => document.documentElement.scrollHeight - innerHeight,
  );
}

/** How far the page and the tool are wider than the screen (≤ 0: no sideways scrolling). */
async function sideways(page: Page) {
  const width = () =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const frame = page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"));
  return {
    page: await page.evaluate(width),
    tool: frame ? await frame.evaluate(width) : 0,
  };
}

for (const id of TEMPLATES) {
  test(`${id} fits one phone screen, with no sideways scrolling at 393 or 360 px`, async ({
    page,
  }) => {
    // Staff Paper and Staff Writer once logged a ResizeObserver loop error in WebKit (16 December).
    const loops: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && /ResizeObserver/i.test(msg.text()))
        loops.push(msg.text());
    });
    page.on("pageerror", (error) => {
      if (/ResizeObserver/i.test(error.message)) loops.push(error.message);
    });
    await page.goto(`/templates/${id}`);
    const below = await overflowBelow(page);
    expect(
      await innerScroll(page),
      "the tool scrolls inside its frame",
    ).toBeLessThanOrEqual(1);
    const allowed = STILL_TOO_TALL[id] ?? 0;
    expect(
      below,
      `${id} runs ${below}px past the first screen (allowed ${allowed})`,
    ).toBeLessThanOrEqual(allowed);
    const wide = await sideways(page);
    expect(
      wide.page,
      "the page scrolls sideways at 393 px",
    ).toBeLessThanOrEqual(0);
    expect(
      wide.tool,
      "the tool scrolls sideways at 393 px",
    ).toBeLessThanOrEqual(0);
    await page.setViewportSize({
      width: 360,
      height: page.viewportSize()!.height,
    });
    await overflowBelow(page);
    const narrow = await sideways(page);
    expect(
      narrow.page,
      "the page scrolls sideways at 360 px",
    ).toBeLessThanOrEqual(0);
    expect(
      narrow.tool,
      `the tool scrolls sideways at 360 px (allowed ${STILL_TOO_WIDE_AT_360[id] ?? 0})`,
    ).toBeLessThanOrEqual(STILL_TOO_WIDE_AT_360[id] ?? 0);
    expect(loops, "ResizeObserver loop errors").toEqual([]);
  });
}

/**
 * A row AI-built tools make (29 December 2026): the tempo beside the wide Start button, or beside a menu, straight on
 * the page. Two of four test tools ran 18 to 21 px past the side of an iPhone's screen, or squashed the - and +.
 */
const TEMPO_ROWS: [string, string, string][] = [
  [
    "Start",
    '<lab-play-button kind="start"></lab-play-button>',
    "flex: 1; min-width: 0; max-width: 380px",
  ],
  [
    "a menu",
    '<label><span class="lab-label">Pattern</span><select><option>1 · Quarter downs</option></select></label>',
    "flex: 1.2",
  ],
];
for (const [name, beside, tempoStyle] of TEMPO_ROWS)
  test(`the tempo beside ${name} fits a phone's width, three digits and full-size buttons`, async ({
    page,
  }) => {
    await runTool(
      page,
      toolFile(
        "tempo-row",
        `<div style="display: grid"><div style="display: flex; gap: 12px; align-items: center">${beside}<lab-tempo style="${tempoStyle}" min="30" max="240" value="188"></lab-tempo></div></div>`,
      ),
    );
    const number = toolFrame(page).locator(".lab-tempo-number");
    await expect(number).toHaveValue("188");
    // 360 px is Android's common width, 375 the iPhone SE's.
    for (const width of [393, 375, 360]) {
      await page.setViewportSize({
        width,
        height: page.viewportSize()!.height,
      });
      const sizes = await number.evaluate((input: HTMLInputElement) => {
        const pen = document.createElement("canvas").getContext("2d")!;
        const style = getComputedStyle(input);
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const tempo = document
          .querySelector("lab-tempo")!
          .getBoundingClientRect();
        const steps = [...document.querySelectorAll(".lab-tempo-step")].map(
          (s) => s.getBoundingClientRect(),
        );
        return {
          digits: pen.measureText("240").width,
          room: input.clientWidth,
          buttons: Math.min(...steps.map((s) => s.width)),
          // How far the buttons stick out of the control, over its neighbour or off the screen.
          out: Math.max(
            ...steps.map((s) =>
              Math.max(tempo.left - s.left, s.right - tempo.right),
            ),
          ),
        };
      });
      expect((await sideways(page)).tool).toBeLessThanOrEqual(0);
      expect(sizes.out, `sticking out at ${width} px`).toBeLessThanOrEqual(0.5);
      expect(sizes.buttons, `- and + at ${width} px`).toBeGreaterThanOrEqual(
        43.5,
      );
      expect(
        sizes.room,
        `room for three digits at ${width} px`,
      ).toBeGreaterThanOrEqual(sizes.digits);
    }
  });

/** The tool's own frame (the sandbox page inside the tool's iframe). */
const toolPage = (page: Page) =>
  page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"))!;

/**
 * Template reduction round 2 (docs/plans/template-reduction-2.md): a merged tool's other modes fit too, not
 * only the one it opens in, without sideways scrolling. The mode is chosen as a person would, with its button (on a phone some modes keep
 * the switch in the Settings panel: the button is pressed there all the same). Until 11 December a mode
 * opened later kept its settings on the screen until the panel was first opened (ui/panel.ts).
 */
const MERGED_MODES: [string, string][] = [
  ["interval-ear", "chords"],
  ["interval-ear", "scales"],
  ["interval-ear", "progressions"],
  ["fretboard-shapes", "finder"],
  ["note-reader", "scales"],
  ["note-reader", "intervals"],
  ["note-reader", "chords"],
  ["gap-click-ramp", "offbeats"],
  ["gap-click-ramp", "switch"],
  ["sight-reading-listen", "wait"],
  // Round 3 (docs/plans/template-reduction-3.md).
  ["video-loop-practice", "recording"],
  ["chromatic-tuner", "drone"],
  // Key Signatures' Write the signature (friction-theory's phone check until 20 December 2026).
  ["key-signature-reader", "write"],
];
for (const [id, mode] of MERGED_MODES) {
  test(`${id} in ${mode} fits one phone screen`, async ({ page }) => {
    await page.goto(`/templates/${id}`);
    await overflowBelow(page);
    await toolPage(page).evaluate((mode) => {
      const button = document.querySelector<HTMLElement>(
        `[data-switch="${mode}"], #read-switch [data-read="${mode}"], #task-switch [data-task="${mode}"]`,
      )!;
      button.click();
    }, mode);
    await expect(
      page
        .frameLocator('iframe[data-testid="tool-iframe"]')
        .locator(
          `[data-switch="${mode}"], #read-switch [data-read="${mode}"], #task-switch [data-task="${mode}"]`,
        ),
    ).toHaveAttribute("aria-pressed", "true");
    const below = await overflowBelow(page);
    expect(
      await innerScroll(page),
      "the tool scrolls inside its frame",
    ).toBeLessThanOrEqual(1);
    expect(
      below,
      `${id} in ${mode} runs ${below}px past the first screen`,
    ).toBeLessThanOrEqual(0);
    const { page: pageWide, tool: toolWide } = await sideways(page);
    expect(pageWide, "the page scrolls sideways").toBeLessThanOrEqual(0);
    expect(toolWide, "the tool scrolls sideways").toBeLessThanOrEqual(0);
  });
}

/** Sets one of the tool's selects (or inputs) as a person would, wherever it waits (on screen or in the panel). */
async function choose(page: Page, id: string, value: string) {
  await toolPage(page).evaluate(
    ([id, value]) => {
      const field = document.getElementById(id!) as
        | HTMLSelectElement
        | HTMLInputElement;
      field.value = value!;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [id, value],
  );
}

/**
 * Staff Reader's Scales picks a scale at random, and its staff followed the notes: C♯ minor, on a ledger line, ran
 * 4 px past the screen in about one opening of six (30 December 2026). The staff keeps one height for them all.
 */
test("note-reader in scales keeps its height and fits, whatever scale is drawn", async ({
  page,
}) => {
  await page.goto("/templates/note-reader");
  await overflowBelow(page);
  const tool = toolPage(page);
  await tool.evaluate(() =>
    document.querySelector<HTMLElement>('[data-read="scales"]')!.click(),
  );
  await overflowBelow(page);
  const heights: number[] = [];
  for (const notes of [
    "F4 G4 A4 Bb4 C5 D5 E5 F5",
    "C#4 D#4 E4 F#4 G#4 A4 B4 C#5",
    "B4 C#5 D5 E5 F#5 G5 A#5 B5",
  ]) {
    await tool.evaluate((notes) => {
      const staff = document.querySelector("#staff")!;
      staff.querySelector("svg")!.dataset.old = "";
      staff.setAttribute("notes", notes);
    }, notes);
    await expect
      .poll(() =>
        tool.evaluate(() => {
          const drawn = document.querySelectorAll("#staff svg");
          return (
            drawn.length === 1 && !("old" in (drawn[0] as SVGElement).dataset)
          );
        }),
      )
      .toBe(true);
    expect(await overflowBelow(page), notes).toBeLessThanOrEqual(0);
    heights.push(
      await tool.evaluate(() =>
        Math.round(
          document.querySelector(".staff-card")!.getBoundingClientRect().height,
        ),
      ),
    );
  }
  expect(new Set(heights).size, `staff heights ${heights}`).toBe(1);
});

/**
 * Key Signature Reader on the grand staff (9 December: after an answer it ran 12–32px past the screen). Every way
 * of asking, right and wrong (a wrong answer explains itself in up to four lines), fits, nothing hidden: Hear the
 * key and Next stand beside the staff, or share the Major/Minor switch's row when both keys are named.
 */
for (const scheme of ["light", "dark"] as const) {
  test(`key signature reader: the grand staff fits one phone screen after every answer (${scheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/templates/key-signature-reader");
    await overflowBelow(page);
    await choose(page, "clef", "grand");
    const tool = toolPage(page);
    for (const modes of ["major", "minor", "pair"]) {
      await choose(page, "modes", modes);
      for (let i = 0; i < 4; i++) {
        const wrong = i % 2 === 0;
        const [way, major, minor] = (await tool.evaluate(
          "[current.way, current.signature.major, current.signature.minor]",
        )) as string[];
        for (const row of way === "pair"
          ? ["Major", "Minor"]
          : [way === "major" ? "Major" : "Minor"]) {
          const want = row === "Major" ? major! : minor!;
          await tool
            .locator(
              `#row${row} button[data-value="${wrong ? (want === "B" ? "C" : "B") : want}"]`,
            )
            .press("Enter");
        }
        await expect(tool.locator("#feedback")).toHaveText(
          wrong ? /^It's / : /^Right: /,
        );
        const below = await overflowBelow(page);
        expect(
          below,
          `${modes}, ${wrong ? "wrong" : "right"}: ${below}px past the first screen`,
        ).toBeLessThanOrEqual(0);
        expect(await innerScroll(page)).toBeLessThanOrEqual(1);
        for (const id of ["#hear", "#next", "#feedback", "#staff"])
          await expect(tool.locator(id)).toBeInViewport();
        await tool.locator("#next").press("Enter");
      }
    }
  });
}

/**
 * States the sweep above doesn't reach, left past the screen by the template refactor until 20 December 2026:
 * the Polyrhythm Trainer in Tap (its pads; a phone opens on the microphone) ran 56 px past, and Staff Reader's
 * Intervals after a wrong answer, with its hint, 65 px.
 */
test("polyrhythm trainer in Tap, its pads showing, fits one phone screen", async ({
  page,
}) => {
  await page.goto("/templates/polyrhythm-trainer");
  await overflowBelow(page);
  await choose(page, "input", "tap");
  const tool = toolPage(page);
  await expect(tool.locator("#pads")).toBeVisible();
  for (const voices of ["b", "both"]) {
    await choose(page, "play", voices);
    const below = await overflowBelow(page);
    expect(
      below,
      `Tap, ${voices}: ${below}px past the first screen`,
    ).toBeLessThanOrEqual(0);
    expect(await innerScroll(page)).toBeLessThanOrEqual(1);
    await expect(tool.locator("#pads")).toBeInViewport({ ratio: 1 });
  }
});

test("staff reader: Intervals after a wrong answer, with its hint, fits one phone screen", async ({
  page,
}) => {
  await page.goto("/templates/note-reader");
  await overflowBelow(page);
  const tool = toolPage(page);
  await tool.evaluate(() =>
    document
      .querySelector<HTMLElement>('#read-switch [data-read="intervals"]')!
      .click(),
  );
  await expect(
    tool.locator('#read-switch [data-read="intervals"]'),
  ).toHaveAttribute("aria-pressed", "true");
  // The first answer (a minor 2nd) is wrong unless the question is a minor 2nd: then go on to the next one.
  const first = tool.locator("#rowSingle .lab-choices button").first();
  await expect(first).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await first.press("Enter");
    await expect(tool.locator("#next")).toBeVisible();
    if (await tool.locator("#feedback.lab-bad").count()) break;
    await tool.locator("#next").press("Enter");
  }
  await expect(tool.locator("#feedback")).toHaveClass(/lab-bad/);
  await expect(tool.locator("#pairHint")).not.toBeEmpty();
  const below = await overflowBelow(page);
  expect(below, `${below}px past the first screen`).toBeLessThanOrEqual(0);
  expect(await innerScroll(page)).toBeLessThanOrEqual(1);
  for (const id of ["#staff", "#feedback", "#pairHint", "#next", "#hear"])
    await expect(tool.locator(id)).toBeInViewport({ ratio: 1 });
});

/**
 * An AI-built quiz like Bryan's own Fretboard Intervals, laid out the way templates/README.md asks: the scores,
 * Start, the neck, the feedback line and twelve answers on the screen; its settings (which intervals, Quiz on,
 * Play automatically) marked data-lab-settings, so on a phone they wait in the Settings panel.
 */
const SAMPLE = toolFile(
  "phone-fit-sample",
  `<style>.quiz { display: grid; gap: var(--lab-space-4); } .pick { display: flex; flex-wrap: wrap; gap: 6px 14px; }</style>` +
    `<div class="quiz">` +
    `<div class="lab-stats"><div><span class="lab-label">Score</span><strong>0 / 0</strong></div>` +
    `<div><span class="lab-label">Streak</span><strong>0</strong></div><div><span class="lab-label">Best streak</span><strong>0</strong></div></div>` +
    `<div class="lab-row" style="justify-content: center"><button class="lab-primary">Start</button><button>Play again</button></div>` +
    `<div class="lab-settings" data-lab-settings>` +
    `<label><span class="lab-label">Quiz on</span><select><option>All, up to an octave</option><option>Thirds and sixths</option></select></label>` +
    `<label><input type="checkbox" checked /> Play automatically</label>` +
    `<fieldset class="pick"><legend class="lab-label">Intervals (12)</legend>` +
    ["m2", "M2", "m3", "M3"]
      .map((n) => `<label><input type="checkbox" checked /> ${n}</label>`)
      .join("") +
    `</fieldset></div>` +
    `<lab-fretboard frets="5"></lab-fretboard>` +
    `<p class="lab-feedback lab-quiet">Press Start to mark two notes on the neck.</p>` +
    `<div class="lab-choices">` +
    ["m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7", "P8"]
      .map((n) => `<button>${n}</button>`)
      .join("") +
    `</div></div>`,
  {
    title: "Phone Fit Sample",
    description: "A quiz built from SDK parts.",
    instructions:
      "Press Start, look at the two marked notes and name the interval between them.",
  },
);

test("a tool built from the SDK's parts fits one phone screen on its own page", async ({
  page,
}) => {
  await runTool(page, SAMPLE);
  await page.goto("/t/phone-fit-sample");
  const below = await overflowBelow(page);
  expect(await innerScroll(page)).toBeLessThanOrEqual(1);
  expect(
    below,
    `the sample tool runs ${below}px past the first screen`,
  ).toBeLessThanOrEqual(0);
  // Its settings wait behind the bar's Settings button, in the panel, with How to use.
  const panelButton = page.getByTestId("tool-panel");
  await expect(panelButton).toHaveAccessibleName("Settings");
  await panelButton.click();
  await expect(panelButton).toHaveAttribute("aria-expanded", "true");
  const frame = page.frameLocator('iframe[data-testid="tool-iframe"]');
  const panel = frame.getByRole("dialog", { name: "Settings" });
  await expect(panel.getByLabel("Quiz on")).toBeVisible();
  await expect(panel.getByText("Play automatically")).toBeVisible();
  await expect(panel.getByText("name the interval between them")).toBeVisible();
  await panel.getByRole("button", { name: "Done" }).click();
  await expect(panelButton).toHaveAttribute("aria-expanded", "false");
  await expect(frame.getByRole("button", { name: "Start" })).toBeVisible();
});

test("your own published tool opens on the tool, its name in the bar, for you as for everyone", async ({
  page,
}) => {
  // Bryan, 8 December: on his own Fretboard Intervals the owner's note sat above the tool and the bar had no name.
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await runTool(page, SAMPLE);
  await page.goto("/t/phone-fit-sample");
  const bar = page.getByTestId("tool-bar");
  await expect(bar).toContainText("Phone Fit Sample");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );
  await page.goto("/community");
  await page.getByTestId("community-list").getByRole("link").first().click();
  await expect(page.getByText("You published this.")).toBeAttached();
  await expect(bar).toContainText("Phone Fit Sample");
  await expect(bar.getByText("Phone Fit Sample")).toBeVisible();
  const barTop = (await bar.boundingBox())!.y;
  const noteTop = (await page.getByText("You published this.").boundingBox())!
    .y;
  expect(barTop, "the tool comes before the owner's note").toBeLessThan(
    noteTop,
  );
  expect(await overflowBelow(page)).toBeLessThanOrEqual(0);
});

/**
 * Nothing is lost on a phone (Bryan, 8 December 2026: "we need to keep full functionality we had before even if
 * that means expanding and collapsing sections"). Every control a tool shows on a desktop, or keeps folded in a
 * closed card there, is on a phone too: on the screen, in a folded card, or in the Settings panel.
 */
const CONTROLS = String.raw`() => {
  const SELECTOR = 'button, select, input:not([type="hidden"]), textarea, a[href], summary, [role="button"], [role="slider"]';
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && style.visibility !== "hidden";
  };
  const reachable = (el) => {
    if (shown(el)) return true;
    // Folded away in a closed card whose title shows: one press opens it.
    let folded = el.parentElement && el.parentElement.closest("details:not([open])");
    if (!folded) return false;
    for (let up = folded.parentElement && folded.parentElement.closest("details:not([open])"); up; up = up.parentElement && up.parentElement.closest("details:not([open])")) folded = up;
    const summary = folded.querySelector(":scope > summary");
    if (!summary || !shown(summary)) return false;
    // ...and not hidden in there (a hidden button stays hidden when the card opens).
    for (let up = el; up && up !== folded; up = up.parentElement) {
      if (up.hidden || getComputedStyle(up).display === "none") return false;
    }
    return true;
  };
  // The keys, frets and steps of one instrument count as one control: a phone may show a window of them (an
  // octave, one drum) with buttons to move it. Answers and a table's cells count as one too: each load asks
  // something new (a new key, a new tone row).
  const PART = "lab-keyboard, lab-fretboard, lab-pads, lab-staff-input, lab-tab, .lab-choices, table";
  const name = (el) => {
    const part = el.closest(PART);
    if (part) return "part " + (part.id ? "#" + part.id : part.matches(".lab-choices") ? ".lab-choices" : part.tagName.toLowerCase());
    return (el.id ? "#" + el.id : "") + " " + (el.getAttribute("aria-label") || el.getAttribute("name") || (el.labels && el.labels[0] && el.labels[0].textContent) || el.textContent || el.getAttribute("type") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40);
  };
  return [...document.querySelectorAll(SELECTOR)]
    .filter((el) => !el.closest(".lab-panel-head, .lab-announcer") && !(el.closest("[inert]") && !el.closest(".lab-panel")))
    .filter(reachable)
    .map(name);
}`;

async function toolControls(page: Page) {
  const frame = page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"));
  if (!frame) return [];
  return frame.evaluate(`(${CONTROLS})()`) as Promise<string[]>;
}

/** Controls a phone shows only after one press on a switch the desktop doesn't need, and which switch. */
// The one-row tempo beside Play: its − and + (hold to run) and the number stay; the slider and Tap tempo go.
const ONE_ROW_TEMPO = [" Tempo", " Tap tempo"];
const PHONE_LEAVES_OUT: Record<string, string[]> = {
  "chord-play-along": ONE_ROW_TEMPO,
  "groove-pads": ONE_ROW_TEMPO,
  "polyrhythm-trainer": ONE_ROW_TEMPO,
  "rhythm-reading": ONE_ROW_TEMPO,
  "trade-fours": ONE_ROW_TEMPO,
};

for (const id of TEMPLATES) {
  test(`${id} keeps every desktop control on a phone`, async ({
    page,
    browser,
    baseURL,
  }) => {
    const desktop = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      baseURL,
    });
    const wide = await desktop.newPage();
    await wide.goto(`/templates/${id}`);
    await overflowBelow(wide);
    const onDesktop = new Set(await toolControls(wide));
    await desktop.close();

    await page.goto(`/templates/${id}`);
    await overflowBelow(page);
    // The panel takes its settings a moment after the tool loads.
    await page.waitForTimeout(600);
    const onPhone = new Set(await toolControls(page));
    const panelButton = page.getByTestId("tool-panel");
    if (await panelButton.count()) {
      await panelButton.click();
      await expect(panelButton).toHaveAttribute("aria-expanded", "true");
      for (const control of await toolControls(page)) onPhone.add(control);
    }
    const missing = [...onDesktop].filter(
      (control) =>
        !onPhone.has(control) &&
        !(PHONE_LEAVES_OUT[id] ?? []).includes(control),
    );
    expect(missing, `${id}: on a desktop but not reachable on a phone`).toEqual(
      [],
    );
  });
}

// ---- Merged tools on a phone (template reduction round 2, docs/plans/template-reduction-2.md) ----------
// A merged tool still fits one screen (the sweep above checks every template), and every mode is reachable.
// Moved from merge-round-2-phone.spec.ts (test trim, 20 December 2026).

const modeFrame = (page: Page) =>
  page.frameLocator('iframe[data-testid="tool-iframe"]');

test("Fretboard Shapes on a phone: Find notes is in the Settings panel beside What to practise", async ({
  page,
}) => {
  await page.goto("/templates/fretboard-shapes");
  const frame = modeFrame(page);
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2, {
    timeout: 15_000,
  });
  // Not on the screen: Shapes has no height to spare on a phone.
  await expect(frame.locator(".tool-bar")).toBeHidden();
  const panelButton = page.getByTestId("tool-panel");
  await panelButton.click();
  const panel = frame.getByRole("dialog", { name: "Settings" });
  await expect(panel.getByRole("button", { name: "Find notes" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Shapes" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await panel.getByRole("button", { name: "Find notes" }).click();
  await panel.getByRole("button", { name: "Done" }).click();
  // Find notes has the height: its switch is on screen, to go back.
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
  await expect(frame.locator('[data-switch="finder"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(frame.locator('[data-switch="shapes"]')).toBeInViewport();
  await frame.locator('[data-switch="shapes"]').click();
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2);
  await expect(frame.locator(".tool-bar")).toBeHidden();
});

test("Play It as Written on a phone: Tunes and Wait for me are on the screen", async ({
  page,
}) => {
  await page.goto("/templates/sight-reading-listen");
  const frame = modeFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible({
    timeout: 15_000,
  });
  const tunes = frame.locator('[data-switch="tunes"]');
  await expect(tunes).toHaveAttribute("aria-pressed", "true");
  await frame.locator('[data-switch="wait"]').click();
  await expect(frame.locator("#go")).toHaveText("Start");
  await expect(frame.locator("#passage")).toBeVisible();
  await tunes.click();
  await expect(frame.locator("#start")).toHaveText("Start");
});

/** A tool that draws its settings again with innerHTML each time Redraw is pressed, as AI-built tools often do. */
const REDRAWN = toolFile(
  "panel-redraw-sample",
  `<div id="host"></div><button class="lab-primary" id="redraw">Redraw</button>` +
    `<script>` +
    `const host = document.getElementById("host"); let times = 0;` +
    `function draw() { times += 1; host.innerHTML = '<div class="lab-settings" data-lab-settings><label><span class="lab-label">Speed</span><select id="speed"><option>Drawn ' + times + ' times</option></select></label></div>'; }` +
    `draw(); document.getElementById("redraw").addEventListener("click", draw);` +
    `</script>`,
  { title: "Panel Redraw Sample", description: "Draws its settings again." },
);

test("a tool that draws its settings again has one copy of them in the Settings panel", async ({
  page,
}) => {
  await runTool(page, REDRAWN);
  await page.goto("/t/panel-redraw-sample");
  const panelButton = page.getByTestId("tool-panel");
  // The first drawing is in the panel before the tool draws again.
  await expect(panelButton).toHaveAccessibleName("Settings", {
    timeout: 15_000,
  });
  const frame = modeFrame(page);
  await frame.getByRole("button", { name: "Redraw" }).click();
  await frame.getByRole("button", { name: "Redraw" }).click();
  await panelButton.click();
  const panel = frame.getByRole("dialog", { name: "Settings" });
  await expect(panel.getByLabel("Speed")).toHaveCount(1);
  await expect(panel.getByLabel("Speed")).toContainText("Drawn 3 times");
  await expect(frame.locator("#speed")).toHaveCount(1);
});
