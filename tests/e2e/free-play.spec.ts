import { expect, test, type Page } from "@playwright/test";
import { openFromSidebar, practiceOverASecond, toolFrame } from "./helpers";

/**
 * Practice time for any tool (professional tool plan, task 0.7): time a tool sounds outside a routine is
 * kept as a session record on the device (a guest; signed in it goes to the account by the same store).
 * Time is moved forward with a clock offset, so thirty minutes take a moment, and nothing is heard.
 */

declare global {
  interface Window {
    __skewMs: number;
  }
}

test.beforeEach(async ({ page }) => {
  // Date.now() runs ahead by window.__skewMs: the tracker reads the real clock, the tool's audio clock is untouched.
  await page.addInitScript(() => {
    window.__skewMs = 0;
    const real = Date.now.bind(Date);
    Date.now = () => real() + window.__skewMs;
  });
});

interface StoredSession {
  id: string;
  routineId: string;
  routineTitle: string;
  startedAt: number;
  endedAt: number;
  drills: unknown[];
  freePlay?: { tool: string; title: string; seconds: number };
}

/** What the guest's session store holds (it is only read if the app has opened it already). */
async function storedSessions(page: Page): Promise<StoredSession[]> {
  return page.evaluate(async () => {
    const known = await indexedDB.databases();
    if (!known.some((db) => db.name === "practice-lab-sessions")) return [];
    return new Promise<StoredSession[]>((resolve, reject) => {
      const open = indexedDB.open("practice-lab-sessions");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains("sessions")) {
          db.close();
          resolve([]);
          return;
        }
        const all = db.transaction("sessions").objectStore("sessions").getAll();
        all.onerror = () => reject(all.error);
        all.onsuccess = () => {
          db.close();
          resolve(all.result as StoredSession[]);
        };
      };
    });
  });
}

/** Play the Standard Metronome's page, let `minutes` of practice pass, and stop. */
async function playMetronome(page: Page, minutes: number) {
  await page.goto("/practice/online-metronome");
  const view = toolFrame(page);
  await view.getByRole("button", { name: "Play" }).press("Enter");
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.evaluate((ms) => {
    window.__skewMs += ms;
  }, minutes * 60_000);
  await view.getByRole("button", { name: "Stop" }).press("Enter");
  await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
}

test("thirty minutes in the metronome are a stored session", async ({
  page,
}) => {
  await playMetronome(page, 30);
  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
  const [session] = await storedSessions(page);
  expect(session).toMatchObject({
    routineId: "",
    drills: [],
    freePlay: { tool: "template:standard-metronome" },
  });
  expect(session!.freePlay!.title).toBe("Standard Metronome");
  // Thirty minutes, give or take the seconds the real clock ran while the page was loading.
  expect(session!.freePlay!.seconds).toBeGreaterThanOrEqual(1800);
  expect(session!.freePlay!.seconds).toBeLessThan(1830);
  expect(session!.endedAt - session!.startedAt).toBeGreaterThanOrEqual(
    1_800_000,
  );
});

test("a few seconds of trying a tool is not practice", async ({ page }) => {
  await playMetronome(page, 0.3);
  // Give a save every chance to happen, then check nothing did.
  await page.waitForTimeout(1500);
  expect(await storedSessions(page)).toEqual([]);
});

test("a routine's drill is counted once, in the routine's own session", async ({
  page,
}) => {
  await page.goto("/");
  await openFromSidebar(page, "Calendar");
  await page.getByTestId("starter-routine").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Ear Trainer");
  const frame = toolFrame(page);
  await expect(frame.locator("#direction")).toHaveValue("up", {
    timeout: 15_000,
  });
  await frame.getByRole("button", { name: "Start" }).press("Enter");
  await practiceOverASecond(page);
  // A long time passes while the drill is open and its tool has played.
  await page.evaluate(() => {
    window.__skewMs += 30 * 60_000;
  });
  for (let drills = 0; drills < 3; drills += 1)
    await page.getByTestId("next-drill").click();
  await page.getByTestId("save-session").click();
  await expect(page).toHaveURL(/\/calendar$/);

  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
  await page.waitForTimeout(1000);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]!.freePlay).toBeUndefined();
  expect(sessions[0]!.routineId).not.toBe("");
});

test("free play does not show up as a routine on the calendar", async ({
  page,
}) => {
  await playMetronome(page, 10);
  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
  await openFromSidebar(page, "Calendar");
  // Still the first visit: no "Practiced N of the last 7 days" line, which counts routines only (the log is task 3.3).
  await expect(page.getByTestId("today-start")).toBeVisible();
  await expect(page.getByTestId("streak")).toHaveCount(0);
  await expect(page.getByTestId("slot")).toHaveCount(0);
});
