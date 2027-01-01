import { useEffect, useRef } from "react";
import { useAi } from "../app/ai/ai";
import { useServices } from "../app/services";
import { linkPlanItem } from "../services/lessons/lesson-link";
import { collectWaitingBuilds } from "../workshop/build/collect-builds";
import { watchForBuilds } from "../workshop/build/watch-builds";

/** Looks for builds that ended with their page closed, and saves them (workshop/build/collect-builds.ts). */
export function ClosedPageBuildsCollector({ waiting }: { waiting: number }) {
  const { tools, lessons, user } = useServices();
  const { runLookup } = useAi();
  const latest = useRef(runLookup);
  latest.current = runLookup;
  useEffect(
    () =>
      watchForBuilds(waiting > 0, (stopped) => {
        const lookup = latest.current("free");
        return lookup?.waitingBuilds
          ? collectWaitingBuilds({
              owner: user.id,
              tools,
              lookup,
              stopped,
              link: (link, toolId) => linkPlanItem(lessons, link, toolId),
            })
          : Promise.resolve({ running: false });
      }),
    [waiting, tools, lessons, user.id],
  );
  return null;
}
