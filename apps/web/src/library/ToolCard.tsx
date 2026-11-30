import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { RatingBadge } from "../community/Ratings";
import { communityKey, publishVersion, publishedId, type RatingSummary } from "../services/community";
import type { ToolRecord } from "../services/tools";
import { timeAgo } from "./files";
import { classes } from "../app/classes";
import styles from "./ToolCard.module.css";

const c = classes(styles);

/**
 * One of your tools in the library: opens the tool, and publishes it to the community in one step
 * (or shows it's published, with its rating).
 */
export function ToolCard({ tool }: { tool: ToolRecord }) {
  const { community, user, auth, tools } = useServices();
  const id = publishedId(user.id, tool.id);
  const [published, setPublished] = useState<boolean | null>(null);
  const [rating, setRating] = useState<RatingSummary | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  useEffect(() => {
    let live = true;
    community.get(id).then((entry) => {
      if (!live) return;
      setPublished(Boolean(entry));
      if (entry) void community.summary(communityKey(id)).then((s) => live && setRating(s)).catch(() => {});
    }).catch(() => live && setPublished(false));
    return () => { live = false; };
  }, [community, id]);

  async function publish() {
    if (!community.canWrite(user)) {
      await auth.signIn().catch(() => {});
      return;
    }
    if (!window.confirm(`Publish "${tool.title}" to the community? Anyone will be able to use and copy its current version. Your saved progress stays private.`)) return;
    setState("busy");
    try {
      const version = await tools.current(tool.id);
      if (!version) throw new Error("This tool has no saved version.");
      await publishVersion(community, user, tool, version);
      setPublished(true);
      setRating({ average: null, count: 0 });
      setState("idle");
    } catch {
      setState("error");
    }
  }

  return (
    <div className={c("card tool-card")} data-testid="tool-card">
      <Link to={`/t/${tool.id}`} className={c("card-link")}>
        <span className={c("card-category")}>{tool.category}</span>
        <strong>{tool.title}</strong>
        <span className={c("card-description")}>{tool.description}</span>
        <span className={c("card-meta")}>v{tool.versionCount} · {timeAgo(tool.updatedAt)}</span>
      </Link>
      <div className={c("card-actions")}>
        {published === true ? (
          <Link to={`/community/${id}`} className={c("published-badge")} title="Open it in the community">
            Published · <RatingBadge summary={rating} />
          </Link>
        ) : published === false ? (
          <button type="button" className={c("small-button")} data-testid="card-publish" disabled={state === "busy"} onClick={() => void publish()}>
            {state === "busy" ? "Publishing…" : state === "error" ? "Couldn't publish, try again" : "Publish"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
