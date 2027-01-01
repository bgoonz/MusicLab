import { RetryNotice } from "../app/interaction/undo-and-retry/RetryNotice";
import { LoadingStatus } from "../ui/LoadingStatus";
import { Suspense, useEffect, useState } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import { IS_NATIVE } from "../platform";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/settings/theme";
import { usePageMeta } from "../app/page-meta";
import { ToolFrame, ToolFrameWaiting } from "../sandbox/ToolFrame";
import type { Excerpt } from "@practice-lab/protocol";
import { usePassageSlot } from "../excerpts/passage-slot";
import { useKeepScore } from "../tool/practice/KeepScore";
import { useFreePlay } from "../tool/practice/use-free-play";
import { useSettingsLink } from "../tool/settings/SettingsLink";
import {
  communityImageUrl,
  communityKey,
  addedFromCommunityLabel,
  isFormerMember,
  tagLabel,
  searchIndexable,
  unpublishIfGone,
  type PublishedTool,
  type RatingSummary,
} from "../services/community/community";
import { keepDrawing } from "../services/tools/drawings";
import { asNewTool, showableImage } from "../services/tools/tools";
import { ToolIntro } from "../tool/ToolIntro";
import { ToolPageLayout } from "../tool/ToolPageLayout";
import type { ToolCommand } from "../tool/commands";
import { downloadTool } from "../library/export/files";
import { forgetPublishedIds } from "../library/published-ids";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/practice/useCountOpened";
import { Ratings } from "./Ratings";
import { ReportForm } from "./ReportForm";
import { pageItself } from "../app/interaction/keep-place";
import { focusIfLost } from "../app/interaction/motion";
import { canBlock, useBlockPerson, useBlocking } from "./blocking";
import { SignInButton } from "../app/account/SignInButton";
import type { ToolRecord } from "../services/tools/tools";
import { Icon } from "../app/frame/icons";
import { classes } from "../app/interaction/classes";
import { Badge, Button, Card, Notice, PageHeader } from "../ui";
import { useDeleteTool } from "../tool/useDeleteTool";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { NotFoundPage, SlowNotice, explainError, pageRead } from "../app/load";
import { explainActionError } from "../app/load-state";
import { ActionError, useAction } from "../app/interaction/action";
import { intlLocale, msg, t } from "../i18n";
import { Sentence } from "../app/text/RichText";
import styles from "./CommunityToolPage.module.css";

const c = classes(styles);

const RelatedPractice = lazyChunk(
  () => import("../library/practice-pages/RelatedPractice"),
  (m) => m.RelatedPractice,
);

/** A day as YYYY-MM-DD (UTC), for <time> and the sitemap's lastmod. */
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** How long the page waits for the entry before it offers Retry (pass 3, C5). */
export const LOAD_LIMIT_MS = 10_000;

const COPY_NOTE = msg(
  "A copy is yours to change. The published original stays as its creator made it.",
);

/** One published tool: practice with it, rate it, add it to your library, or report it. */
export function CommunityToolPage() {
  const { publishedId = "" } = useParams();
  // Another tool opened from this one is a page of its own: no message, copy or rating of the last one on it.
  return <CommunityTool key={publishedId} publishedId={publishedId} />;
}

function CommunityTool({ publishedId }: { publishedId: string }) {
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
      ? t("{title} | Practice Lab community", { title: entry.title })
      : t("Practice Lab community"),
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
  // Share, and the settings a link opened this page with.
  const settingsLink = useSettingsLink(entry?.tool.manifest.settings, {
    idPrefix: "community",
    title: entry?.title ?? "",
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
      .catch((e: unknown) => live && setLoadError(e ?? new Error("No answer")))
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
  // Once that guest has signed in, the report form opens by itself (one press does it, rule 9).
  const canWriteNow = community.canWrite(user);
  useEffect(() => {
    if (guestReport && canWriteNow) {
      setGuestReport(false);
      setReporting(true);
    }
  }, [guestReport, canWriteNow]);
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
        title: t('Take "{title}" out of the community?', {
          title: entry.title,
        }),
        body: (
          <p>
            {t(
              "It stays in your library. Ratings stay attached in case you publish it again.",
            )}
          </p>
        ),
        action: t("Unpublish"),
      }))
    )
      return;
    try {
      await community.unpublish(entry.id);
      forgetPublishedIds(community, user.id);
      navigate("/community");
    } catch (e) {
      setMessage(explainActionError(t("Couldn't unpublish it."), e));
    }
  }

  async function unpublishGone() {
    if (!entry) return;
    try {
      await community.unpublish(entry.id);
      forgetPublishedIds(community, user.id);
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
  const hasOwnerName = Boolean(
    entry.ownerName && entry.ownerName !== "(unknown)",
  );
  const ownerLabel = hasOwnerName ? entry.ownerName : t("this creator");
  // What is stored in your block list stays English.
  const ownerStored = hasOwnerName ? entry.ownerName : "this creator";
  if (!mine && isBlocked(entry.ownerId)) {
    return (
      <main className="page narrow" data-testid="community-blocked">
        <PageHeader
          title={t("You blocked this creator")}
          lede={
            <Sentence
              text={t(
                "You blocked {name}, so their tools, posts and reviews are hidden from you. [Back to the community](/community).",
              )}
              name={ownerLabel}
            />
          }
        />
        <p>
          <Button
            data-testid="unblock"
            onClick={() => void unblock(entry.ownerId)}
          >
            {t("Unblock {name}", { name: ownerLabel })}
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
        fromCommunity: true,
      });
      await keepDrawing(tools, record.id, entry);
      navigate(`/t/${record.id}`);
    }, t("Couldn't add it to your library."));
  }

  /** The form goes with what was pressed in it: the keyboard goes on from the page. */
  function closeReport() {
    setReporting(false);
    focusIfLost(pageItself, { preventScroll: true });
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
      void import("../services/community/report-alert").then(
        ({ requestReportAlert }) =>
          requestReportAlert(() => auth.idToken(), entry.id, reason),
      );
    setReviewing(true);
    closeReport();
    setMessage(
      t(
        "Thanks. The report went to the people who run Practice Lab; they'll review the tool.",
      ),
    );
  }

  const tags = [entry.instrument, entry.level].filter(Boolean) as string[];
  const canReport = !mine && community.canWrite(user);
  // Reports come from an account (firestore.rules), so a guest is asked to sign in first.
  const guestCanReport =
    !mine && user.isGuest && auth.canSignIn && !community.canWrite(user);

  type Maybe = ToolCommand | false | null | undefined;
  const commands: Maybe[] = mine
    ? ([
        // Your own published tool: you change the original, which you can republish.
        original &&
          !IS_NATIVE && {
            slot: "customize",
            label: t("Customize"),
            to: `/t/${entry.toolId}/edit`,
            testId: "edit-original",
          },
        original && {
          slot: "add",
          label: t("Open in your tools"),
          to: `/t/${entry.toolId}`,
          testId: "open-original",
        },
        original
          ? {
              slot: "publish",
              label: t("Unpublish"),
              onSelect: () => void unpublishMine(),
              testId: "unpublish-tool",
            }
          : original === null && {
              slot: "publish",
              label: t("Unpublish"),
              onSelect: () => void unpublishGone(),
              testId: "unpublish-gone",
            },
      ] satisfies Maybe[])
    : copy
      ? ([
          {
            slot: "add",
            label: t("Open your copy"),
            to: `/t/${copy.id}`,
            testId: "open-copy",
          },
          {
            slot: "add",
            label: t("Add another copy"),
            onSelect: () => void addToLibrary(),
            disabled: adding.busy,
            testId: "add-to-library",
          },
        ] satisfies Maybe[])
      : ([
          {
            slot: "add",
            label: t("Add to your tools"),
            onSelect: () => void addToLibrary(),
            disabled: adding.busy,
            testId: "add-to-library",
          },
        ] satisfies Maybe[]);
  commands.push(
    {
      slot: "export",
      label: t("Export"),
      onSelect: () => downloadTool(entry.tool),
      testId: "export-tool",
    },
    (canReport || guestCanReport) && {
      slot: "report",
      label: t("Report"),
      onSelect: () => {
        setMessage("");
        if (canReport) setReporting(true);
        else setGuestReport(true);
      },
      testId: "report",
    },
    canBlock(entry.ownerId, user.id) && {
      slot: "block",
      label: t("Block {name}", { name: ownerLabel }),
      onSelect: () => void askToBlock(entry.ownerId, ownerStored),
      testId: "block-owner",
    },
    mine &&
      original && {
        slot: "delete",
        label: t("Delete"),
        danger: true,
        onSelect: () =>
          void deleteTool(original).then((ok) => ok && navigate("/tools")),
        testId: "delete-tool",
      },
  );

  return (
    <ToolPageLayout
      title={entry.title}
      titleTestId="community-title"
      back={{ to: "/community", label: t("Community") }}
      commands={commands}
      share={settingsLink.share}
      dialogs={
        <>
          {deleteDialog}
          {unpublishDialog}
          {blockDialog}
        </>
      }
      before={
        <>
          {reporting && <ReportForm onSend={report} onCancel={closeReport} />}
          {guestReport && (
            <>
              <Notice role="status" data-testid="report-sign-in">
                <Sentence
                  text={t(
                    "Reports come from an account, so we can follow up and stop misuse. Sign in and the report form opens. To stop seeing this creator's tools now, use Block {name}.",
                  )}
                  name={ownerLabel}
                />
              </Notice>
              <SignInButton />
            </>
          )}
          {message && <Notice role="status">{message}</Notice>}
          <ActionError error={adding.error} />
          {passage.home}
          {settingsLink.notice}
        </>
      }
      stage={(bar) =>
        keepScore.ready &&
        (!entry.tool.manifest.excerpt || excerpt !== undefined) ? (
          <ToolFrame
            tool={entry.tool}
            theme={theme}
            progress={progress}
            storageKey={`community:${entry.id}`}
            settings={settingsLink.settings}
            excerpt={excerpt ?? null}
            onFullPageSlot={passage.onFullPageSlot}
            bar={bar}
            onEvent={keepScore.onEvent}
            onActivity={(change, source, held) => {
              keepScore.onActivity();
              freePlay(change, source, held);
            }}
          />
        ) : (
          <ToolFrameWaiting
            title={entry.tool.manifest.title}
            toolId={entry.tool.manifest.id}
            bar={bar}
          />
        )
      }
      after={keepScore.prompt}
      aboutSummary={[t(entry.category), ...tags.map(tagLabel)].join(" · ")}
      about={
        <>
          <ToolIntro
            permissions={entry.tool.manifest.permissions}
            instructions={entry.tool.manifest.instructions}
          />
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
              <Badge>{t(entry.category)}</Badge>
              {tags.map((tag) => (
                <Badge key={tag}>{tagLabel(tag)}</Badge>
              ))}
              {mine && <Badge tone="accent">{t("Yours")}</Badge>}
            </div>
            <p className="lede">{entry.description}</p>
            <p className={c("byline")}>
              <Sentence
                text={t("by {name} · version {version} · updated {date}", {
                  version: entry.version,
                })}
                name={mine ? t("you") : entry.ownerName}
                date={
                  <time dateTime={isoDay(entry.updatedAt)}>
                    {new Date(entry.updatedAt).toLocaleDateString(intlLocale())}
                  </time>
                }
              />
            </p>
            {/* App Review 4.7.5: nothing above the app's 13+ rating may be published (Terms, The Community). */}
            <p className={c("age-label")} data-testid="age-label">
              <Link to="/terms">{t("Rated 13+")}</Link>
            </p>
            <PermissionBadges permissions={entry.tool.manifest.permissions} />
            {!mine && <p className={c("note")}>{t(COPY_NOTE)}</p>}
            {mine && original !== null && (
              <p className={c("note")}>
                {IS_NATIVE
                  ? t(
                      "You published this. You can change it, and choose which version is public, on the website.",
                    )
                  : t(
                      "You published this. Edit your original, then choose which version is public from its page.",
                    )}
              </p>
            )}
            {mine && original === null && (
              <p className={c("note")} data-testid="original-gone">
                {t(
                  "You published this, but its original isn't in your library any more (it was deleted). Unpublish takes it out of the community.",
                )}
              </p>
            )}
          </Card>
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
        </>
      }
    />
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
  // The loaded page's shape (ToolPageLayout): the tool with its bar first, then the card about it, so
  // nothing jumps when the entry arrives.
  return (
    <main
      className="page tool-page tool-layout-loading"
      data-testid="community-tool-loading"
    >
      {error || slow ? (
        error ? (
          <RetryNotice
            testId="community-load-failed"
            message={t("This tool didn't load.")}
            detail={explainError(error)}
            onRetry={onRetry}
          />
        ) : (
          <SlowNotice onRetry={onRetry} />
        )
      ) : null}
      <div className="tool-stage">
        <p className={c("sketch-bar")}>
          <Link to="/community">
            <Icon name="arrow" size={16} /> {t("Back to the community")}
          </Link>
        </p>
        <div className={c("sketch-tool")} aria-hidden="true" />
        {!error && <LoadingStatus>{t("Loading the tool…")}</LoadingStatus>}
      </div>
      <Card pad="lg" className={c("head sketch")} aria-hidden="true">
        <span className={c("sketch-pills")} />
        <span className={c("sketch-title")} />
        <span className={c("sketch-line")} />
      </Card>
    </main>
  );
}
