// The nine phone items of E12 (docs/human-tasks.md), each in the state people meet it, at three phone sizes in
// light and dark. No real builds: the AI's stream is written here.
//   OUT=<folder> E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 npx playwright test -c scripts/shots/shots.config.ts phoneui
// WIDTHS=390 SCHEMES=light narrows it; -g picks a scene by name.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { MUTE_SCRIPT } from "../../tests/mute";

const OUT = process.env.OUT ?? ".cache/shots/phoneui";
mkdirSync(OUT, { recursive: true });
const WIDTHS = (process.env.WIDTHS ?? "360,390,430").split(",").map(Number);
const SCHEMES = (process.env.SCHEMES ?? "light,dark").split(",") as (
  | "light"
  | "dark"
)[];

type Shot = (name: string, full?: boolean) => Promise<unknown>;
type Scene = (page: Page, shot: Shot) => Promise<void>;

const frameOf = (page: Page) =>
  page.frameLocator('iframe[data-testid="tool-iframe"]');
const sandboxOf = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;
async function open(page: Page, id: string) {
  await page.goto(`/templates/${id}`);
  await expect(
    frameOf(page).locator("lab-play-button, button").first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1200);
}
/** Bring part of the tool to the middle of the screen. */
const see = (page: Page, selector: string) =>
  frameOf(page)
    .locator(selector)
    .first()
    .scrollIntoViewIfNeeded()
    .catch(() => {});

const MODELS = ["opus-5.5", "haiku-5.5"].map((id) => ({
  id: `anthropic/claude-${id}`,
  name: `Anthropic: Claude ${id}`,
  inputPrice: 1,
  outputPrice: 5,
  contextLength: 1_000_000,
  recommended: true,
}));
/** Stand-in for the builder: `send` writes one event of its stream. */
async function mockBuilder(page: Page) {
  await page.route("**/api/status", (r) =>
    r.fulfill({
      json: {
        configured: true,
        defaultModel: MODELS[0]!.id,
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (r) => r.fulfill({ json: MODELS }));
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    const encoder = new TextEncoder();
    let to: ReadableStreamDefaultController<Uint8Array> | null = null;
    Object.assign(window, {
      __gen: (event: unknown) => {
        to?.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        if ((event as { type: string }).type === "tool") to?.close();
      },
    });
    window.fetch = (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (!url.endsWith("/api/generate")) return real(input, init);
      return Promise.resolve(
        new Response(
          new ReadableStream<Uint8Array>({ start: (c) => void (to = c) }),
          {
            headers: { "Content-Type": "application/x-ndjson" },
          },
        ),
      );
    };
  });
  return (event: unknown) =>
    page.evaluate(
      (e) => (window as unknown as { __gen: (e: unknown) => void }).__gen(e),
      event,
    );
}
const built = (title: string, version = 1) => ({
  type: "tool",
  tool: {
    manifest: {
      id: "tap-trainer-abc123",
      version,
      sdkVersion: "0",
      title,
      description: "Tap in time.",
      category: "Rhythm",
      instructions: "Tap along.",
      permissions: [],
    },
    html: `<div class="lab-stack"><h2>${title}</h2><div class="lab-row"><lab-play-button></lab-play-button><lab-tempo></lab-tempo></div><button class="lab-pad" id="ok" style="min-height:160px">Tap</button><button disabled>Hear it back</button></div>`,
  },
  summary: `Here is ${title}.`,
  usage: {
    model: MODELS[1]!.id,
    promptTokens: 300,
    completionTokens: 200,
    cachedTokens: 0,
    cost: 0.01,
  },
});
const REQUEST =
  "A tapping game for swung eighth notes: four bars with the click, then four bars without it, and show me which notes rushed. Start at 70 BPM and go up a little after every clean round.";

const SCENES: Record<string, Scene> = {
  async templates(page, shot) {
    await page.goto("/templates");
    await page.waitForTimeout(1000);
    await shot("1-templates-first-visit");
    for (const id of [
      "groove-pads",
      "rhythm-reading",
      "chord-play-along",
      "looper",
    ]) {
      await page.goto(`/templates/${id}`);
      await page.waitForTimeout(1200);
    }
    await page.goto("/templates");
    await page.waitForTimeout(1500);
    await shot("1-templates");
  },
  async community(page, shot) {
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:community", "device"),
    );
    await page.goto("/community");
    await page.waitForTimeout(1500);
    await page.evaluate(async () => {
      const path = "/src/services/community/community.ts";
      const { DeviceCommunity } = await import(/* @vite-ignore */ path);
      const store = new DeviceCommunity();
      const me = localStorage.getItem("practice-lab:guest-id") ?? "guest-me";
      const list: [string, string, string, string, string?][] = [
        [
          "Swing Eighths Drill",
          "Practice swung eighths against a ride pattern.",
          "Rhythm",
          "Sam",
        ],
        [
          "Neapolitan Sixth and Augmented Sixth Chord Recognition",
          "Hear the pre-dominant chords of the common-practice period in context and name each one before the cadence resolves.",
          "Ear training",
          "Maximiliana Featherstonehaugh",
          "piano and keys",
        ],
        ["Drone", "A drone.", "Technique", "Lee"],
        [
          "Shell Voicings",
          "Play rootless voicings through all twelve keys.",
          "Theory",
          "Ana",
          "guitar",
        ],
        [
          "Bow Speed",
          "Even bow strokes over long tones, with a level line to follow.",
          "Technique",
          "Yuki",
          "strings",
        ],
      ];
      for (const [
        i,
        [title, description, category, ownerName, instrument],
      ] of list.entries()) {
        const toolId = `tool-${i}-abc123`;
        const ownerId = i === 2 ? me : `someone-${i}`;
        const id = `${ownerId}_${toolId}`;
        await store.publish({
          id,
          ownerId,
          ownerName,
          toolId,
          version: i + 1,
          title,
          description,
          category,
          ...(instrument ? { instrument, level: "intermediate" } : {}),
          tool: {
            manifest: {
              id: toolId,
              version: 1,
              sdkVersion: "0",
              title,
              description,
              category,
            },
            html: "<p>Hi</p>",
          },
        });
        if (i < 2)
          for (const uid of ["a", "b"].slice(i))
            await store.saveReview({
              toolKey: `community:${id}`,
              uid,
              name: "Kim",
              rating: 9 + i,
              text: "",
            });
      }
    });
    await page.reload();
    await page.waitForTimeout(1500);
    await shot("2-community-top");
    const grid = page.getByTestId("community-list");
    await grid.evaluate((el) =>
      window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70),
    );
    await page.waitForTimeout(500);
    await shot("2-community");
    await page.getByTestId("card-manage").first().click();
    await shot("2-community-menu");
  },
  async workshop(page, shot) {
    const send = await mockBuilder(page);
    await page.goto("/new");
    await page.waitForTimeout(1200);
    await shot("3-workshop-empty");
    await page.getByTestId("hero-prompt").fill(REQUEST);
    await page.getByTestId("hero-build").click();
    await expect(page.getByTestId("ai-status")).toBeVisible();
    await page.waitForTimeout(400);
    await send({
      type: "brief",
      brief: {
        title: "Swing Tap",
        plan: "A click for four bars, silence for four, and a chart of every tap against the swung grid.",
      },
    });
    await send({ type: "progress", chars: 2400 });
    await page.waitForTimeout(900);
    await shot("4-building");
    await shot("4-building-full", true);
    await send(built("Swing Tap"));
    await expect(frameOf(page).locator("#ok")).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1200);
    await shot("4-ready");
    await shot("4-ready-full", true);
    const panel = page.getByTestId("build-panel");
    if (await panel.count()) {
      await panel.locator("summary").click();
      await panel.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await shot("4-reopened");
      await page.evaluate(() => scrollTo(0, 0));
      await page.getByTestId("to-prompt").click();
      await page.waitForTimeout(500);
      await shot("3-describe-a-change");
    }
  },
  async editTemplate(page, shot) {
    await mockBuilder(page);
    await page.goto("/templates/groove-pads/edit");
    await expect(frameOf(page).locator("lab-play-button button")).toBeVisible({
      timeout: 20_000,
    });
    await page.waitForTimeout(1200);
    await shot("3-workshop-tool");
    await shot("3-workshop-tool-full", true);
  },
  async rhythm(page, shot) {
    await open(page, "rhythm-reading");
    await shot("5-rhythm-before-play");
    const tool = frameOf(page);
    const box = sandboxOf(page);
    await box.evaluate("lab.clock.bpm = 200");
    const play = tool.locator("lab-play-button button");
    for (const off of [0.045, 0.01]) {
      // Every written note as its time comes: mostly close, one late, one early.
      const tapAll = `(async () => { const list = [...expected]; for (const [i, e] of list.entries()) { const due = e.time + [${off}, 0.012, 0.055, -0.045][i % 4]; while (lab.clock.inputTime() < due) await new Promise((r) => setTimeout(r, 5)); tap(due); } })()`;
      await play.press("Enter");
      await expect(tool.locator("#phase")).toHaveText(/Your turn: bar 1/, {
        timeout: 15_000,
      });
      void box.evaluate(tapAll).catch(() => {});
      await expect(tool.locator("#last")).toHaveText(/You got it|ms/, {
        timeout: 8_000,
      });
      await see(page, "#timeline");
      if (off < 0.02) await shot("9-rhythm-you-got-it");
      await expect(play).toHaveAttribute("data-playing", "false", {
        timeout: 20_000,
      });
    }
    await page.waitForTimeout(500);
    await see(page, "#timeline");
    await shot("5-rhythm-after");
    if (await tool.locator("#earlier").count()) {
      await tool.locator("#earlier > summary").click();
      await tool.locator("#takes summary").first().click();
      await page.waitForTimeout(400);
      await see(page, "#takes");
      await shot("5-rhythm-earlier-open");
    }
    await shot("5-rhythm-full", true);
  },
  async keys(page, shot) {
    await open(page, "key-signature-reader");
    await shot("6-keys-read");
    await sandboxOf(page).evaluate(() => {
      for (const b of document.querySelectorAll<HTMLElement>("button"))
        if (/^Write/.test(b.textContent!.trim())) return b.click();
    });
    await page.waitForTimeout(800);
    await shot("6-keys-write");
    await frameOf(page)
      .locator("lab-staff-input .lab-staff-input-staff")
      .focus();
    for (const key of "fcgdaeb") await page.keyboard.press(key);
    await page.waitForTimeout(500);
    await shot("6-keys-write-seven");
  },
  async sliders(page, shot) {
    await open(page, "groove-pads");
    await shot("7-groove-pads");
    await shot("7-groove-pads-full", true);
    await open(page, "standard-metronome");
    await shot("7-metronome");
    await open(page, "chord-play-along");
    await shot("8-chord-play-along-full", true);
    await open(page, "looper");
    await shot("8-looper-full", true);
    await open(page, "tab-riff-trainer");
    await shot("8-tab-riff-full", true);
  },
  async polyrhythm(page, shot) {
    await open(page, "polyrhythm-trainer");
    const tool = frameOf(page);
    const box = sandboxOf(page);
    await box.evaluate("lab.clock.bpm = 60");
    await tool.locator("lab-play-button button").press("Enter");
    // The low voice in time as its notes come: the first close, the next late.
    void box
      .evaluate(
        `(async () => { let n = 0; for (;;) { const e = expected.b[n]; if (!e) { await new Promise((r) => setTimeout(r, 20)); continue; } const due = e.time + [0.01, 0.07][n % 2]; while (lab.clock.inputTime() < due) await new Promise((r) => setTimeout(r, 5)); tap(due, "b"); n += 1; if (n > 9) return; } })()`,
      )
      .catch(() => {});
    await expect(tool.locator("#cycle")).toContainText("score", {
      timeout: 25_000,
    });
    await expect(tool.locator(".mark")).toHaveCount(2, { timeout: 10_000 });
    await shot("9-polyrhythm");
  },
  async gaps(page, shot) {
    await open(page, "gap-click-ramp");
    const tool = frameOf(page);
    const box = sandboxOf(page);
    await box.evaluate("lab.clock.bpm = 200");
    await tool.locator("lab-play-button button").press("Enter");
    // Tap every beat, a little off in turn.
    await box.evaluate(
      `lab.clock.onBeat(({ time, beat }) => { if (typeof tap === "function") try { tap(time + [0.01, 0.05, -0.07, 0][(beat ?? 0) % 4]); } catch {} })`,
    );
    await expect(tool.locator("#verdict"))
      .toContainText("click came back", { timeout: 25_000 })
      .catch(() => {});
    await see(page, "#chart");
    await shot("9-timing-trainer");
  },
  async words(page, shot) {
    // Groove Pads: the band drops out for a bar; taps close to the beat, then a late return.
    await open(page, "groove-pads");
    let tool = frameOf(page);
    let box = sandboxOf(page);
    await box.evaluate(
      `(() => { const d = document.querySelector("#dropout"); d.value = "3-1"; d.dispatchEvent(new Event("change", { bubbles: true })); lab.clock.bpm = 180; })()`,
    );
    await tool.locator("lab-play-button button").press("Enter");
    await expect
      .poll(() => box.evaluate("silent.length"), {
        timeout: 15_000,
        intervals: [20],
      })
      .toBeGreaterThan(0);
    await box.evaluate(
      "for (let k = 0; k < 5; k++) tap(silent[0].time + k * 60 / lab.clock.bpm + (k === 4 ? 0.06 : 0.01))",
    );
    await expect(tool.locator("#drift")).toContainText("On its return", {
      timeout: 8_000,
    });
    await see(page, "#drift");
    await shot("9-groove-pads");
    // Trade Fours: one trade close, one late.
    await open(page, "trade-fours");
    tool = frameOf(page);
    box = sandboxOf(page);
    await box.evaluate("lab.clock.bpm = 160");
    await tool.locator("lab-play-button button").press("Enter");
    for (const [pass, off] of [0.02, 0.06].entries()) {
      await expect
        .poll(
          () =>
            box.evaluate(`expected.filter((e) => e.pass === ${pass}).length`),
          { timeout: 20_000, intervals: [20] },
        )
        .toBeGreaterThan(0);
      await box.evaluate(
        `for (const e of expected.filter((e) => e.pass === ${pass})) tap(e.time + ${off})`,
      );
      await expect(tool.locator("#trades li")).toHaveCount(pass + 1, {
        timeout: 15_000,
      });
    }
    await see(page, "#trades");
    await shot("9-trade-fours");
  },
};

for (const [scene, run] of Object.entries(SCENES))
  for (const width of WIDTHS)
    for (const scheme of SCHEMES)
      test(`phoneui-${scene}-${width}-${scheme}-phone`, async ({ browser }) => {
        const context = await browser.newContext({
          viewport: {
            width,
            height: width === 360 ? 740 : width === 390 ? 844 : 932,
          },
          colorScheme: scheme,
          deviceScaleFactor: 2,
          hasTouch: true,
          isMobile: true,
        });
        const page = await context.newPage();
        await page.addInitScript(MUTE_SCRIPT);
        await run(page, (name, full = false) =>
          page.screenshot({
            path: `${OUT}/${name}-${width}-${scheme}.png`,
            fullPage: full,
          }),
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          "no sideways scroll",
        ).toBeLessThanOrEqual(0);
        await context.close();
      });
