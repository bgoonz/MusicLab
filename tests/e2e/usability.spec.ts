import { readdirSync } from "node:fs";
import { expect, test, type Frame, type Page } from "@playwright/test";

/**
 * U7, keep it that way (docs/plans/intuitive-app.md): the usability measuring script of 17 December
 * (docs/archive/usability-2026-12-17-evidence/audit.mjs.txt) as a browser test, so the gains of U0 to U6 don't
 * wear off. Four things, from docs/interaction-standard.md:
 *
 * 1. One bright button per page. The app's pages have at most one filled button; a tool page has none around
 *    the tool, and the tool has at most one (its Start or its one main action).
 * 2. Start is on the first screen at 1280x800 and 375x812.
 * 3. Nothing moves when Start is pressed: not the controls, not the frame, not the page's scroll.
 * 4. The tool's top edge is under its limit (U2 measured the frame at y = 90 on a laptop, 135 on a phone).
 * 5. The tool loads without errors or warnings (templates.spec.ts's own every-template loop until 20 December
 *    2026, which read the Workshop's console; this reads the tool's frame, see TOOL_PROBLEMS).
 *
 * What the old script got wrong, corrected here: it guessed the Start button from its words. This spec finds
 * it with the shared part's own selector (`lab-play-button button.lab-play`, U3), and the few tools that keep a
 * hand-written Start are listed by name in START_OF. Its "filled buttons" count included note keys, drum pads
 * and chosen toggles; those are left out here. It waited a fixed 2.8 s per page; this waits for the thing.
 *
 * Headless and silent like every browser test (tests/mute.ts). USABILITY_REPORT=1 prints the numbers.
 */

const REPORT = Boolean(process.env.USABILITY_REPORT);

const VIEWS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 375, height: 812 },
] as const;

/** The shared Start control (U3): `<lab-play-button>`'s own button. */
const SHARED_START = "lab-play-button button.lab-play";

/**
 * The tools that keep a hand-written Start (or its nearest thing), by template. `null` is a tool with nothing to
 * start (the standard's exception: Staff Paper, Theory Calculator, Staff Writer) or that starts after something
 * is chosen. Every other template must use the shared control.
 */
const START_OF: Record<string, string | null> = {
  "chord-change-minute": "#start",
  "chromatic-tuner": "#listen",
  "fretboard-shapes": "#play",
  "key-signature-reader": null, // asks a question at once; Check and Next are its buttons
  "keyboard-shapes": "#play",
  looper: "button.pedal", // keeps its pedal (standard, Keys)
  "note-reader": null, // its Start listening comes only after the microphone is chosen as the input
  "practice-randomizer": "#play",
  "score-player": null, // opens a score first
  "song-studio": null, // opens a song first; its Play comes after
  "staff-paper": null,
  "staff-writer": null,
  "tab-riff-trainer": "#start",
  "theory-calculator": null,
  "video-loop-practice": null, // opens a video first; its Play comes after
};

/**
 * Tools whose Start still moves things (found by this test on 17 December), per view, with what moves. Each should
 * be fixed, then removed from here: the test fails for a listed tool that no longer moves, so the list can only shrink.
 */
const MOVES_ON_START: Record<string, readonly string[]> = {};
/** Movement under this is rounding and a centred label changing width (Play to Stop), not a layout move. */
const MOVE_TOLERANCE = 4;

/** Start below the first screen, on purpose, per view. Each needs a reason; the list may only shrink. */
const START_BELOW_FIRST_SCREEN: Record<string, readonly string[]> = {};

/** The frame's top edge limit, px from the page's top. Measured 90 (desktop) and 135 (phone) on 17 December. */
const TOP_LIMIT = { desktop: 120, phone: 160 } as const;
/** These three sit lower: a second row of controls above the frame. */
const TOP_LIMIT_LOW: Record<string, { desktop: number; phone: number }> = {
  "rhythm-reading": { desktop: 215, phone: 245 },
  "sight-reading-listen": { desktop: 215, phone: 245 },
  "tab-riff-trainer": { desktop: 215, phone: 245 },
};

const templates = readdirSync("templates")
  .filter((file) => file.endsWith(".html"))
  .map((file) => file.slice(0, -".html".length))
  .sort();

/** App pages with their own content (not a tool page). Each has at most one filled button. */
const APP_PAGES = [
  "/",
  "/templates",
  "/community",
  "/pricing",
  "/settings",
  "/about",
  "/guides",
  "/feedback",
  "/new?code",
  "/tools",
  "/files",
  "/this-page-does-not-exist",
];

/**
 * In the page or frame this runs in: the visible, filled ("bright") buttons, the way the measuring script found
 * them (an opaque background far from the page's), without what is filled for another reason: note keys, drum
 * pads and chosen toggles.
 */
const BRIGHT = `(() => {
  const parse = (value) => {
    const m = value.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  let page = { r: 255, g: 255, b: 255 };
  for (let el = document.body; el; el = el.parentElement) {
    const c = parse(getComputedStyle(el).backgroundColor);
    if (c && c.a > 0.9) { page = c; break; }
  }
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) return false;
      if (p.hasAttribute("inert") || p.getAttribute("aria-hidden") === "true") return false;
    }
    return true;
  };
  const CHOSEN = '.lab-key,.lab-pad,[aria-label^="Step "],[aria-pressed="true"],[aria-checked="true"],[aria-selected="true"],[aria-current]';
  const names = [];
  for (const el of document.querySelectorAll('button,[role="button"],a.button')) {
    if (!visible(el) || el.matches(CHOSEN) || el.closest(CHOSEN)) continue;
    const c = parse(getComputedStyle(el).backgroundColor);
    if (!c || c.a < 0.9) continue;
    if (Math.hypot(c.r - page.r, c.g - page.g, c.b - page.b) <= 90) continue;
    names.push((el.getAttribute("aria-label") || el.innerText || el.id || el.tagName).replace(/\\s+/g, " ").trim().slice(0, 40));
  }
  return names;
})()`;

const bright = (where: Page | Frame) =>
  where.evaluate(BRIGHT) as Promise<string[]>;

/**
 * In the tool's frame only: keeps what the Workshop's console would list as an error or a warning (the tool's
 * console.error and console.warn, uncaught errors and rejections, the sandbox's blocked requests) in
 * window.__toolProblems. Runs before the sandbox's own code, which still sends each one on.
 */
const TOOL_PROBLEMS = `(() => {
  if (!location.pathname.startsWith("/run")) return;
  const problems = (window.__toolProblems = []);
  const text = (args) => args.map((a) => (a instanceof Error ? a.message : String(a))).join(" ").slice(0, 200);
  for (const level of ["warn", "error"]) {
    const original = console[level].bind(console);
    console[level] = (...args) => { problems.push(level + ": " + text(args)); original(...args); };
  }
  addEventListener("error", (e) => problems.push("error: " + (e.message || text([e.error]))));
  addEventListener("unhandledrejection", (e) => problems.push("rejection: " + text([e.reason])));
  document.addEventListener("securitypolicyviolation", (e) => {
    // As the sandbox does (apps/sandbox/src/run.ts): its own files and source maps fetched by dev tools aren't the tool's.
    if (e.effectiveDirective === "connect-src" && (e.blockedURI.startsWith(location.origin + "/assets/") || /\\.map(\\?|#|$)/.test(e.blockedURI))) return;
    problems.push("blocked: " + e.effectiveDirective + " " + e.blockedURI);
  });
})()`;

test.beforeEach(async ({ page }) => {
  // The community stays on this device, so no test reads the shared catalog.
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await page.addInitScript(TOOL_PROBLEMS);
});

test.describe("one bright button per page", () => {
  for (const path of APP_PAGES) {
    test(`app page ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await expect(page.locator("main h1, main h2, h1").first()).toBeVisible();
      // Pages fill in as their data arrives: the count must settle at one or none, never more.
      await expect
        .poll(async () => (await bright(page)).length)
        .toBeLessThanOrEqual(1);
      if (REPORT)
        console.log("bright", path, JSON.stringify(await bright(page)));
    });
  }
});

/** Opens a template's page and waits for its frame to be built and for the frame's tool to have its controls. */
async function openTemplate(page: Page, id: string) {
  await page.goto(`/templates/${id}`);
  const iframe = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(iframe).toBeVisible();
  const handle = await iframe.elementHandle();
  const frame = (await handle!.contentFrame())!;
  await frame.waitForSelector("button:visible");
  // The page under the tool waits for the frame's height (U2, data-height-pending); the tool's top is steady by then.
  await expect(page.locator("[data-height-pending]")).toHaveCount(0);
  return { iframe, frame };
}

for (const view of VIEWS) {
  test.describe(`tools at ${view.width}x${view.height}`, () => {
    test.use({ viewport: { width: view.width, height: view.height } });

    for (const id of templates) {
      const start = id in START_OF ? START_OF[id] : SHARED_START;

      test(`${id}: loads cleanly, one bright button, Start on the first screen, nothing moves, top edge`, async ({
        page,
      }) => {
        const { iframe, frame } = await openTemplate(page, id);

        // 5. No errors or warnings while it loads (before Start, as templates.spec.ts checked).
        await page.waitForTimeout(500);
        expect(
          await frame.evaluate("window.__toolProblems"),
          "errors and warnings from the tool",
        ).toEqual([]);

        // 4. The frame's top edge.
        const top = (await iframe.boundingBox())!.y;
        const limit = (TOP_LIMIT_LOW[id] ?? TOP_LIMIT)[view.name];
        expect(
          top,
          "the tool's top edge, px from the page's top",
        ).toBeLessThanOrEqual(limit);

        // 1. One bright button: none in the page around the tool, at most one in the tool.
        expect(await bright(page), "bright buttons around the tool").toEqual(
          [],
        );
        const inTool = await bright(frame);
        expect(
          inTool.length,
          `bright buttons in the tool: ${inTool.join(", ")}`,
        ).toBeLessThanOrEqual(1);

        if (start === null) return;
        const control = frame.locator(`${start}:visible`).first();
        await expect(control, "the tool's Start").toBeVisible();

        // 2. Start on the first screen: all of it, at this view's size.
        const box = (await control.boundingBox())!;
        if (!START_BELOW_FIRST_SCREEN[id]?.includes(view.name)) {
          expect(box.y + box.height, "Start's bottom edge").toBeLessThanOrEqual(
            view.height,
          );
          expect(box.y, "Start's top edge").toBeGreaterThanOrEqual(0);
        }

        // 3. Nothing moves on Start. Every control the tool shows, the frame and the page's scroll, before and after.
        await frame.evaluate(`(() => {
          const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
          window.__before = [...document.querySelectorAll('button,input,select,textarea,summary,a[href]')]
            .filter(visible).map((el) => { const r = el.getBoundingClientRect(); return { el, x: r.left, y: r.top }; });
        })()`);
        const frameBefore = (await iframe.boundingBox())!;
        const scrollBefore = await page.evaluate(() => window.scrollY);
        const signature = () =>
          control.evaluate(
            (el) =>
              `${el.textContent}|${el.getAttribute("aria-label")}|${el.className}|${(el as HTMLButtonElement).disabled}`,
          );
        const before = await signature();
        await control.click();
        // Wait for Start to answer (it becomes Stop, or a count-in shows), then for the layout to hold still.
        await expect
          .poll(signature, { timeout: 5_000 })
          .not.toBe(before)
          .catch(() => undefined);
        await frame.evaluate(
          () =>
            new Promise<void>((resolve) => {
              const hold = () =>
                document.documentElement.scrollHeight +
                "|" +
                [...document.querySelectorAll("button")]
                  .map((b) => Math.round(b.getBoundingClientRect().top))
                  .join(",");
              let last = hold();
              let same = 0;
              const tick = () => {
                const now = hold();
                same = now === last ? same + 1 : 0;
                last = now;
                if (same >= 12)
                  resolve(); // 12 frames (0.2 s) without a change
                else requestAnimationFrame(tick);
              };
              requestAnimationFrame(tick);
            }),
        );
        const moved = (await frame.evaluate(`(() => {
          const moved = [];
          for (const { el, x, y } of window.__before) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue; // hidden by Start (a mode switch, a hint): not moved
            if (Math.abs(r.left - x) > ${MOVE_TOLERANCE} || Math.abs(r.top - y) > ${MOVE_TOLERANCE})
              moved.push((el.id || el.innerText || el.tagName).trim().slice(0, 30) + " " + Math.round(r.left - x) + "," + Math.round(r.top - y));
          }
          return moved;
        })()`)) as string[];
        const frameAfter = (await iframe.boundingBox())!;
        const problems = [...moved.map((m) => `control ${m}`)];
        if (Math.abs(frameAfter.y - frameBefore.y) > MOVE_TOLERANCE)
          problems.push(
            `frame top ${Math.round(frameAfter.y - frameBefore.y)}`,
          );
        if (Math.abs(frameAfter.height - frameBefore.height) > MOVE_TOLERANCE)
          problems.push(
            `frame height ${Math.round(frameAfter.height - frameBefore.height)}`,
          );
        if ((await page.evaluate(() => window.scrollY)) !== scrollBefore)
          problems.push("page scrolled");
        if (REPORT)
          console.log(
            view.name,
            id,
            "top",
            Math.round(top),
            "start",
            Math.round(box.y),
            "moved",
            JSON.stringify(problems.slice(0, 4)),
          );
        if (MOVES_ON_START[id]?.includes(view.name))
          expect(
            problems,
            `${id} no longer moves on Start at ${view.name}: remove it from MOVES_ON_START`,
          ).not.toEqual([]);
        else
          expect(problems, "things that moved when Start was pressed").toEqual(
            [],
          );
      });
    }
  });
}

/**
 * U8, one press does it (rule 9): a built-in template's Save on its own page saves at once, with no "Save …?"
 * question after it. The same template in the Workshop, where it may have been edited, still gets the app's own
 * Save button (print-and-rows.spec.ts). The questions the app keeps are listed in apps/web/src/app/interaction/one-press.test.ts.
 */
test("a built-in template's Save saves on one press", async ({ page }) => {
  // Tall enough that Save needs no scroll: a click right after scrolling a tool's frame into view can
  // reach the page instead of the frame (Chromium's frame hit-test lags the scroll), and nothing is saved.
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/practice/printable-staff-paper");
  const frame = page.frameLocator("iframe").first();
  await expect(frame.locator("#save")).toBeVisible({ timeout: 15_000 });
  const download = page.waitForEvent("download");
  await frame.locator("#save").click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
