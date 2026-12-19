import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { status, toolFrame } from "./helpers";

// Bryan's iPhone report (19 December 2026), on "Im wunderschönen Monat Mai" (Dichterliebe, Op. 48) with one
// stave shown: long lines crossed the whole score, the cursor stood still for several notes and then jumped,
// and he wanted the notes playing coloured instead of a box. WebKit at phone size; nothing is heard.

const { defaultBrowserType: _, ...iPhone } = devices["iPhone 13"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

async function open(page: Page) {
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const sheet = toolFrame(page).locator("lab-sheet");
  await sheet
    .locator('[data-f="library"]')
    .selectOption("schumann-im-wunderschonen-monat-mai");
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  // WebKit stops drawing frames in a tool frame that's off screen, and the cursor follows the frames.
  await sheet.locator("svg").first().scrollIntoViewIfNeeded();
  return sheet;
}

const lowerStaveAlone = (sheet: Locator) =>
  sheet.evaluate((el) =>
    (el as HTMLElement & { isolate(t: object): unknown }).isolate({ part: 1, staff: 1 }),
  );

/** Thin vertical lines taller than 2.5 staves: none belong in a score drawn one stave a system. */
const longLines = (sheet: Locator) =>
  sheet.evaluate((el) => {
    const svg = el.querySelector("svg")!;
    const stave = svg.querySelector(".vf-stave") as SVGGraphicsElement | null;
    const staveHeight = stave?.getBBox().height || 40;
    const long: string[] = [];
    for (const shape of svg.querySelectorAll("path, line, rect")) {
      const box = (shape as SVGGraphicsElement).getBBox();
      if (box.width < 4 && box.height > staveHeight * 2.5)
        long.push(`${shape.getAttribute("class")} at x ${Math.round(box.x)}, ${Math.round(box.height)} tall`);
    }
    return long;
  });

test("one stave shown draws no lines across the score", async ({ page }) => {
  const sheet = await open(page);
  await lowerStaveAlone(sheet);
  await expect(sheet).toHaveAttribute("data-staves", "1");
  expect(await longLines(sheet)).toEqual([]);
  // And back to every stave: the beams between the piano's staves are drawn again.
  await sheet.getByRole("button", { name: "Show all staves" }).press("Enter");
  await expect(sheet).toHaveAttribute("data-staves", "3");
});

for (const alone of [false, true]) {
  test(`colours every note as it plays, in order${alone ? ", one stave shown" : ""}`, async ({ page }) => {
    test.setTimeout(60_000);
    const sheet = await open(page);
    if (alone) await lowerStaveAlone(sheet);
    await sheet.evaluate((el) => {
      const w = window as unknown as { moves: { step: number; lit: number }[] };
      w.moves = [];
      const heads = () => [...el.querySelectorAll<SVGElement>("svg .vf-notehead")];
      // A head's own ink, to tell a coloured one.
      for (const head of heads()) head.dataset.ink = head.getAttribute("fill") ?? "";
      el.addEventListener("move", (event) => {
        const detail = (event as CustomEvent<{ step: number }>).detail;
        let lit = 0;
        for (const head of heads())
          if (head.getAttribute("fill") !== head.dataset.ink) {
            head.dataset.lit = "1";
            lit++;
          }
        w.moves.push({ step: detail.step, lit });
      });
      const speed = el.querySelector<HTMLInputElement>('[data-f="speed"]')!;
      speed.value = "200";
      speed.dispatchEvent(new Event("input", { bubbles: true }));
      speed.dispatchEvent(new Event("change", { bubbles: true }));
    });
    // No box over the notes: the cursor that walks the score is not seen.
    await sheet.getByRole("button", { name: "Play" }).press("Enter");
    await expect(sheet).toHaveAttribute("data-bar", "5", { timeout: 30_000 });
    const opacity = await sheet.evaluate((el) => {
      const cursor = el.querySelector<HTMLImageElement>('img[id^="cursorImg"]');
      if (!cursor || cursor.hidden || getComputedStyle(cursor).display === "none") return 0;
      // The cursor is a picture of a filled box; alpha 0 draws it fully transparent.
      const canvas = document.createElement("canvas");
      canvas.width = cursor.naturalWidth || 1;
      canvas.height = cursor.naturalHeight || 1;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(cursor, 0, 0);
      return Math.max(...ctx.getImageData(0, 0, canvas.width, canvas.height).data.filter((_, i) => i % 4 === 3));
    });
    expect(opacity).toBe(0);
    // The notes playing are in the lit keys' colour, not the ink's.
    expect(
      await sheet.evaluate((el) => {
        const lit = [...el.querySelectorAll<SVGElement>("svg .vf-notehead")].find((head) => head.getAttribute("fill") !== head.dataset.ink);
        const colour = getComputedStyle(el).getPropertyValue("--lab-key-lit").trim();
        return { colour: lit && getComputedStyle(lit).fill, wanted: colour && (() => { const probe = document.createElementNS("http://www.w3.org/2000/svg", "path"); probe.style.fill = colour; el.append(probe); const fill = getComputedStyle(probe).fill; probe.remove(); return fill; })() };
      }).then(({ colour, wanted }) => colour === wanted && !!wanted),
    ).toBe(true);
    await sheet.getByRole("button", { name: "Stop" }).press("Enter");

    const result = await sheet.evaluate((el) => {
      const w = window as unknown as { moves: { step: number; lit: number }[] };
      // Every note drawn in bars 1–4 (measures 0–3) was coloured at some point. Rests are drawn as heads too:
      // here they're the heads without a stem (these bars have no whole notes), and grace notes aren't steps.
      const missed = [...el.querySelectorAll<SVGElement>("svg .vf-notehead")].filter(
        (head) =>
          /^osmd-m[0-3]-/.test(head.closest(".vf-measure")?.id ?? "") &&
          !head.closest("[class*=grace]") &&
          document.getElementById(`${head.closest(".vf-stavenote")?.id}-stem`) &&
          head.dataset.lit !== "1",
      ).length;
      const stillLit = [...el.querySelectorAll<SVGElement>("svg .vf-notehead")].filter(
        (head) => head.getAttribute("fill") !== head.dataset.ink,
      ).length;
      return { moves: w.moves, missed, stillLit };
    });
    // The cursor went through every step in order, none skipped...
    const steps = result.moves.map((move) => move.step);
    expect(steps.length).toBeGreaterThan(20);
    expect(steps.every((step, i) => i === 0 || step === steps[i - 1]! + 1)).toBe(true);
    // ...something was coloured at each, every note drawn got its turn, and Stop put the ink back.
    // (With one stave shown, the pickup's only note is on a hidden stave: nothing to colour yet.)
    const firstLit = result.moves.findIndex((move) => move.lit > 0);
    expect(firstLit).toBeLessThanOrEqual(alone ? 1 : 0);
    expect(result.moves.slice(firstLit).every((move) => move.lit > 0)).toBe(true);
    expect(result.missed).toBe(0);
    expect(result.stillLit).toBe(0);
  });
}
