import { lastUse } from "../services/practice/practiced";
import { intlLocale, msg, t } from "../i18n";
import { useEffect, useState, type HTMLAttributes } from "react";
import { IS_NATIVE } from "../platform";
import { Link, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings/settings";
import { Menu, MenuItem } from "../calendar/Menu";
import { RatingBadge } from "../community/RatingBadge";
import {
  communityKey,
  publishedId,
  type RatingSummary,
} from "../services/community/community";
import { redrawTool, replaceDrawing } from "../services/tools/drawings";
import { FREE_API } from "../services/ai/builds/generation";
import { showableDrawing, type ToolRecord } from "../services/tools/tools";
import { useNoDrawings } from "../art/Art";
import { ToolPicture } from "../art/ToolPicture";
import { categoryArt } from "../art/categories";
import { TEMPLATE_ART } from "../art/templates";
import { forgetPublishedIds, publishedIds } from "./published-ids";
import { downloadTool, timeAgo } from "./export/files";
import { classes } from "../app/interaction/classes";
import { useSignIn } from "../app/interaction/action";
import { Badge } from "../ui";
import styles from "./ToolCard.module.css";
import { explainActionError } from "../app/load-state";
import { showNotice, showUndo } from "../app/interaction/undo-and-retry/undo";
import { useDeleteTool } from "../tool/useDeleteTool";

const c = classes(styles);

/** Where a tool came from, for its card. */
export type ToolSource = "yours" | "template" | "community";

const SOURCE_LABELS: Record<ToolSource, string | null> = {
  yours: null,
  template: msg("Template copy"),
  community: msg("From Community"),
};

/** A short label for the tool's square badge, from its category: a capitalized abbreviation in each language. */
const TAGS: Record<string, string> = {
  metronome: msg("TIME"),
  "play-along": msg("PLAY"),
  rhythm: msg("RHY"),
  "ear training": msg("EAR"),
  technique: msg("TECH"),
  "sight-reading": msg("READ"),
  theory: msg("THRY"),
};
export const tagFor = (category: string | undefined) => {
  const tag = TAGS[(category ?? "").toLowerCase()];
  if (tag) return t(tag);
  return ((category ?? "TOOL").split(/[\s-]/)[0] ?? "TOOL")
    .slice(0, 4)
    .toUpperCase();
};

/** Why a new picture didn't come. The card keeps what it had. */
const NO_PICTURE = {
  off: msg("Pictures aren't available right now."),
  limit: msg("No more pictures for now. Try again later."),
  blocked: msg("Can't draw a picture for this tool."),
  failed: msg("Couldn't draw a picture. Try again."),
};

/** "Dec 2" this year, "Dec 2, 2025" before it. */
const day = (timestamp: number) => {
  const date = new Date(timestamp);
  const year =
    date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return date.toLocaleDateString(intlLocale(), {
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
  lastOpened,
  onDeleted,
  variant = "row",
}: {
  tool: ToolRecord;
  source?: ToolSource;
  /** From the practice record (a sitting of a minute or more). */
  lastPracticed?: number;
  /** When the tool was last opened on this device; shown as "Opened" only when nothing was practiced. */
  lastOpened?: number;
  onDeleted?: () => void;
  variant?: "row" | "card";
}) {
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  const { community, user, tools, auth } = useServices();
  const navigate = useNavigate();
  const id = publishedId(user.id, tool.id);
  const [published, setPublished] = useState<boolean | null>(null);
  const [rating, setRating] = useState<RatingSummary | null>(null);
  const { signIn, error: signInError } = useSignIn();

  const aiOff = useAiOff();
  const noPictures = useNoDrawings();
  /** Its picture since this card was drawn, once it was changed here. */
  const [changed, setChanged] = useState<string | undefined>(undefined);
  /** The picture on its Community card: a published tool shows that one here too. */
  const [entryDrawing, setEntryDrawing] = useState<string | undefined>();
  const drawing = changed ?? entryDrawing ?? tool.drawing;
  const hasPicture = showableDrawing(drawing);
  const [drawingNow, setDrawingNow] = useState(false);
  const [pictureNote, setPictureNote] = useState("");
  const pictureDeps = {
    api: FREE_API,
    idToken: () => auth.idToken(),
    tools,
    community,
    user,
  };

  /** The picture is wrong, or missing: one press draws another. The old one stays until it arrives. */
  async function redraw() {
    setDrawingNow(true);
    setPictureNote(t("Drawing a picture…"));
    try {
      const answer = await redrawTool(pictureDeps, { ...tool, drawing });
      if ("image" in answer) {
        setChanged(answer.image);
        forgetPublishedIds(community, user.id);
      }
      setPictureNote("image" in answer ? "" : t(NO_PICTURE[answer.none]));
    } catch {
      setPictureNote(t(NO_PICTURE.failed));
    } finally {
      setDrawingNow(false);
    }
  }

  async function removePicture() {
    const before = drawing;
    try {
      await replaceDrawing(pictureDeps, tool.id, "");
      setChanged("");
      forgetPublishedIds(community, user.id);
      setPictureNote("");
      if (before)
        showUndo({
          message: t("The picture was removed."),
          onUndo: async () => {
            await replaceDrawing(pictureDeps, tool.id, before);
            setChanged(before);
            forgetPublishedIds(community, user.id);
          },
        });
    } catch {
      setPictureNote(t("Couldn't remove the picture. Try again."));
    }
  }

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
      .then((ids) => ({ found: ids.has(id), picture: ids.get(id) }))
      .catch(() =>
        community
          .get(id)
          .then((entry) => ({ found: !!entry, picture: entry?.drawing })),
      )
      .then(({ found, picture }) => {
        if (!live) return;
        setPublished(found);
        setEntryDrawing(picture);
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

  /** One Publish form everywhere (U2): the tool page's, opened at #publish. */
  async function publish() {
    if (!community.canWrite(user)) {
      // A failed sign-in is said on the card, never swallowed (pass 3, E-6).
      await signIn();
      return;
    }
    navigate(`/t/${tool.id}#publish`);
  }

  async function exportFile() {
    try {
      const version = await tools.current(tool.id);
      if (version) await downloadTool(version.tool);
      else
        showNotice(t("“{title}” couldn't be exported.", { title: tool.title }));
    } catch (error) {
      showNotice(explainActionError(t("The export didn't finish."), error));
    }
  }

  const source_ = SOURCE_LABELS[source];
  const label = source_ ? t(source_) : null;
  // When it was made and when it last changed (a tool keeps one version; the count only grows).
  const meta =
    tool.versionCount > 1
      ? t("Made {date} · changed {when}", {
          date: day(tool.createdAt),
          when: timeAgo(tool.updatedAt),
        })
      : t("Made {date}", { date: day(tool.createdAt) });

  // "Practiced" means practice was recorded; opening a tool is only "Opened" (interaction standard, rule 4).
  const use = lastUse(lastPracticed, lastOpened);
  const practiced = !use
    ? t("Not practiced on this device yet")
    : use.kind === "practiced"
      ? t("Practiced {when}", { when: timeAgo(use.at) })
      : t("Opened {when}", { when: timeAgo(use.at) });

  const menu = (
    <Menu
      label="⋯"
      ariaLabel={t("More actions for {title}", { title: tool.title })}
      testId="card-menu"
      className={c("tool-menu")}
    >
      {/* The app runs tools but doesn't edit or publish them (docs/plans/phone-apps/capacitor-app.md). */}
      {!IS_NATIVE && (
        <MenuItem onSelect={() => navigate(`/t/${tool.id}/edit`)}>
          {t("Customize")}
        </MenuItem>
      )}
      {!IS_NATIVE && published === false && (
        <MenuItem testId="card-publish" onSelect={() => void publish()}>
          {t("Publish to the community…")}
        </MenuItem>
      )}
      {published === true && (
        <MenuItem onSelect={() => navigate(`/community/${id}`)}>
          {t("Open in the community")}
        </MenuItem>
      )}
      {/* Only where the card shows its picture, on a tool you made: a template's copy has the template's. */}
      {variant === "card" &&
        source === "yours" &&
        !IS_NATIVE &&
        !noPictures &&
        !user.isGuest &&
        !aiOff &&
        !drawingNow && (
          <MenuItem testId="card-redraw" onSelect={() => void redraw()}>
            {hasPicture ? t("Draw a different picture") : t("Draw a picture")}
          </MenuItem>
        )}
      {variant === "card" &&
        !IS_NATIVE &&
        !noPictures &&
        hasPicture &&
        !drawingNow && (
          <MenuItem
            testId="card-remove-picture"
            onSelect={() => void removePicture()}
          >
            {t("Remove the picture")}
          </MenuItem>
        )}
      <MenuItem testId="card-export" onSelect={() => void exportFile()}>
        {t("Export tool file")}
      </MenuItem>
      <MenuItem
        danger
        testId="card-delete"
        onSelect={() => void deleteTool(tool).then((ok) => ok && onDeleted?.())}
      >
        {t("Delete…")}
      </MenuItem>
    </Menu>
  );

  if (variant === "card") {
    const made = meta;
    return (
      <article className={c("tile")} data-testid="tool-card">
        {deleteDialog}
        {/* The link covers the card (::after); the badges' link and the menu sit above it. */}
        <Link
          to={`/t/${tool.id}`}
          className={c("tile-link")}
          title={tool.title}
        >
          <span className={c("tile-art", "art-box")} aria-hidden="true">
            <ToolPicture
              drawing={drawing}
              fallback={
                TEMPLATE_ART[tool.basedOn ?? ""] ?? categoryArt(tool.category)
              }
              testId="card-picture"
            />
          </span>
          <strong className={c("tile-title")}>{tool.title}</strong>
        </Link>
        <div className={c("tile-tags")}>
          {tool.category && (
            <span className={c("tile-category")}>{t(tool.category)}</span>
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
              title={t("Open it in the community")}
            >
              <span className={c("dot")} aria-hidden="true" />
              {t("Published")}
              {rating?.count ? (
                <span className={c("tile-rating")}>
                  <RatingBadge summary={rating} />
                </span>
              ) : null}
            </Link>
          ) : signInError ? (
            <Badge tone="bad" className={c("tile-badge")} role="alert">
              {signInError}
            </Badge>
          ) : null}
        </div>
        {pictureNote && (
          <p className={c("tile-note")} role="status">
            {pictureNote}
          </p>
        )}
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
    <div className={c("tool-card")} data-testid="tool-card">
      {deleteDialog}
      <Link
        to={`/t/${tool.id}`}
        className={c("card-link")}
        title={`${tool.title}\n${practiced} · ${meta}`}
      >
        <span className={c("tool-tag")} aria-hidden="true">
          {tagFor(tool.category)}
        </span>
        <span className={c("tool-text")}>
          <strong>{tool.title}</strong>
          <span className={c("tool-line")}>
            <span className={c("clip")}>{t(tool.category)}</span>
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
      {published === true || signInError ? (
        <div className={c("card-status")}>
          {published === true ? (
            <Link
              to={`/community/${id}`}
              className={c("published-badge")}
              title={t("Open it in the community")}
            >
              {t("Published")}
              {rating?.count ? (
                <>
                  {" · "}
                  <RatingBadge summary={rating} />
                </>
              ) : null}
            </Link>
          ) : signInError ? (
            <span className={c("published-badge error")} role="alert">
              {signInError}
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
