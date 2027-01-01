/**
 * The phone apps offline (docs/plans/phone-apps/mobile-offline.md), with the browser set offline. The apps answer
 * their own copy of the sandbox natively; here a route plays that part, from the built sandbox with the same
 * files and headers the native code sends (apps/sandbox/headers.mjs). The app is loaded online first, as
 * the app's bundle always is, then the network goes away.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  offlineSandboxHeaders,
  shipsOffline,
} from "../../../apps/sandbox/headers.mjs";
import {
  APP_ORIGIN,
  SANDBOX_ORIGIN,
  SANDBOX_PORT,
  SPARE_PORTS,
} from "../origins";
import { runTool, toolFile, toolFrame } from "../helpers";

const OFFLINE = "http://offline-sandbox.test";
const SANDBOX_DIST = join(
  import.meta.dirname,
  "../../../apps/sandbox",
  process.env.PL_E2E_ID || SPARE_PORTS
    ? `dist-e2e-${process.env.PL_E2E_ID ?? SANDBOX_PORT}`
    : "dist",
);
const HEADERS = offlineSandboxHeaders({
  sandboxOrigin: OFFLINE,
  appOrigins: [APP_ORIGIN],
}) as Record<string, Record<string, string>>;

const TYPES: Record<string, string> = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  mp3: "audio/mpeg",
  woff2: "font/woff2",
  woff: "font/woff",
};

/** Answers the stand-in origin like the apps' native handlers, and records what was asked for. */
async function serveAppCopy(context: BrowserContext) {
  const served: string[] = [];
  await context.route(`${OFFLINE}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const headers =
      HEADERS[path] ??
      Object.entries(HEADERS).find(
        ([key]) => key.endsWith("/") && path.startsWith(key),
      )?.[1];
    if (!headers || !shipsOffline(path.slice(1)) || path.includes("..")) {
      await route.fulfill({ status: 404, body: "" });
      return;
    }
    try {
      const body = await readFile(join(SANDBOX_DIST, path));
      served.push(path);
      await route.fulfill({
        status: 200,
        headers: {
          ...headers,
          "Content-Type": TYPES[path.split(".").pop() ?? ""] ?? "",
        },
        body,
      });
    } catch {
      await route.fulfill({ status: 404, body: "" });
    }
  });
  await context.addInitScript((origin) => {
    localStorage.setItem("practice-lab:test-offline-sandbox", origin);
  }, OFFLINE);
  return served;
}

/** The sandbox page the tool runs in, without the parts of the SDK named after its # (sandboxAddress). */
const iframeSrc = async (page: Page) =>
  (await page.getByTestId("tool-iframe").getAttribute("src"))?.replace(
    /#.*$/,
    "",
  );

/** Leaves the page in the app, without a page load (none is possible offline). */
async function leaveToLibrary(page: Page, name = "Library") {
  await page.getByRole("link", { name }).first().click();
  await expect(page.getByTestId("tool-iframe")).toHaveCount(0);
  // The dev server serves each module on demand; in the apps every file is already on the phone. Let the
  // library's lazy parts arrive before the network goes, or chunk recovery reloads the page. Not
  // "networkidle": something on the page may keep asking the network (the local Worker isn't running).
  await expect
    .poll(
      async () => {
        const before = await page.evaluate(
          () => performance.getEntriesByType("resource").length,
        );
        await page.waitForTimeout(750);
        const after = await page.evaluate(
          () => performance.getEntriesByType("resource").length,
        );
        return after === before;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

test("a template runs offline on the app's own sandbox, with its samples", async ({
  page,
  context,
}) => {
  const served = await serveAppCopy(context);
  // Where /practice/offbeat-click-metronome redirects: the Timing Trainer in Offbeats.
  await page.goto(
    "/practice/metronome-with-silent-bars?settings=eyJkcmlsbCI6Im9mZmJlYXRzIn0",
  );
  const settings = toolFrame(page).getByRole("group", {
    name: "Metronome settings",
  });
  await expect(settings).toBeEnabled();
  // Online: the live sandbox.
  expect(await iframeSrc(page)).not.toContain(OFFLINE);
  await expect(page.getByTestId("offline-note")).toHaveCount(0);

  await leaveToLibrary(page);
  await context.setOffline(true);
  await expect(page.getByTestId("offline-note")).toHaveText(
    "Offline. Templates and your saved tools still work.",
  );
  await page.goBack();

  await expect(settings).toBeEnabled();
  expect(await iframeSrc(page)).toBe(`${OFFLINE}/run.html`);
  // Samples come from the app's copy too.
  const frame = (await (await page
    .getByTestId("tool-iframe")
    .elementHandle())!.contentFrame())!;
  await frame.evaluate(() =>
    (
      window as unknown as {
        lab: { sound: { load(...names: string[]): Promise<unknown> } };
      }
    ).lab.sound.load("piano"),
  );
  expect(served).toContain("/sounds/ms-basic/manifest.json");
  expect(
    served.some((path) => /^\/sounds\/ms-basic\/piano\/.+\.mp3$/.test(path)),
  ).toBe(true);
  await toolFrame(page).getByRole("button", { name: "Play" }).press("Enter");
  await toolFrame(page).getByRole("button", { name: "Stop" }).press("Enter");

  // Back online, the note goes away by itself.
  await context.setOffline(false);
  await expect(page.getByTestId("offline-note")).toHaveCount(0);
});

test("a saved tool runs and saves its progress offline", async ({
  page,
  context,
}) => {
  await serveAppCopy(context);
  await runTool(
    page,
    toolFile(
      "offline-counter",
      `<button id="add">Add</button><p id="count">…</p>
<script>
  let n = 0;
  lab.load().then((saved) => {
    n = saved?.n ?? 0;
    document.querySelector("#count").textContent = String(n);
  });
  document.querySelector("#add").onclick = async () => {
    n += 1;
    await lab.save({ n });
    document.querySelector("#count").textContent = "saved " + n;
  };
</script>`,
    ),
  );
  // Open it as a saved tool, from Your tools.
  await page.goto("/tools");
  await page
    .getByRole("link", { name: /offline-counter/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/t\//);
  await expect(toolFrame(page).locator("#count")).toHaveText("0");

  // Saved tools are on Your tools, not on the home page.
  await leaveToLibrary(page, "Your tools");
  await context.setOffline(true);
  await page
    .getByRole("link", { name: /offline-counter/ })
    .first()
    .click();
  await expect(toolFrame(page).locator("#count")).toHaveText("0");
  expect(await iframeSrc(page)).toBe(`${OFFLINE}/run.html`);
  await toolFrame(page).getByRole("button", { name: "Add" }).click();
  await expect(toolFrame(page).locator("#count")).toHaveText("saved 1");
});

test("Community says it needs a connection instead of failing", async ({
  page,
  context,
}) => {
  await serveAppCopy(context);
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Community" }).first(),
  ).toBeVisible();
  // The home page's last part, which loads after the rest is drawn.
  await expect(page.getByTestId("home-popular")).toBeAttached();
  await context.setOffline(true);
  await page.getByRole("link", { name: "Community" }).first().click();
  await expect(page.getByTestId("needs-connection")).toHaveText(
    "Community needs a connection. Templates and your saved tools still work offline.",
  );
  await context.setOffline(false);
  await expect(page.getByTestId("needs-connection")).toHaveCount(0);
});

test("on the website, Templates and Home open offline after landing on a practice page", async ({
  page,
  context,
}) => {
  let fetched = false;
  page.on("requestfinished", (request) => {
    if (/\/TemplatesPage\.tsx/.test(request.url())) fetched = true;
  });
  await page.goto("/practice/online-metronome");
  await expect(
    toolFrame(page).getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  // Fetched once the tool has started and the browser is idle (main.tsx).
  await expect.poll(() => fetched, { timeout: 15_000 }).toBe(true);
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("link", { name: "Templates" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Templates", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Library" }).first().click();
  await expect(page).toHaveURL(/\/$/);
  // Its last part, a file of its own: a missing one reloads the page, and offline that is the browser's error page.
  await expect(page.getByTestId("home-popular")).toBeAttached();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("online but unable to reach the live sandbox, a tool moves to the app's copy", async ({
  page,
  context,
}) => {
  test.setTimeout(45_000);
  await serveAppCopy(context);
  // Wi-Fi with no internet: the browser still says online, but the live sandbox never answers.
  await context.route(`${SANDBOX_ORIGIN}/**`, (route) => route.abort());
  // Where /practice/offbeat-click-metronome redirects: the Timing Trainer in Offbeats.
  await page.goto(
    "/practice/metronome-with-silent-bars?settings=eyJkcmlsbCI6Im9mZmJlYXRzIn0",
  );
  await expect(
    toolFrame(page).getByRole("group", { name: "Metronome settings" }),
  ).toBeEnabled({ timeout: 20_000 });
  expect(await iframeSrc(page)).toBe(`${OFFLINE}/run.html`);
  // No failure was shown on the way.
  await expect(page.getByText("This tool couldn't start")).toHaveCount(0);

  // M-7: the next tool goes straight to the copy, without asking the live sandbox or waiting again.
  await leaveToLibrary(page);
  const askedLive: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(SANDBOX_ORIGIN)) askedLive.push(request.url());
  });
  await page.goBack();
  const started = Date.now();
  await expect(
    toolFrame(page).getByRole("group", { name: "Metronome settings" }),
  ).toBeEnabled();
  expect(Date.now() - started).toBeLessThan(6_000);
  expect(await iframeSrc(page)).toBe(`${OFFLINE}/run.html`);
  expect(askedLive).toEqual([]);
});
