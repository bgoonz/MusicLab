import { useEffect, useState } from "react";
import { useServices } from "../../app/services";
import { lastPracticedByTool } from "../../services/practice/practiced";

/**
 * When each tool was last practiced (see services/practice/practiced.ts), read from this device's or account's
 * session records. Empty until the read answers; a failed read stays empty, so a card falls back to
 * "Opened" rather than saying something it can't back up. Another `version` reads them again.
 */
export function useLastPracticed(version = 0): Map<string, number> {
  const { sessions } = useServices();
  const [practiced, setPracticed] = useState<Map<string, number>>(
    () => new Map(),
  );
  useEffect(() => {
    let live = true;
    sessions.list().then(
      (list) => live && setPracticed(lastPracticedByTool(list)),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [sessions, version]);
  return practiced;
}
