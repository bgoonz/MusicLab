import { expect, test, type Page, type Route } from "@playwright/test";
import { MUTE_SCRIPT } from "../mute";
import { FAKE_CAPACITOR_SCRIPT, type NativeCall } from "./fake-capacitor";

/**
 * The iPhone app's own build (playwright.app.config.ts): the layout only the app has, the parts it leaves
 * out, and the native features that are web code (the version check, the version line). Fails when the
 * tab bar is removed, when a page slides under it, or when a way into the AI builder appears.
 *
 * TODO (when the keep-awake branch, claude/phone-m2-keep-awake, is merged): check that a tool starting to
 * sound calls KeepAwake.set({ on: true }) and Stop calls it with false. The fake already answers
 * KeepAwake.set and records every call in window.__nativeCalls.
 */
const VERSIONS_URL = "https://practicelabmusic.com/app-versions.json";
const STORE = "https://apps.apple.com/app/practice-lab-music/id123456789";

type Versions = { status: number; body: string } | "fail";

/**
 * Answers the version file as `versions` says, and keeps every other site off the network. The sign-in
 * choice that opens by itself at the first launch is skipped unless `firstLaunch`.
 */
async function open(
  page: Page,
  path: string,
  versions: Versions = "fail",
  { firstLaunch = false } = {},
) {
  await page.addInitScript(MUTE_SCRIPT);
  await page.addInitScript(FAKE_CAPACITOR_SCRIPT);
  if (!firstLaunch)
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:sign-in-offered", "e2e"),
    );
  let asked = 0;
  await page.context().route(
    (url) => url.hostname !== "localhost" && url.hostname !== "127.0.0.1",
    async (route: Route) => {
      if (route.request().url() === VERSIONS_URL) {
        asked += 1;
        if (versions === "fail") return route.abort("internetdisconnected");
        return route.fulfill({
          status: versions.status,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: versions.body,
        });
      }
      return route.abort("blockedbyclient");
    },
  );
  await page.goto(path);
  await expect(
    page
      .getByTestId("tab-bar")
      .or(page.getByTestId("app-update-required"))
      .first(),
  ).toBeVisible();
  return { asked: () => asked };
}

const file = (ios: object) => ({
  status: 200,
  body: JSON.stringify({ ios, android: { minimum: "1.0", latest: "1.0" } }),
});

const nativeCalls = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __nativeCalls: NativeCall[] }).__nativeCalls,
  );

test.describe("the app's own build", () => {
  test("the tab bar is the navigation and lights the right tab", async ({
    page,
  }) => {
    await open(page, "/");
    await expect(page.locator("html")).toHaveClass(/native-app/);
    await expect(page.locator("html")).toHaveClass(/native-ios/);
    // No menu button on a phone: the tabs are the whole navigation.
    await expect(
      page.locator("[aria-controls='main-menu']").filter({ visible: true }),
    ).toHaveCount(0);
    await expect(page.getByTestId("tab-library")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.getByTestId("tab-templates").tap();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.getByTestId("tab-templates")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByTestId("tab-library")).not.toHaveAttribute(
      "aria-current",
      /.+/,
    );
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByTestId("tab-settings")).toHaveAttribute(
      "aria-current",
      "page",
    );
    // A page under a tab keeps that tab lit.
    await page.getByRole("link", { name: "Privacy policy" }).tap();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByTestId("tab-settings")).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("the lit tab goes back to its first page, then to the top", async ({
    page,
  }) => {
    await open(page, "/settings");
    await page.getByRole("link", { name: "Privacy policy" }).tap();
    await expect(page).toHaveURL(/\/privacy$/);
    // Another tab opens at its first page, and so does this one on the way back: one history, no per-tab pages.
    await page.getByTestId("tab-library").tap();
    await expect(page).toHaveURL(/\/$/);
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole("link", { name: "Privacy policy" }).tap();
    await expect(page).toHaveURL(/\/privacy$/);
    // On a page under it, the lit tab goes to the tab's first page, as an ordinary step the back swipe undoes.
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByTestId("tab-settings")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.goBack();
    await expect(page).toHaveURL(/\/privacy$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/settings$/);

    // On its first page, the lit tab scrolls to the top, smoothly, and goes nowhere.
    const scrollDown = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        return { y: window.scrollY, entries: history.length };
      });
    const before = await scrollDown();
    expect(before.y, "Settings is long enough to scroll").toBeGreaterThan(100);
    await page.getByTestId("tab-settings").tap();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page).toHaveURL(/\/settings$/);
    expect(await page.evaluate(() => history.length)).toBe(before.entries);

    // With reduced motion it jumps there at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect((await scrollDown()).y).toBeGreaterThan(100);
    await page.getByTestId("tab-settings").tap();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("page content ends above the tab bar", async ({ page }) => {
    for (const path of ["/settings", "/templates", "/"]) {
      await open(page, path);
      await page.waitForLoadState("networkidle");
      const gap = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const bar = document
          .querySelector("[data-testid='tab-bar']")!
          .getBoundingClientRect();
        // The last thing on the page with a size: the bottom of what someone can read or tap.
        const main = document.querySelector("main")!;
        const items = [...main.querySelectorAll("*")].filter((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0;
        });
        const bottom = Math.max(
          ...items.map((element) => element.getBoundingClientRect().bottom),
        );
        return { bottom, barTop: bar.top, barBottom: bar.bottom };
      });
      expect(gap.barBottom, path).toBeGreaterThan(gap.barTop);
      expect(
        gap.bottom,
        `${path}: content under the tab bar`,
      ).toBeLessThanOrEqual(gap.barTop + 0.5);
    }
  });

  test("no way into the AI builder", async ({ page }) => {
    for (const path of [
      "/",
      "/templates",
      "/settings",
      "/practice/online-metronome",
    ]) {
      await open(page, path);
      await page.waitForLoadState("networkidle");
      await expect(
        page.locator("a[href='/new'], a[href$='/edit'], a[href^='/workshop']"),
        path,
      ).toHaveCount(0);
      await expect(
        page.getByText(/build with ai|build a tool|ask the ai|edit with ai/i),
        path,
      ).toHaveCount(0);
    }
    // Typed in by hand (an old link): the app says it's on the website.
    await open(page, "/new");
    await expect(
      page.getByRole("heading", { name: "On the website" }),
    ).toBeVisible();
    await expect(page.locator("textarea")).toHaveCount(0);
  });

  test("Settings shows the installed version and build", async ({ page }) => {
    await open(page, "/settings");
    await expect(page.getByTestId("app-version")).toHaveText(
      "Practice Lab Music 1.0 (57)",
    );
    const calls = await nativeCalls(page);
    expect(
      calls.some((call) => call.plugin === "App" && call.method === "getInfo"),
    ).toBe(true);
  });
});

test.describe("the version check", () => {
  test("shows nothing when the file says this version is current", async ({
    page,
  }) => {
    const versions = await open(
      page,
      "/",
      file({ minimum: "1.0", latest: "1.0" }),
    );
    await expect.poll(versions.asked).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(page.getByTestId("app-update-note")).toHaveCount(0);
    await expect(page.getByTestId("app-update-required")).toHaveCount(0);
  });

  test("shows a note below latest that stays dismissed for that version", async ({
    page,
  }) => {
    await open(
      page,
      "/",
      file({ minimum: "1.0", latest: "1.0.1", url: STORE }),
    );
    const note = page.getByTestId("app-update-note");
    await expect(note).toBeVisible();
    await expect(note).toContainText("1.0.1");
    await expect(page.getByTestId("tab-bar")).toBeVisible();
    await page.getByTestId("app-update-note-open").tap();
    await expect
      .poll(async () =>
        (await nativeCalls(page)).some(
          (call) =>
            call.plugin === "OpenLink" &&
            (call.options as { url?: string } | null)?.url === STORE,
        ),
      )
      .toBe(true);
    await page.getByTestId("app-update-note-dismiss").tap();
    await expect(note).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("tab-bar")).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(note).toHaveCount(0);
  });

  test("covers the app below minimum, the first-launch sign-in choice too", async ({
    page,
  }) => {
    await open(
      page,
      "/",
      file({ minimum: "1.0.1", latest: "1.0.1", url: STORE }),
      { firstLaunch: true },
    );
    const screen = page.getByRole("dialog", { name: "Update Practice Lab" });
    await expect(screen).toBeVisible();
    await expect(page.getByTestId("app-update-required")).toBeVisible();
    // The app behind it is gone, tab bar included, and the heading has the focus.
    await expect(page.getByTestId("tab-bar")).toHaveCount(0);
    await expect(page.getByTestId("sign-in-chooser")).toHaveCount(0);
    await expect(page.locator("#app-update-title")).toBeFocused();
    await expect(page.getByTestId("app-update-open-store")).toHaveText(
      "Open the App Store",
    );
  });

  test("below minimum with no store link, says where to update", async ({
    page,
  }) => {
    await open(
      page,
      "/",
      file({ minimum: "2.0", latest: "2.0", url: "https://evil.example/" }),
    );
    await expect(page.getByTestId("app-update-required")).toContainText(
      "Open the App Store on this phone",
    );
    await expect(page.getByTestId("app-update-open-store")).toHaveCount(0);
  });

  test("shows nothing when the check fails", async ({ page }) => {
    for (const versions of [
      "fail" as const,
      { status: 404, body: "<!doctype html><title>Not found</title>" },
      { status: 200, body: "<!doctype html><p>not json" },
      {
        status: 200,
        body: JSON.stringify({ ios: { minimum: "3.0", latest: "2.0" } }),
      },
    ]) {
      const check = await open(page, "/", versions);
      await expect.poll(check.asked).toBeGreaterThan(0);
      await page.waitForTimeout(500);
      await expect(page.getByTestId("app-update-required")).toHaveCount(0);
      await expect(page.getByTestId("app-update-note")).toHaveCount(0);
      await expect(page.getByTestId("tab-bar")).toBeVisible();
      await page.context().unrouteAll({ behavior: "ignoreErrors" });
    }
  });
});
