// Every kind of page at desktop and phone width: a first visit (guest, nothing saved) and someone signed in with
// tools, routines, lessons and videos. Then menus, dialogs, empty and error states. See polish.config.ts for the command.
import {
  test as base,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { MUTE_SCRIPT } from "../../tests/mute";
import { backup, seedCommunity } from "./polish-data";

const OUT = process.env.OUT ?? ".cache/shots/polish";
mkdirSync(OUT, { recursive: true });
const only = process.env.ONLY?.split(",");
const schemes = (process.env.SCHEMES ?? "light").split(",") as (
  | "light"
  | "dark"
)[];
type Who = "new" | "full";
type State = Awaited<ReturnType<BrowserContext["storageState"]>>;

const PAGES: [name: string, path: string, who?: Who][] = [
  ["home", "/"],
  ["tools", "/tools"],
  ["files", "/files"],
  ["templates", "/templates"],
  ["community", "/community"],
  ["community-entry", "/community/someone-1_neapolitan-def456"],
  ["discover", "/discover"],
  ["profile", "/u/sam-drums"],
  ["profile-edit", "/profile"],
  ["post", "/posts/post-one"],
  ["post-new", "/posts/new"],
  ["new", "/new"],
  ["edit-template", "/templates/groove-pads/edit"],
  ["your-tool", "/t/swing-eighths-abc123", "full"],
  ["your-tool-edit", "/t/swing-eighths-abc123/edit", "full"],
  ["tool-metronome", "/templates/standard-metronome"],
  ["tool-tuner", "/templates/chromatic-tuner"],
  ["tool-ear", "/templates/interval-ear"],
  ["tool-looper", "/templates/looper"],
  ["tool-song-studio", "/templates/song-studio"],
  ["tool-score-player", "/templates/score-player"],
  ["tool-staff-writer", "/templates/staff-writer"],
  ["tool-fretboard", "/templates/fretboard-shapes"],
  ["tool-groove-pads", "/templates/groove-pads"],
  ["tool-play-along", "/templates/chord-play-along"],
  ["tool-video-loop", "/templates/video-loop-practice"],
  ["tool-theory", "/templates/theory-calculator"],
  ["practice", "/practice/interval-ear-training"],
  ["calendar", "/calendar"],
  ["routine", "/routines/routine-morning", "full"],
  ["routine-play", "/routines/routine-morning/play", "full"],
  ["lessons", "/lessons"],
  ["lesson-new", "/lessons/new"],
  ["lesson", "/lessons/lesson-one", "full"],
  ["videos", "/videos"],
  ["live", "/live"],
  ["history", "/history"],
  ["settings", "/settings"],
  ["billing", "/settings?billing", "full"],
  ["pricing", "/pricing"],
  ["start", "/start"],
  ["about", "/about"],
  ["accuracy", "/accuracy"],
  ["guides", "/guides"],
  ["feedback", "/feedback"],
  ["terms", "/terms"],
  ["privacy", "/privacy"],
  ["admin", "/dev/admin", "new"],
  ["not-found", "/nope-404"],
  ["missing-tool", "/t/nothing-here"],
  ["missing-routine", "/routines/nothing-here"],
];

const frame = (page: Page) =>
  page.frameLocator('iframe[data-testid="tool-iframe"]');
/** Open menus and dialogs: what to press, from which page. */
const OPEN: [
  name: string,
  path: string,
  who: Who,
  (p: Page) => Promise<unknown>,
][] = [
  ["menu-phone", "/", "full", (p) => p.getByTestId("menu-button").click()],
  ["menu-account", "/", "full", (p) => p.getByTestId("account").click()],
  [
    "menu-tool",
    "/templates/interval-ear",
    "full",
    (p) => p.getByTestId("tool-menu").click(),
  ],
  [
    "menu-card",
    "/tools",
    "full",
    (p) => p.getByTestId("card-menu").first().click(),
  ],
  [
    "menu-tip",
    "/templates",
    "full",
    (p) => p.getByTestId("page-tip-toggle").click(),
  ],
  [
    "dialog-publish",
    "/t/swing-eighths-abc123",
    "full",
    async (p) => {
      await p.getByTestId("tool-menu").click();
      await p
        .getByTestId("tool-menu-list")
        .getByText(/publish|share/i)
        .first()
        .click();
    },
  ],
  [
    "dialog-delete-account",
    "/settings",
    "full",
    (p) =>
      p
        .getByRole("button", { name: /delete.*account/i })
        .first()
        .click(),
  ],
  [
    "dialog-routine-steps",
    "/routines/routine-morning",
    "full",
    (p) => p.getByTestId("add-steps").click(),
  ],
  [
    "tool-settings",
    "/templates/interval-ear",
    "new",
    (p) => frame(p).getByText("Settings", { exact: true }).first().click(),
  ],
  [
    "search-none",
    "/templates",
    "new",
    (p) => p.getByRole("searchbox").first().fill("zzzz nothing"),
  ],
];

const MODELS = ["opus-5.5", "haiku-5.5"].map((id) => ({
  id: `anthropic/claude-${id}`,
  name: `Anthropic: Claude ${id}`,
  inputPrice: 1,
  outputPrice: 5,
  contextLength: 1_000_000,
  recommended: true,
}));

async function newPage(
  browser: Browser,
  phone: boolean,
  scheme: "light" | "dark",
  storageState?: State,
) {
  const context = await browser.newContext({
    baseURL: `http://localhost:${process.env.E2E_LIVE_PORT ?? 5363}`,
    viewport: phone
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 2 : 1,
    ...(phone ? { hasTouch: true, isMobile: true } : {}),
    colorScheme: scheme,
    reducedMotion: "reduce",
    ...(storageState ? { storageState } : {}),
  });
  await context.addInitScript(MUTE_SCRIPT);
  await context.addInitScript(() => {
    localStorage.setItem("practice-lab:features", "profiles");
    localStorage.setItem(
      "practice-lab:mic-latency",
      JSON.stringify({
        latencyMs: 0,
        source: "measured",
        at: "2026-12-19T00:00:00.000Z",
      }),
    );
  });
  const page = await context.newPage();
  // No AI is called: the builder only learns that it is there.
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
  return page;
}

/** Until the page (and its tool's frame) has stopped changing for half a second, at most 6 s. */
async function still(page: Page) {
  await page.waitForLoadState("load");
  const look = async () =>
    (
      await Promise.all(
        page
          .frames()
          .map((f) =>
            f
              .evaluate(
                () =>
                  `${document.body?.innerHTML.length} ${document.body?.scrollHeight} ${document.fonts.status}`,
              )
              .catch(() => ""),
          ),
      )
    ).join();
  let last = "";
  let since = Date.now();
  const end = since + 6000;
  while (Date.now() < end && Date.now() - since < 600) {
    const now = await look();
    if (now !== last) {
      last = now;
      since = Date.now();
    }
    await page.waitForTimeout(100);
  }
}

const test = base.extend<object, { full: State }>({
  full: [
    async ({ browser }, use, info) => {
      const phone = info.project.name === "phone";
      // STATE=<folder>: keep the signed-in account between runs, while the emulators stay up.
      const kept =
        process.env.STATE && `${process.env.STATE}/${info.project.name}.json`;
      if (kept && existsSync(kept))
        return use(JSON.parse(readFileSync(kept, "utf8")) as State);
      await seedCommunity();
      const page = await newPage(browser, phone, "light");
      await page.goto("/settings");
      await page.waitForFunction(() => "__testSignIn" in window);
      await page.evaluate(
        (email) =>
          (
            window as unknown as { __testSignIn: (e: string) => Promise<void> }
          ).__testSignIn(email),
        `maria.${info.project.name}@example.com`,
      );
      await page.waitForTimeout(2500);
      await page.goto("/settings");
      await page.waitForTimeout(1500);
      await page.getByTestId("import-all").setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(backup()),
      });
      await page.waitForTimeout(5000);
      await page.screenshot({
        path: `${OUT}/setup-${info.project.name}.png`,
        fullPage: true,
      });
      // The beta pages, as someone who turned them on.
      for (const name of [
        /^Lessons/,
        /^Live lessons/,
        /^YouTube library/,
        /^Calendar/,
      ])
        await page.getByRole("checkbox", { name }).check({ timeout: 4000 });
      await page.waitForTimeout(1500);
      const state = await page.context().storageState({ indexedDB: true });
      await page.context().close();
      if (kept) writeFileSync(kept, JSON.stringify(state));
      await use(state);
    },
    { scope: "worker", timeout: 120_000 },
  ],
});

for (const scheme of schemes) {
  for (const [name, path, one] of PAGES)
    for (const who of one ? [one] : (["new", "full"] as const))
      if (!only || only.includes(name))
        test(`${name}-${who}-${scheme}`, async ({ browser, full }, info) => {
          const phone = info.project.name === "phone";
          const page = await newPage(
            browser,
            phone,
            scheme,
            who === "full" ? full : undefined,
          );
          await page.goto(path);
          await still(page);
          const file = `${name}-${info.project.name}-${who}-${scheme}`;
          const over = await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (over > 0)
            appendFileSync(`${OUT}/overflow.txt`, `${file} +${over}px\n`);
          await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: true });
          await page.context().close();
        });
  for (const [name, path, who, act] of OPEN)
    if (!only || only.includes(name))
      test(`${name}-${who}-${scheme}`, async ({ browser, full }, info) => {
        const phone = info.project.name === "phone";
        const page = await newPage(
          browser,
          phone,
          scheme,
          who === "full" ? full : undefined,
        );
        page.setDefaultTimeout(12_000);
        await page.goto(path);
        await still(page);
        await act(page);
        await page.waitForTimeout(900);
        await page.screenshot({
          path: `${OUT}/${name}-${info.project.name}-${who}-${scheme}.png`,
        });
        await page.context().close();
      });
}
