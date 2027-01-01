import { useEffect, useMemo, useState } from "react";
import { useServices } from "../../app/services";
import { recentTools } from "../../services/tools/recent";
import type { SessionRecord } from "../../services/practice/routines/routines";
import type { ToolRecord } from "../../services/tools/tools";
import { continueList } from "./continue-list";

/**
 * Continue's cards: tools opened on this device and the practice record, minus your tools that are gone
 * (`mine`, once it has loaded). Another `version` reads the record again.
 */
export function useContinueItems(
  mine: readonly ToolRecord[] | null,
  version = 0,
) {
  const { user, sessions } = useServices();
  const [list, setList] = useState<SessionRecord[]>([]);
  useEffect(() => {
    let live = true;
    sessions.list().then(
      (found) => live && setList(found),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [sessions, version]);
  return useMemo(
    () =>
      continueList(recentTools(user.id), list, (key) =>
        key.startsWith("tool:") && mine !== null
          ? mine.some((tool) => `tool:${tool.id}` === key)
          : true,
      ),
    [user.id, list, mine],
  );
}
