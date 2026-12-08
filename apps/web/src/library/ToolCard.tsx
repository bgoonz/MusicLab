import { useEffect, useState, type HTMLAttributes } from "react";
import { IS_NATIVE } from "../platform";
import { useAiOff } from "../app/settings";
import { Link, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { Menu, MenuItem } from "../calendar/Menu";
import { RatingBadge } from "../community/RatingBadge";
import {
  communityKey,
  publishVersion,
  publishedId,
  type RatingSummary,
} from "../services/community";
import { showableImage, type ToolRecord } from "../services/tools";
import { downloadTool, timeAgo } from "./files";
import { classes } from "../app/classes";
import { Badge } from "../ui";
import styles from "./ToolCard.module.css";
import { useConfirm } from "../app/ConfirmDialog";
import { useDeleteTool } from "../tool/useDeleteTool";

const c = classes(styles);

/** Where a tool came from, for its card. */
export type ToolSource = "yours" | "template" | "community";

const SOURCE_LABELS: Record<ToolSource, string | null> = {
  yours: null,
  template: "Template copy",
  community: "From Community",
};

/** A short label for the tool's square badge, from its category. */
const TAGS: Record<string, string> = {
  metronome: "TIME",
  "play-along": "PLAY",
  rhythm: "RHY",
  "ear training": "EAR",
  technique: "TECH",
  "sight-reading": "READ",
  theory: "THRY",
};
export const tagFor = (category: string | undefined) =>
  TAGS[(category ?? "").toLowerCase()] ??
  ((category ?? "TOOL").split(/[\s-]/)[0] ?? "TOOL").slice(0, 4).toUpperCase();

/** "Dec 2" this year, "Dec 2, 2025" before it. */
const day = (timestamp: number) => {
  const date = new Date(timestamp);
  const year =
    date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year,
  });
};

/**
 * One of your tools in the library, as a row: opens the tool, says where it came from and when you last
 * practiced it, and keeps the rarer actions (publish, change, export) in a ⋯ menu.
 */
export function ToolCard({
  tool,
  source = "yours",
  lastPracticed,
  onDeleted,
}: {
  tool: ToolRecord;
  source?: ToolSource;
  lastPracticed?: number;
  onDeleted?: () => void;
}) {
  const { confirm, dialog } = useConfirm();
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  const aiOff = useAiOff();
  const { community, user, auth, tools } = useServices();
  const navigate = useNavigate();
  const id = publishedId(user.id, tool.id);
  const [published, setPublished] = useState<boolean | null>(null);
  const [rating, setRating] = useState<RatingSummary | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  useEffect(() => {
    let live = true;
    community
      .get(id)
      .then((entry) => {
        if (!live) return;
        setPublished(Boolean(entry));
        if (entry)
          void community
            .summary(communityKey(id))
            .then((s) => live && setRating(s))
            .catch(() => {});
      })
      .catch(() => live && setPublished(false));
    return () => {
      live = false;
    };
  }, [community, id]);

  async function publish() {
    if (!community.canWrite(user)) {
      await auth.signIn().catch(() => {});
      return;
    }
    if (
      !(await confirm({
        title: `Publish "${tool.title}" to the community?`,
        body: (
          <p>
            Anyone will be able to use and copy its current version. Your saved
            progress stays private.
          </p>
        ),
        action: "Publish",
        tone: "primary",
      }))
    )
      return;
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
  // When it was made and when it last changed (a tool keeps one version; the count only grows).
  const meta = [
    `Made ${day(tool.createdAt)}`,
    tool.versionCount > 1 ? `changed ${timeAgo(tool.updatedAt)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const practiced = lastPracticed
    ? `Practiced ${timeAgo(lastPracticed)}`
    : "Not practiced on this device yet";

  const image = tool.thumbnail?.image;
  const picture = showableImage(image) ? image : null;

  return (
    <div
      className={c("tool-card", picture && "with-picture")}
      data-testid="tool-card"
    >
      {dialog}
      {deleteDialog}
      <Link
        to={`/t/${tool.id}`}
        className={c("card-link")}
        title={`${tool.title}\n${practiced} · ${meta}`}
      >
        {picture ? (
          <img
            className={c("tool-picture")}
            src={picture}
            alt=""
            width={84}
            height={44}
            decoding="async"
            data-testid="card-picture"
          />
        ) : (
          <span className={c("tool-tag")} aria-hidden="true">
            {tagFor(tool.category)}
          </span>
        )}
        <span className={c("tool-text")}>
          <strong>{tool.title}</strong>
          <span className={c("tool-line")}>
            <span className={c("clip")}>{tool.category}</span>
            {label && (
              <Badge className={c("source-label")} data-testid="card-source">
                {label}
              </Badge>
            )}
          </span>
          {/* When it was practiced matters most, so it comes first and the history is what gets cut short. */}
          <span className={c("tool-line")}>
            <span className={c("clip")}>
              <span data-testid="card-practiced">{practiced}</span> · {meta}
            </span>
          </span>
        </span>
      </Link>
      {/* Under the text rather than beside it, so a narrow list keeps its room for the title. */}
      {published === true || state !== "idle" ? (
        <div className={c("card-status")}>
          {published === true ? (
            <Link
              to={`/community/${id}`}
              className={c("published-badge")}
              title="Open it in the community"
            >
              Published · <RatingBadge summary={rating} />
            </Link>
          ) : state === "busy" ? (
            <span className={c("published-badge")} role="status">
              Publishing…
            </span>
          ) : state === "error" ? (
            <span className={c("published-badge error")} role="alert">
              Couldn't publish. Try again from ⋯
            </span>
          ) : null}
        </div>
      ) : null}
      <div className={c("card-actions")}>
        <Menu
          label="⋯"
          ariaLabel={`More actions for ${tool.title}`}
          testId="card-menu"
        >
          {/* The app runs tools but doesn't edit or publish them (docs/plans/capacitor-app.md). */}
          {!IS_NATIVE && (
            <MenuItem onSelect={() => navigate(`/t/${tool.id}/edit`)}>
              {aiOff
                ? "Edit or see versions"
                : "Change with AI or see versions"}
            </MenuItem>
          )}
          {!IS_NATIVE && published === false && (
            <MenuItem
              testId="card-publish"
              disabled={state === "busy"}
              onSelect={() => void publish()}
            >
              Publish to the community…
            </MenuItem>
          )}
          {published === true && (
            <MenuItem onSelect={() => navigate(`/community/${id}`)}>
              Open in the community
            </MenuItem>
          )}
          <MenuItem onSelect={() => void exportFile()}>
            Export tool file
          </MenuItem>
          <MenuItem
            danger
            testId="card-delete"
            onSelect={() =>
              void deleteTool(tool).then((ok) => ok && onDeleted?.())
            }
          >
            Delete…
          </MenuItem>
        </Menu>
      </div>
    </div>
  );
}

/** The list of ToolCard rows (the Library's preview and Your tools), edge to edge with the page's text. */
export function ToolList({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={c("tool-list", className)} {...rest} />;
}
