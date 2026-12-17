import { LoadingStatus } from "../ui/LoadingStatus";
import { Suspense, useEffect, useState } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import { IS_NATIVE } from "../platform";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { usePageMeta } from "../app/page-meta";
import { ToolFrame, ToolFrameWaiting } from "../sandbox/ToolFrame";
import type { Excerpt } from "@practice-lab/protocol";
import { usePassageSlot } from "../excerpts/passage-slot";
import { useKeepScore } from "../tool/KeepScore";
import { useFreePlay } from "../tool/use-free-play";
import { useSettingsLink } from "../tool/SettingsLink";
import {
  communityImageUrl,
  communityKey,
  addedFromCommunityLabel,
  isFormerMember,
  searchIndexable,
  unpublishIfGone,
  type PublishedTool,
  type RatingSummary,
} from "../services/community";
import { asNewTool, showableImage } from "../services/tools";
import { ToolIntro } from "../tool/ToolIntro";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/useCountOpened";
import { Ratings } from "./Ratings";
import { ReportForm } from "./ReportForm";
import { canBlock, useBlockPerson, useBlocking } from "./blocking";
import { SignInButton } from "../app/SignInButton";
import type { ToolRecord } from "../services/tools";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import { Badge, Button, ButtonLink, Card, Notice, PageHeader } from "../ui";
import { useDeleteTool } from "../tool/useDeleteTool";
import { useConfirm } from "../app/ConfirmDialog";
import { NotFoundPage, explainError, pageRead } from "../app/load";
import { explainActionError } from "../app/load-state";
import { ActionError, useAction } from "../app/action";
import { t } from "../i18n";
import styles from "./CommunityToolPage.module.css";

const c = classes(styles);

const RelatedPractice = lazyChunk(
  () => import("../library/RelatedPractice"),
  (m) => m.RelatedPractice,
);

/** A day as YYYY-MM-DD (UTC), for <time> and the sitemap's lastmod. */
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** How long the page waits for the entry before it offers Retry (pass 3, C5). */
export const LOAD_LIMIT_MS = 10_000;

const COPY_NOTE =
  "A copy is yours to change. The published original stays as its creator made it.";

/** One published tool: practice with it, rate it, add it to your library, or report it. */
export function CommunityToolPage() {
  const { publishedId = "" } = useParams();
  const { community, tools, progress, user, analytics, auth } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<PublishedTool | null | undefined>(
    undefined,
  );
  // Reading the entry: why it failed, whether it is taking too long, and Retry's count.
  const [loadError, setLoadError] = useState<unknown>(null);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("");
  const adding = useAction();
  const [reporting, setReporting] = useState(false);
  const [copied, setCopied] = useState(false);
  // Your own copy of this tool, if you added one before.
  const [copy, setCopy] = useState<ToolRecord | null>(null);
  const [rating, setRating] = useState<RatingSummary | null>(null);
  // A reported tool stays public but out of search until an admin has reviewed it.
  const [reviewing, setReviewing] = useState(false);
  const indexable =
    entry !== null &&
    (entry === undefined || (searchIndexable(entry) && !reviewing));
  // A tool with a picture gives search results and link previews that picture, served by the Worker as a .jpg.
  const image =
    entry && showableImage(entry.image)
      ? communityImageUrl(entry.id)
      : undefined;
  usePageMeta(
    entry
      ? `${entry.title} | Practice Lab community`
      : "Practice Lab community",
    entry?.description ?? "",
    { index: indexable, ...(image ? { image } : {}) },
  );
  useCountOpened(Boolean(entry), analytics);
  // Signed out, a finished score asks to sign in rather than staying on the device without a word.
  const keepScore = useKeepScore(
    publishedId ? `community:${publishedId}` : null,
  );
  // Time the tool sounds is kept as practice (a session record, signed in or not).
  const freePlay = useFreePlay(
    entry ? { key: `community:${entry.id}`, title: entry.title } : null,
  );
  // Tools that take a passage of music (Tab Riff Trainer): Import and Paste tab, as on the template page.
  // Undefined until the picker has read the saved choice.
  const [excerpt, setExcerpt] = useState<Excerpt | null | undefined>(undefined);
  const passage = usePassageSlot(
    entry?.tool.manifest.excerpt ? `community:${entry.id}` : null,
    setExcerpt,
  );
  // "Link with settings", and the settings a link opened this page with.
  const settingsLink = useSettingsLink(entry?.tool.manifest.settings, {
    idPrefix: "community",
    variant: "ghost",
    size: "lg",
    panelClassName: c("link-panel"),
  });

  useEffect(() => {
    let live = true;
    setEntry(undefined);
    setLoadError(null);
    setSlow(false);
    // Never a blank page: after LOAD_LIMIT_MS the sketch offers Retry, and the entry still shows if it comes.
    const limit = window.setTimeout(() => live && setSlow(true), LOAD_LIMIT_MS);
    // Both before the page shows, so the pre-render reads the review state with the entry.
    void pageRead(() =>
      Promise.all([
        community.get(publishedId),
        community.underReview(publishedId).catch(() => false),
      ]),
    )
      .then(([found, review]) => {
        if (live) {
          setReviewing(review);
          setEntry(found);
        }
      })
      // A failed read isn't "not published any more": say so and offer Retry.
      .catch(
        (e: unknown) => live && setLoadError(e ?? new Error("No answer")),
      )
      .finally(() => window.clearTimeout(limit));
    return () => {
      live = false;
      window.clearTimeout(limit);
    };
  }, [community, publishedId, attempt]);

  // Your copy, if you added one: only copies of this tool are read, never the whole library.
  useEffect(() => {
    let live = true;
    void (
      tools.listBasedOn
        ? tools.listBasedOn(publishedId)
        : tools
            .list()
            .then((list) => list.filter((t) => t.basedOn === publishedId))
    )
      .then((copies) => live && setCopy(copies[0] ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [tools, publishedId]);

  // Your own published tool: its original in your library (undefined while looking; null when it's
  // gone, deleted or in Recently deleted). Edit and Open show only once it's found, so they never
  // lead to "Tool not found"; a gone original takes the entry out of the community (unpublishIfGone).
  const [original, setOriginal] = useState<ToolRecord | null | undefined>(
    undefined,
  );
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  const { confirm: confirmUnpublish, dialog: unpublishDialog } = useConfirm();
  // Blocking the publisher hides their tools from you (blocking.tsx); a guest's Report asks them to sign in.
  const { isBlocked, unblock } = useBlocking();
  const { dialog: blockDialog, askToBlock } = useBlockPerson();
  const [guestReport, setGuestReport] = useState(false);
  const ownerToolId = entry && entry.ownerId === user.id ? entry.toolId : null;
  useEffect(() => {
    setOriginal(undefined);
    if (!ownerToolId) return;
    let live = true;
    void tools
      .get(ownerToolId)
      .then((record) => {
        if (!live) return;
        setOriginal(record);
        if (!record) {
          // Checked on the server, this one tool only, before it comes out of the community.
          const mine = {
            id: publishedId,
            ownerId: user.id,
            toolId: ownerToolId,
          };
          void unpublishIfGone(community, user, tools, mine).then(
            (removed) => live && removed && setEntry(null),
            () => {},
          );
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [tools, ownerToolId, community, user, publishedId]);

  /** Take your own entry out of the community by hand (its original is gone but the clean-up held back). */
  /** Your tool stays in your library; only its community entry goes. */
  async function unpublishMine() {
    if (!entry) return;
    if (
      !(await confirmUnpublish({
        title: `Take "${entry.title}" out of the community?`,
        body: (
          <p>
            It stays in your library. Ratings stay attached in case you publish
            it again.
          </p>
        ),
        action: "Unpublish",
      }))
    )
      return;
    try {
      await community.unpublish(entry.id);
      navigate("/community");
    } catch (e) {
      setMessage(explainActionError(t("Couldn't unpublish it."), e));
    }
  }

  async function unpublishGone() {
    if (!entry) return;
    try {
      await community.unpublish(entry.id);
      setEntry(null);
    } catch (e) {
      setMessage(explainActionError(t("Couldn't unpublish it."), e));
    }
  }

  if (entry === undefined)
    return (
      <CommunityToolLoading
        error={loadError}
        slow={slow}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  if (entry === null)
    return (
      <NotFoundPage
        detail={t("This tool isn't published any more.")}
        back={{ to: "/community", label: t("Back to the community") }}
      />
    );

  const mine = entry.ownerId === user.id;
  const ownerLabel =
    entry.ownerName && entry.ownerName !== "(unknown)"
      ? entry.ownerName
      : "this creator";
  if (!mine && isBlocked(entry.ownerId)) {
    return (
      <main className="page narrow" data-testid="community-blocked">
        <PageHeader
          title="You blocked this creator"
          lede={
            <>
              You blocked {ownerLabel}, so their tools, posts and reviews are
              hidden from you.{" "}
              <Link to="/community">Back to the community</Link>.
            </>
          }
        />
        <p>
          <Button data-testid="unblock" onClick={() => unblock(entry.ownerId)}>
            Unblock {ownerLabel}
          </Button>
        </p>
      </main>
    );
  }

  /** Busy while the copy saves; a failure is said under the buttons (pass 3, E-15). */
  async function addToLibrary() {
    if (!entry) return;
    await adding.run(async () => {
      const copy = asNewTool(entry.tool);
      const { record } = await tools.addVersion({
        tool: copy,
        label: addedFromCommunityLabel(entry),
        kind: "copied",
        basedOn: entry.id,
      });
      navigate(`/t/${record.id}`);
    }, t("Couldn't add it to your library."));
  }

  async function report(reason: string) {
    if (!entry) return;
    await community.report({
      publishedId: entry.id,
      reporterId: user.id,
      reason,
    });
    // Email the people who run Practice Lab now, so the report is seen within a day.
    if (!user.isGuest)
      void import("../services/report-alert").then(({ requestReportAlert }) =>
        requestReportAlert(() => auth.idToken(), entry.id, reason),
      );
    setReviewing(true);
    setReporting(false);
    setMessage(
      "Thanks. The report went to the people who run Practice Lab; they'll review the tool.",
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const tags = [entry.instrument, entry.level].filter(Boolean) as string[];

  return (
    <main className="page tool-page">
      {deleteDialog}
      {unpublishDialog}
      {blockDialog}
      <p className={c("crumbs back")}>
        <Link to="/community">
          <Icon name="arrow" size={16} /> Back to the community
        </Link>
      </p>
      {/* The data-* attributes are what the build's pre-render reads for the page's structured data and sitemap date. */}
      <Card
        as="article"
        pad="lg"
        className={c("head")}
        data-testid="community-entry"
        data-indexable={String(indexable)}
        data-under-review={String(reviewing)}
        data-category={entry.category}
        data-instrument={entry.instrument ?? ""}
        data-level={entry.level ?? ""}
        data-version={entry.version}
        data-published={isoDay(entry.publishedAt)}
        data-updated={isoDay(entry.updatedAt)}
        data-rating-average={rating?.average ?? ""}
        data-rating-count={rating?.count ?? ""}
        data-owner={
          entry.ownerName === "(unknown)" || isFormerMember(entry)
            ? ""
            : entry.ownerName
        }
      >
        <div className={c("pills")}>
          <Badge>{entry.category}</Badge>
          {tags.map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
          {mine && <Badge tone="accent">Yours</Badge>}
        </div>
        <h1 data-testid="community-title">{entry.title}</h1>
        <p className="lede">{entry.description}</p>
        <p className={c("byline")}>
          by {mine ? "you" : entry.ownerName} · version {entry.version} ·
          updated{" "}
          <time dateTime={isoDay(entry.updatedAt)}>
            {new Date(entry.updatedAt).toLocaleDateString()}
          </time>
        </p>
        {/* App Review 4.7.5: nothing above the app's 13+ rating may be published (Terms, The Community). */}
        <p className={c("age-label")} data-testid="age-label">
          <Link to="/terms">Rated 13+</Link>
        </p>
        <PermissionBadges permissions={entry.tool.manifest.permissions} />
        <div className={c("actions")}>
          {mine ? (
            // Your own published tool: you edit the original, which you can republish.
            <>
              {original && !IS_NATIVE && (
                <ButtonLink
                  to={`/t/${entry.toolId}/edit`}
                  variant="primary"
                  size="lg"
                  data-testid="edit-original"
                >
                  Edit your original
                </ButtonLink>
              )}
              {original && (
                <ButtonLink to={`/t/${entry.toolId}`} size="lg">
                  Open in your library
                </ButtonLink>
              )}
              {/* Their own row, as on the Community cards: Unpublish at the left edge, Delete at the right. */}
              {original && (
                <div className={c("owner-links")}>
                  <Button
                    variant="link"
                    className={c("danger")}
                    data-testid="unpublish-tool"
                    onClick={() => void unpublishMine()}
                  >
                    Unpublish
                  </Button>
                  <Button
                    variant="link"
                    className={c("danger")}
                    data-testid="delete-tool"
                    onClick={() =>
                      void deleteTool(original).then(
                        (ok) => ok && navigate("/tools"),
                      )
                    }
                  >
                    Delete
                  </Button>
                </div>
              )}
              {original === null && (
                <Button
                  variant="danger"
                  size="lg"
                  data-testid="unpublish-gone"
                  onClick={() => void unpublishGone()}
                >
                  Unpublish
                </Button>
              )}
            </>
          ) : copy ? (
            <>
              <ButtonLink
                to={`/t/${copy.id}`}
                size="lg"
                data-testid="open-copy"
              >
                Open your copy
              </ButtonLink>
              <Button
                size="lg"
                data-testid="add-to-library"
                icon={<Icon name="plus" size={18} />}
                disabled={adding.busy}
                onClick={() => void addToLibrary()}
              >
                Add another copy
              </Button>
            </>
          ) : (
            // Secondary, so the tool below stays the first thing to use; the title says what a copy is.
            <Button
              size="lg"
              data-testid="add-to-library"
              title={COPY_NOTE}
              icon={<Icon name="plus" size={18} />}
              disabled={adding.busy}
              onClick={() => void addToLibrary()}
            >
              Add a copy to my library
            </Button>
          )}
          <Button
            variant="ghost"
            size="lg"
            icon={<Icon name="link" size={18} />}
            onClick={() => void copyLink()}
          >
            {copied ? "Link copied" : "Copy link"}
          </Button>
          {settingsLink.button}
          {!mine && community.canWrite(user) && !reporting && (
            <Button
              variant="ghost"
              size="lg"
              data-testid="report"
              icon={<Icon name="flag" size={18} />}
              onClick={() => {
                setMessage("");
                setReporting(true);
              }}
            >
              Report
            </Button>
          )}
          {/* Reports come from an account (firestore.rules), so a guest is asked to sign in first. */}
          {!mine &&
            user.isGuest &&
            auth.canSignIn &&
            !community.canWrite(user) &&
            !guestReport && (
              <Button
                variant="ghost"
                size="lg"
                data-testid="report"
                icon={<Icon name="flag" size={18} />}
                onClick={() => {
                  setMessage("");
                  setGuestReport(true);
                }}
              >
                Report
              </Button>
            )}
          {canBlock(entry.ownerId, user.id) && (
            <Button
              variant="ghost"
              size="lg"
              data-testid="block-owner"
              onClick={() => void askToBlock(entry.ownerId, ownerLabel)}
            >
              Block {ownerLabel}
            </Button>
          )}
        </div>
        {mine && original !== null && (
          <p className={c("note")}>
            You published this. Edit your original, then choose which version is
            public from its page.
          </p>
        )}
        {mine && original === null && (
          <p className={c("note")} data-testid="original-gone">
            You published this, but its original isn't in your library any more
            (it was deleted). Unpublish takes it out of the community.
          </p>
        )}
      </Card>
      {settingsLink.panel}
      {reporting && (
        <ReportForm onSend={report} onCancel={() => setReporting(false)} />
      )}
      {guestReport && (
        <>
          <Notice role="status" data-testid="report-sign-in">
            Reports come from an account, so we can follow up and stop misuse.
            Sign in, then press Report again. To stop seeing this creator's
            tools now, use Block {ownerLabel}.
          </Notice>
          <SignInButton />
        </>
      )}
      {message && <Notice role="status">{message}</Notice>}
      <ActionError error={adding.error} />
      <ToolIntro
        permissions={entry.tool.manifest.permissions}
        instructions={entry.tool.manifest.instructions}
      />
      {passage.home}
      {settingsLink.notice}
      <div className="tool-stage">
        {keepScore.ready &&
        (!entry.tool.manifest.excerpt || excerpt !== undefined) ? (
          <ToolFrame
            tool={entry.tool}
            theme={theme}
            progress={progress}
            storageKey={`community:${entry.id}`}
            settings={settingsLink.settings}
            excerpt={excerpt ?? null}
            onFullPageSlot={passage.onFullPageSlot}
            onEvent={keepScore.onEvent}
            onActivity={(change, source) => {
              keepScore.onActivity();
              freePlay(change, source);
            }}
          />
        ) : (
          <ToolFrameWaiting
            title={entry.tool.manifest.title}
            toolId={entry.tool.manifest.id}
          />
        )}
      </div>
      {keepScore.prompt}
      <Ratings
        toolKey={communityKey(entry.id)}
        ownerId={entry.ownerId}
        onChange={setRating}
      />
      {!IS_NATIVE && (
        <Suspense fallback={null}>
          <RelatedPractice
            category={entry.category}
            instrument={entry.instrument}
          />
        </Suspense>
      )}
    </main>
  );
}

/**
 * The Community tool page while its entry loads: the tool page's own layout (the way back, a sketch of
 * the heading card and of the tool), never an empty page (pass 3, C5). A failed read, or one still
 * waiting after LOAD_LIMIT_MS, says so and offers Retry.
 */
export function CommunityToolLoading({
  error,
  slow,
  onRetry,
}: {
  error: unknown;
  slow: boolean;
  onRetry: () => void;
}) {
  return (
    <main className="page tool-page" data-testid="community-tool-loading">
      <p className={c("crumbs back")}>
        <Link to="/community">
          <Icon name="arrow" size={16} /> {t("Back to the community")}
        </Link>
      </p>
      <Card pad="lg" className={c("head sketch")} aria-hidden="true">
        <span className={c("sketch-pills")} />
        <span className={c("sketch-title")} />
        <span className={c("sketch-line")} />
      </Card>
      {error || slow ? (
        <Notice
          role="alert"
          data-testid="community-load-failed"
          action={
            <Button data-testid="community-load-retry" onClick={onRetry}>
              {t("Retry")}
            </Button>
          }
        >
          {error
            ? `${t("This tool didn't load.")} ${explainError(error)}`
            : t(
                "This is taking longer than it should. Check your connection, then press Retry.",
              )}
        </Notice>
      ) : null}
      <div className="tool-stage">
        <div className={c("sketch-tool")} aria-hidden="true" />
        {!error && <LoadingStatus>{t("Loading the tool…")}</LoadingStatus>}
      </div>
    </main>
  );
}
