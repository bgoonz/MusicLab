import { useEffect, useState } from "react";
import { useAiOff } from "../app/settings";
import { Link, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { Menu, MenuItem } from "../calendar/Menu";
import { RatingBadge } from "../community/Ratings";
import { communityKey, publishVersion, publishedId, type RatingSummary } from "../services/community";
import type { ToolRecord } from "../services/tools";
import { downloadTool, timeAgo } from "./files";
import { classes } from "../app/classes";
import styles from "./ToolCard.module.css";

const c = classes(styles);

/** Where a tool came from, for its card. */
export type ToolSource = "yours" | "template" | "community";

const SOURCE_LABELS: Record<ToolSource, string | null> = { yours: null, template: "Template copy", community: "From Community" };

const day = (timestamp: number) => new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/**
 * One of your tools in the library: opens the tool, says where it came from and when you last
 * practiced it, and keeps the rarer actions (publish, change, export) in a ⋯ menu.
 * `sameTitle` is true when another of your tools has this title, so the card shows what differs.
 */
export function ToolCard({ tool, source = "yours", lastPracticed, sameTitle = false }: { tool: ToolRecord; source?: ToolSource; lastPracticed?: number; sameTitle?: boolean }) {
  const aiOff = useAiOff();
  const { community, user, auth, tools } = useServices();
  const navigate = useNavigate();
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

  async function exportFile() {
    const version = await tools.current(tool.id);
    if (version) downloadTool(version.tool);
  }

  const label = SOURCE_LABELS[source];
  const meta = [
    `v${tool.versionCount}`,
    sameTitle ? `made ${day(tool.createdAt)}` : null,
    `updated ${timeAgo(tool.updatedAt)}`,
  ].filter(Boolean).join(" · ");

  return (
    <div className={c("card tool-card")} data-testid="tool-card">
      <Link to={`/t/${tool.id}`} className={c("card-link")}>
        <span className={c("card-category")}>
          {tool.category}
          {label && <span className={c("source-label")} data-testid="card-source">{label}</span>}
        </span>
        <strong>{tool.title}</strong>
        <span className={c("card-description")}>{tool.description}</span>
        <span className={c("card-meta")}>{meta}</span>
        <span className={c("card-meta")} data-testid="card-practiced">{lastPracticed ? `Practiced ${timeAgo(lastPracticed)}` : "Not practiced on this device yet"}</span>
      </Link>
      <div className={c("card-actions")}>
        {published === true ? (
          <Link to={`/community/${id}`} className={c("published-badge")} title="Open it in the community">
            Published · <RatingBadge summary={rating} />
          </Link>
        ) : state === "busy" ? (
          <span className={c("published-badge")} role="status">Publishing…</span>
        ) : state === "error" ? (
          <span className={c("published-badge error")} role="alert">Couldn't publish. Try again from ⋯</span>
        ) : <span />}
        <Menu label="⋯" ariaLabel={`More actions for ${tool.title}`} testId="card-menu">
          <MenuItem onSelect={() => navigate(`/t/${tool.id}/edit`)}>{aiOff ? "Edit or see versions" : "Change with AI or see versions"}</MenuItem>
          {published === false && <MenuItem testId="card-publish" disabled={state === "busy"} onSelect={() => void publish()}>Publish to the community…</MenuItem>}
          {published === true && <MenuItem onSelect={() => navigate(`/community/${id}`)}>Open in the community</MenuItem>}
          <MenuItem onSelect={() => void exportFile()}>Export tool file</MenuItem>
        </Menu>
      </div>
    </div>
  );
}
