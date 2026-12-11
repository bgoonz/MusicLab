import { useCallback, useEffect, useRef } from "react";
import { useServices } from "../app/services";
import {
  FREE_PLAY_SAVE_EVERY_MS,
  createFreePlayTracker,
  freePlayRecord,
  type FreePlayTracker,
} from "../services/free-play";

/**
 * Practice time for a tool played outside a routine: give the returned function to the tool's
 * `ToolFrame` as `onActivity` and the time it sounds or listens is kept as a session record, for a
 * guest on this device and for a signed-in account in the cloud, the same store a routine's sessions
 * go to. Rules and limits: services/free-play.ts. Use it on a tool's own page only; a routine drill
 * has its own session, so the routine player never calls this.
 *
 * `tool.key` names the tool (`template:<file>`, `tool:<id>` or `community:<id>`). Saving never gets
 * in the musician's way: a failure is dropped, and the next save of the same sitting tries again.
 */
export function useFreePlay(tool: { key: string; title: string } | null) {
  const { sessions, user } = useServices();
  const latest = useRef({ sessions, user, tool });
  latest.current = { sessions, user, tool };
  const tracker = useRef<FreePlayTracker | null>(null);
  const key = tool?.key ?? null;

  useEffect(() => {
    // The tool as it is when the sitting begins: a save after the page has moved on to another
    // tool (the cleanup below) still belongs to this one.
    const named = latest.current.tool;
    if (key === null || !named) return;
    const made = createFreePlayTracker({
      visible: document.visibilityState !== "hidden",
      save(sitting) {
        const { sessions: store, user: who } = latest.current;
        void store.save(freePlayRecord(who.id, sitting, named)).catch(() => {});
      },
    });
    tracker.current = made;
    const onVisibility = () => {
      made.visibility(document.visibilityState !== "hidden");
      if (document.visibilityState === "hidden") made.flush();
    };
    const onHide = () => made.flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onHide);
    const timer = window.setInterval(
      () => made.flush(),
      FREE_PLAY_SAVE_EVERY_MS,
    );
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onHide);
      window.clearInterval(timer);
      made.flush();
      if (tracker.current === made) tracker.current = null;
    };
  }, [key]);

  return useCallback((change: "start" | "stop", source?: "sound") => {
    tracker.current?.activity(
      change,
      source === "sound" ? "sound" : "sustained",
    );
  }, []);
}
