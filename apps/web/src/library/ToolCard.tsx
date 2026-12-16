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
import { forgetPublishedIds, publishedIds } from "./published-ids";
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
 * One of your tools: opens the tool, says where it came from and when you last practiced it, and keeps
 * the rarer actions (publish, change, export, delete) in a ⋯ menu. A compact row in the Library's
 * preview; a card with its picture on Your tools (`variant="card"`, in a `ToolGrid`).
 */
export function ToolCard({
  tool,
  source = "yours",
  lastPracticed,
  onDeleted,
  variant = "row",
}: {
  tool: ToolRecord;
  source?: ToolSource;
  lastPracticed?: number;
  onDeleted?: () => void;
  variant?: "row" | "card";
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
    // Someone who can't publish has nothing in the Community: no reads.
    if (!community.canWrite(user)) {
      setPublished(false);
      return;
    }
    // One read of what this person published serves every card on the page; if it fails, this
    // card reads its own entry, as before.
    publishedIds(community, user.id)
      .then((ids) => ids.has(id))
      .catch(() => community.get(id).then(Boolean))
      .then((found) => {
        if (!live) return;
        setPublished(found);
        if (found)
          void community
            .summary(communityKey(id))
            .then((s) => live && setRating(s))
            .catch(() => {});
      })
      .catch(() => live && setPublished(false));
    return () => {
      live = false;
    };
  }, [community, id, user]);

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
      forgetPublishedIds(community, user.id);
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

  const menu = (
    <Menu
      label="⋯"
      ariaLabel={`More actions for ${tool.title}`}
      testId="card-menu"
      className={c("tool-menu")}
    >
      {/* The app runs tools but doesn't edit or publish them (docs/plans/capacitor-app.md). */}
      {!IS_NATIVE && (
        <MenuItem onSelect={() => navigate(`/t/${tool.id}/edit`)}>
          {aiOff ? "Edit" : "Change with AI"}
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
      <MenuItem onSelect={() => void exportFile()}>Export tool file</MenuItem>
      <MenuItem
        danger
        testId="card-delete"
        onSelect={() => void deleteTool(tool).then((ok) => ok && onDeleted?.())}
      >
        Delete…
      </MenuItem>
    </Menu>
  );

  if (variant === "card") {
    const made = `Made ${day(tool.createdAt)}${tool.versionCount > 1 ? ` · changed ${timeAgo(tool.updatedAt)}` : ""}`;
    return (
      <article
        className={c("tile", picture && "with-picture")}
        data-testid="tool-card"
      >
        {dialog}
        {deleteDialog}
        {/* The link covers the card (::after); the badges' link and the menu sit above it. */}
        <Link
          to={`/t/${tool.id}`}
          className={c("tile-link")}
          title={tool.title}
        >
          {picture ? (
            <img
              className={c("tile-art")}
              src={picture}
              alt=""
              width={800}
              height={420}
              decoding="async"
              loading="lazy"
              data-testid="card-picture"
            />
          ) : (
            <span
              className={c("tile-art", "tile-placeholder")}
              aria-hidden="true"
            >
              <span className={c("tile-tag")}>{tagFor(tool.category)}</span>
            </span>
          )}
          <strong className={c("tile-title")}>{tool.title}</strong>
        </Link>
        <div className={c("tile-tags")}>
          {tool.category && (
            <span className={c("tile-category")}>{tool.category}</span>
          )}
          {label && (
            <Badge
              tone="accent"
              className={c("tile-badge")}
              data-testid="card-source"
            >
              {label}
            </Badge>
          )}
          {published === true ? (
            <Link
              to={`/community/${id}`}
              className={c("tile-badge", "published")}
              title="Open it in the community"
            >
              <span className={c("dot")} aria-hidden="true" />
              Published
              {rating?.count ? (
                <span className={c("tile-rating")}>
                  <RatingBadge summary={rating} />
                </span>
              ) : null}
            </Link>
          ) : state === "busy" ? (
            <Badge className={c("tile-badge")} role="status">
              Publishing…
            </Badge>
          ) : state === "error" ? (
            <Badge tone="bad" className={c("tile-badge")} role="alert">
              Couldn't publish. Try again from ⋯
            </Badge>
          ) : null}
        </div>
        <div className={c("tile-foot")}>
          <span className={c("tile-meta")}>
            <span data-testid="card-practiced">{practiced}</span>
            <span>{made}</span>
          </span>
          {menu}
        </div>
      </article>
    );
  }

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
              Published
              {rating?.count ? (
                <>
                  {" · "}
                  <RatingBadge summary={rating} />
                </>
              ) : null}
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
      <div className={c("card-actions")}>{menu}</div>
    </div>
  );
}

/** The list of ToolCard rows (the Library's preview), edge to edge with the page's text. */
export function ToolList({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={c("tool-list", className)} {...rest} />;
}

/** The grid of ToolCard cards (Your tools), like the Templates and Community grids. */
export function ToolGrid({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={c("tool-grid", className)} {...rest} />;
}
