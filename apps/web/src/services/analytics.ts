import type { Firestore } from "firebase/firestore";
import { afterStartup } from "./after-startup";
import { practiceDay } from "./practice-days";

/**
 * Privacy-friendly product analytics: a handful of counters per day (analytics/{YYYY-MM-DD}),
 * added up in the browser and written in one batch. No ids, no addresses, no text: only how many
 * visits came from search or social, which kind of page people landed on, and how many opened a
 * tool, started and finished practice, came back to practice, saw something fail, and built tools (with
 * total time and cost). Only the live website counts; local development, tests and the phone app don't.
 * The privacy policy's "Usage counts" bullet (legal/messages.ts) says what these are.
 */

/** Every counter, with the most one browser may add in one write (checked by firestore.rules too). */
export const COUNTERS = {
  visits: 1,
  visits_search: 1,
  visits_social: 1,
  visits_direct: 1,
  visits_other: 1,
  land_home: 1,
  land_practice: 1,
  land_community: 1,
  land_other: 1,
  tool_opened: 50,
  routine_started: 20,
  session_completed: 20,
  gen_started: 20,
  gen_completed: 20,
  gen_failed: 20,
  // Saved and running with no errors, or stopped before that (workshop/delivery.ts).
  gen_delivered: 20,
  gen_delivery_failed: 20,
  gen_ms: 3_600_000,
  gen_cost_micro_usd: 20_000_000,
  lesson_cleaned: 20,
  // A browser's first real practice, and its first practice day on days 2–7 and 8–28 after it
  // (practice-days.ts). At most once each per browser.
  practice_first: 1,
  practice_return_d2_7: 1,
  practice_return_w2_4: 1,
  // Failures (failures.ts).
  tool_error: 20,
  sound_not_started: 20,
  mic_failed: 20,
  // Refused by the musician or the phone: their choice, not a failure, but worth knowing.
  mic_denied: 20,
} as const;
export type Counter = keyof typeof COUNTERS;

const SEARCH =
  /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|brave|startpage)\./;
const SOCIAL =
  /(^|\.)(facebook|fb|instagram|twitter|x|t|reddit|youtube|linkedin|tiktok|pinterest|threads|bsky|mastodon|discord)\.(com|co|net|app|social|gg)$/;

/** Where a visit came from, from document.referrer; null for links inside the site. */
export function referrerKind(
  referrer: string,
  ownHost: string,
): "search" | "social" | "direct" | "other" | null {
  if (!referrer) return "direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "other";
  }
  if (host === ownHost) return null;
  if (SEARCH.test(host)) return "search";
  if (SOCIAL.test(host)) return "social";
  return "other";
}

/** What kind of page a visit landed on. */
export function landingKind(
  path: string,
): "home" | "practice" | "community" | "other" {
  if (path === "/" || path === "") return "home";
  if (path.startsWith("/practice/")) return "practice";
  if (path.startsWith("/community")) return "community";
  return "other";
}

export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);

export interface Analytics {
  count(counter: Counter, by?: number): void;
  /** Count the visit that loaded this page (once per tab). */
  visit(): void;
  /** A real practice just happened: count it if it is this browser's first, or a first return. */
  practiced(): void;
}

export class FirestoreAnalytics implements Analytics {
  #pending = new Map<Counter, number>();
  #timer: number | null = null;

  constructor(private readonly loadDb: () => Promise<Firestore>) {
    // Write what's waiting when the tab is hidden or closed, and otherwise every minute.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") void this.flush();
    });
    window.addEventListener("pagehide", () => void this.flush());
  }

  count(counter: Counter, by = 1) {
    const value = Math.max(0, Math.round(by));
    if (!value) return;
    this.#pending.set(
      counter,
      Math.min(COUNTERS[counter], (this.#pending.get(counter) ?? 0) + value),
    );
    this.#timer ??= window.setTimeout(() => void this.flush(), 60_000);
  }

  visit() {
    if (sessionStorage.getItem("practice-lab:visit-counted")) return;
    sessionStorage.setItem("practice-lab:visit-counted", "1");
    const from = referrerKind(document.referrer, location.hostname);
    if (from === null) return;
    this.count("visits");
    this.count(`visits_${from}`);
    this.count(`land_${landingKind(location.pathname)}`);
    // Counted now, from the address and referrer the visit landed with; written once the page is on
    // screen. A visit that ends sooner is still written when the tab is hidden or closed.
    afterStartup(() => void this.flush());
  }

  practiced() {
    try {
      const counter = practiceDay();
      if (!counter) return;
      this.count(counter);
      // At most three times in a browser's life, and often as the tab closes: written at once.
      void this.flush();
    } catch {
      // Counting never gets in the way of practice.
    }
  }

  async flush() {
    if (this.#timer) window.clearTimeout(this.#timer);
    this.#timer = null;
    if (!this.#pending.size) return;
    try {
      const [db, { doc, increment, setDoc }] = await Promise.all([
        this.loadDb(),
        import("firebase/firestore"),
      ]);
      if (!this.#pending.size) return;
      const changes = Object.fromEntries(
        [...this.#pending].map(([counter, value]) => [
          counter,
          increment(value),
        ]),
      );
      this.#pending.clear();
      await setDoc(doc(db, "analytics", dayKey()), changes, { merge: true });
    } catch {
      // Analytics is best effort, including when the database module can't be loaded.
    }
  }
}

/** Local development, tests and installs without Firebase: count nothing. */
export class NoAnalytics implements Analytics {
  count() {}
  visit() {}
  practiced() {}
}
