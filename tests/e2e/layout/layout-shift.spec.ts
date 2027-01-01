import { expect, test, type Page } from "@playwright/test";

/**
 * Pages must not jump while they load (professionalization pass 3, package E1): Chromium's cumulative
 * layout shift (CLS) stays under 0.1 on each of the 22 pages the live-site sweep measured, on a desktop
 * window. Numbers and causes: docs/plans/layout-shift-e1.md.
 *
 * Chromium only. WebKit has no `layout-shift` entries (the sweep's WebKit "0" meant "not measured").
 * Shifts inside the tool frame are the frame's own and don't count here; the frame changing size does.
 *
 * The community is kept on this device (as in community.spec.ts) with a handful of seeded tools, and
 * the slow parts of the live site are imitated: the Worker's price offer answers after 600 ms.
 *
 * LAYOUT_SHIFT_REPORT=1 prints every page's number and the elements that moved, for measuring.
 */

const LIMIT = 0.1;
const REPORT = Boolean(process.env.LAYOUT_SHIFT_REPORT);

const COMMUNITY_ID = "layout-shift-ear-trainer";

const PAGES = [
  "/",
  "/templates",
  "/community",
  `/community/${COMMUNITY_ID}`,
  "/tools",
  "/new?code",
  "/settings",
  "/settings#billing",
  "/pricing",
  "/about",
  "/guides",
  "/guides/build-a-tool",
  // A tool's guide: the text waits under a tool whose height it can't know.
  "/guides/online-metronome-guide",
  "/guides/chord-progression-play-along-guide",
  "/feedback",
  "/privacy",
  "/this-page-does-not-exist",
  "/practice/online-metronome",
  "/practice/chromatic-tuner",
  // The sweep's tuning-drone page became a mode of the tuner in template reduction round 3.
  "/practice/metronome-with-silent-bars",
  "/practice/chord-progression-play-along",
  "/practice/online-looper-pedal",
  // The passage picker above the tool comes in a file of its own (excerpts/passage-slot.tsx).
  "/practice/guitar-tab-riff-trainer",
  "/practice/rhythm-reading-practice",
  "/practice/sight-reading-practice",
  "/practice/loop-tiktok-instagram-video",
];

/** Records layout shifts from the first paint, with what moved. */
const OBSERVE = `(() => {
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__shifts.push({
        value: e.value,
        time: Math.round(e.startTime),
        sources: (e.sources || []).map((s) => {
          const n = s.node;
          const name = !n ? "?" : n.nodeType !== 1 ? "#text in " + (n.parentElement ? n.parentElement.tagName.toLowerCase() + "." + (n.parentElement.className || "") : "?") :
            n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (n.getAttribute("data-testid") ? "[" + n.getAttribute("data-testid") + "]" : "") + (typeof n.className === "string" && n.className ? "." + n.className.split(" ").slice(0, 2).join(".") : "");
          return name + " " + Math.round(s.previousRect.y) + "->" + Math.round(s.currentRect.y) + " h" + Math.round(s.previousRect.height) + "->" + Math.round(s.currentRect.height);
        }),
      });
    }
  }).observe({ type: "layout-shift", buffered: true });
})();`;

/**
 * The live community list comes from Firestore about a second after the app starts; the device catalog
 * the tests use answers at once. Hold its reads (the "community" store's get and getAll) back by 800 ms.
 */
const SLOW_COMMUNITY = `(() => {
  const store = IDBObjectStore.prototype;
  for (const name of ["get", "getAll"]) {
    const original = store[name];
    store[name] = function (...args) {
      const request = original.apply(this, args);
      if (this.name !== "community") return request;
      request.addEventListener("success", (event) => {
        if (event.__late) return;
        event.stopImmediatePropagation();
        setTimeout(() => {
          const late = new Event("success");
          late.__late = true;
          request.dispatchEvent(late);
        }, 800);
      }, { capture: true, once: true });
      return request;
    };
  }
})();`;

/** CLS as Chromium reports it: the largest session window (gaps under 1 s, at most 5 s long). */
function cls(shifts: { value: number; time: number }[]) {
  let best = 0;
  let current = 0;
  let start = -Infinity;
  let last = -Infinity;
  for (const { value, time } of shifts) {
    if (time - last > 1000 || time - start > 5000) {
      current = 0;
      start = time;
    }
    current += value;
    last = time;
    best = Math.max(best, current);
  }
  return best;
}

/** Published tools for the community list and the community tool page, kept in this browser. */
async function seedCommunity(page: Page) {
  await page.goto("/privacy");
  await page.evaluate(async (firstId) => {
    const open = indexedDB.open("practice-lab-community", 1);
    open.onupgradeneeded = () => {
      const db = open.result;
      db.createObjectStore("community", { keyPath: "id" });
      db.createObjectStore("reviews", { keyPath: "id" }).createIndex(
        "byTool",
        "toolKey",
      );
      db.createObjectStore("reports", { autoIncrement: true });
    };
    const db: IDBDatabase = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const now = Date.now();
    const titles = [
      "Keyboard Ear Trainer",
      "Swing Eighths Drill",
      "Bass Clef Flash",
      "Odd Meter Counter",
      "Interval Singer",
      "Chord Tone Finder",
    ];
    const store = db
      .transaction("community", "readwrite")
      .objectStore("community");
    titles.forEach((title, i) => {
      const id = i === 0 ? firstId : `layout-shift-tool-${i}`;
      const html = `<main style="padding:16px"><h2>${title}</h2><p>${"A practice tool. ".repeat(20)}</p><button>Start</button></main>`;
      store.put({
        id,
        ownerId: "guest-layout-shift",
        ownerName: "Sam",
        toolId: id,
        version: 1,
        title,
        description: `${title}: a short description long enough to wrap onto a second line of the card.`,
        category: "Ear training",
        tool: {
          manifest: {
            id,
            version: 1,
            sdkVersion: "0",
            title,
            description: "",
            category: "Ear training",
            permissions: [],
          },
          html,
        },
        publishedAt: now - i * 60_000,
        updatedAt: now - i * 60_000,
      });
    });
    await new Promise((resolve) => {
      store.transaction.oncomplete = resolve;
    });
    db.close();
  }, COMMUNITY_ID);
}

async function measure(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("load");
  // Long enough for late content (lists, the price offer, the tool frame's first size) to land.
  await page.waitForTimeout(3000);
  return page.evaluate(
    () =>
      (
        window as unknown as {
          __shifts: { value: number; time: number; sources: string[] }[];
        }
      ).__shifts,
  );
}

test.describe("layout shift", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "Only Chromium reports layout shifts",
  );

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:community", "device"),
    );
    await page.addInitScript(OBSERVE);
    await page.route(/\/free\/offer$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.fulfill({
        json: {
          limit: 2,
          tiers: [
            { model: "anthropic/claude-opus-5.5", effort: "high", builds: 2 },
          ],
          assists: {
            model: "deepseek/deepseek-v4.1-flash",
            effort: "medium",
            builds: 10,
          },
          packs: [
            { id: "small", priceCents: 500, creditMicro: 3_571_429 },
            { id: "medium", priceCents: 1000, creditMicro: 7_142_857 },
          ],
        },
      });
    });
  });

  for (const path of PAGES) {
    test(`${path} stays under ${LIMIT}`, async ({ page }) => {
      if (path.startsWith("/community")) {
        await seedCommunity(page);
        await page.addInitScript(SLOW_COMMUNITY);
      }
      const shifts = await measure(page, path);
      const score = cls(shifts);
      if (REPORT) {
        console.log(`CLS ${score.toFixed(4)} ${path}`);
        for (const s of shifts)
          console.log(
            `   ${s.value.toFixed(4)} @${s.time}ms ${s.sources.join(" | ")}`,
          );
      }
      const moved = shifts
        .filter((s) => s.value >= 0.01)
        .map(
          (s) =>
            `${s.value.toFixed(3)} at ${s.time} ms: ${s.sources.join(", ")}`,
        )
        .join("; ");
      expect(score, `layout shift on ${path} (${moved})`).toBeLessThan(LIMIT);
    });
  }

  // A returning visitor's Your tools has Continue at the top, which the pre-rendered page lacks; it must not
  // push the page down as it arrives.
  for (const view of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "phone", width: 390, height: 844 },
  ])
    test(`/tools on a return visit (${view.name}) stays under ${LIMIT}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.goto("/privacy");
      await page.evaluate(() => {
        localStorage.setItem("practice-lab:guest-id", "guest-layout-shift");
        const now = Date.now();
        localStorage.setItem(
          "practice-lab:recent:guest-layout-shift",
          JSON.stringify([
            {
              path: "/practice/online-metronome",
              title: "Standard Metronome",
              at: now - 86_400_000,
            },
            {
              path: "/practice/chromatic-tuner",
              title: "Tuner and Drone",
              at: now - 2 * 86_400_000,
            },
          ]),
        );
      });
      const shifts = await measure(page, "/tools");
      const score = cls(shifts);
      if (REPORT) {
        console.log(`CLS ${score.toFixed(4)} /tools return ${view.name}`);
        for (const s of shifts)
          console.log(
            `   ${s.value.toFixed(4)} @${s.time}ms ${s.sources.join(" | ")}`,
          );
      }
      await expect(page.getByTestId("continue-card")).toHaveCount(2);
      expect(
        score,
        `layout shift on /tools (return, ${view.name})`,
      ).toBeLessThan(LIMIT);
    });

  // U6: the model picker and the closed "Your own AI key" section, opened. The model list arrives
  // from the network after the picker opens; nothing may jump when it does.
  for (const open of [
    {
      path: "/settings#ai",
      steps: async (page: Page) => {
        await page.getByTestId("pref-model-choose").click();
        await page
          .getByTestId("pref-own-key")
          .locator("summary")
          .first()
          .click();
        await page.getByTestId("pref-planner-model-choose").click();
      },
    },
    {
      path: "/new?code",
      steps: async (page: Page) => {
        await page.getByTestId("ai-options").click();
      },
    },
  ])
    test(`${open.path} with the model picker open stays under ${LIMIT}`, async ({
      page,
    }) => {
      await page.goto(open.path);
      await page.waitForLoadState("load");
      await page.waitForTimeout(1500);
      await open.steps(page);
      await page.waitForTimeout(3000);
      const shifts = await page.evaluate(
        () =>
          (
            window as unknown as {
              __shifts: { value: number; time: number; sources: string[] }[];
            }
          ).__shifts,
      );
      const score = cls(shifts);
      if (REPORT)
        console.log(`CLS ${score.toFixed(4)} ${open.path} picker open`);
      expect(
        score,
        `layout shift on ${open.path} with the picker open`,
      ).toBeLessThan(LIMIT);
    });
});
