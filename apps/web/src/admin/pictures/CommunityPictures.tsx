import { useEffect, useRef, useState } from "react";
import type { Firestore } from "firebase/firestore";
import { useServices } from "../../app/services";
import type { PublishedTool } from "../../services/community/community";
import { requestDrawing } from "../../services/tools/drawings";
import { FREE_API } from "../../services/ai/builds/generation";
import { showableDrawing } from "../../services/tools/tools";
import { Button } from "../../ui";
import { logAdminAction } from "../audit-log";

/** What one drawing costs, about (docs/spend.md). */
const EACH_USD = 0.06;

const WHY = {
  off: "Pictures are off: set PICTURES_MONTHLY_USD in apps/worker/wrangler.toml and deploy the Worker.",
  limit: "Stopped: the month's picture budget or today's limit is used up.",
  blocked: "",
  failed: "",
};

/**
 * Draws the Community tools that have no drawing yet (they were published before there were any), one after
 * another, from its title and description (services/tools/drawings.ts). One its owner took off stays off. It spends the owners' money, so
 * the button says how many and about how much.
 */
export function CommunityPictures({
  db,
  published,
  onDone,
}: {
  db: Firestore;
  published: readonly PublishedTool[];
  onDone: () => void;
}) {
  const { auth, community, user } = useServices();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);
  // Leaving the page is a Stop too: the button is gone, and each picture costs money.
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );
  const missing = published.filter(
    (entry) => entry.drawing !== "" && !showableDrawing(entry.drawing),
  );
  if (!missing.length && !note) return null;

  async function drawAll() {
    stop.current = false;
    setBusy(true);
    let drawn = 0;
    let failed = 0;
    let why = "";
    for (const [i, entry] of missing.entries()) {
      if (stop.current) break;
      setNote(`Drawing ${i + 1} of ${missing.length}: ${entry.title}`);
      const answer = await requestDrawing(
        FREE_API,
        await auth.idToken().catch(() => null),
        {
          title: entry.title,
          category: entry.category,
          description: entry.description,
        },
      );
      if ("none" in answer) {
        failed++;
        if (answer.none === "failed" || answer.none === "blocked") continue;
        why = WHY[answer.none];
        break;
      }
      try {
        await community.setDrawing(entry.id, answer.image);
        drawn++;
      } catch (error) {
        why = `Couldn't save it: ${(error as Error).message}`;
        break;
      }
    }
    setNote(
      [`${drawn} drawn.`, failed && !why && `${failed} failed.`, why]
        .filter(Boolean)
        .join(" "),
    );
    setBusy(false);
    if (drawn) {
      void logAdminAction(db, user.email, {
        action: "Drew Community pictures",
        target: `${drawn} tools`,
      });
      onDone();
    }
  }

  return (
    <p className="row wrap" data-testid="community-pictures">
      {busy ? (
        <Button onClick={() => (stop.current = true)}>Stop</Button>
      ) : (
        missing.length > 0 && (
          <Button onClick={() => void drawAll()}>
            Draw {missing.length} missing{" "}
            {missing.length === 1 ? "picture" : "pictures"} (about $
            {(missing.length * EACH_USD).toFixed(2)})
          </Button>
        )
      )}
      <span role="status">{note}</span>
    </p>
  );
}
