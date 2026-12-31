import { practiceRoute } from "../../library/practice-pages/practice-routes";

const { slug } = practiceRoute("gap-click-ramp");
const path = `/practice/${slug}`;
const storageKey = "practice-lab:gap-click-measurement";

type PracticeEvent = "practice_start" | "practice_activated";

/** Count the landing-page funnel once per tab, including reloads, without storing an identifier. */
export function createGapClickMeasurement(
  landingPath: string,
  getStorage: () => Pick<Storage, "getItem" | "setItem">,
  send: (
    event: PracticeEvent,
    params: { exercise_slug: string; page_location: string },
  ) => void,
) {
  let stage = 0;
  return (completed: 0 | 1) => {
    if (landingPath.replace(/\/$/, "") !== path) return;
    let storage: ReturnType<typeof getStorage> | undefined;
    try {
      storage = getStorage();
      const saved = storage.getItem(storageKey);
      if (saved === "1" || saved === "2")
        stage = Math.max(stage, Number(saved));
    } catch {
      // In restricted browsers, keep deduplication in memory.
    }
    const next = completed + 1;
    if (next <= stage) return;
    const params = {
      exercise_slug: slug,
      page_location: `https://practicelabmusic.com${path}`,
    };
    if (stage === 0) send("practice_start", params);
    if (completed) send("practice_activated", params);
    stage = next;
    try {
      storage?.setItem(storageKey, String(stage));
    } catch {
      /* best effort */
    }
  };
}
