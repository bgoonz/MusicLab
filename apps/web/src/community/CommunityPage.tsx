import { matchesQuery } from "../library/search";
import { forgetPublishedIds } from "../library/published-ids";
import { LoadingStatus } from "../ui/LoadingStatus";
import { CATEGORIES } from "@practice-lab/protocol";
import { IS_NATIVE, siteUrl } from "../platform";
import { isPublishedToolAvailable } from "../../../../templates/feature-flags";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useServices } from "../app/services";
import { shareImage, usePageMeta } from "../app/page-meta";
import { Icon } from "../app/frame/icons";
import { timeAgo } from "../library/export/files";
import {
  sweepOrphansOnce,
  INSTRUMENTS,
  LEVELS,
  LIST_LIMIT,
  RATING_MAX,
  asCard,
  communityKey,
  addedFromCommunityLabel,
  latestPublication,
  tagLabel,
  formatRating,
  rankScore,
  type CommunityCard as CardData,
  type RatingSummary,
} from "../services/community/community";
import { keepDrawing } from "../services/tools/drawings";
import {
  asNewTool,
  type ToolRecord,
  type ToolVersionRecord,
} from "../services/tools/tools";
import { PublishPanel } from "./PublishPanel";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useTheme } from "../app/settings/theme";
import { RatingBadge } from "./Ratings";
import { PAGE_ART } from "../library/practice-pages/site-meta";
import { useNoDrawings } from "../art/Art";
import { ToolPicture } from "../art/ToolPicture";
import { categoryArt } from "../art/categories";
import { communityScene } from "../art/scenes";
import { classes } from "../app/interaction/classes";
import { LoadFailed, pageRead } from "../app/load";
import { explainActionError } from "../app/load-state";
import { ActionError, useAction, useSignIn } from "../app/interaction/action";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import { t, tn } from "../i18n";
import { Text } from "../app/text/RichText";
import styles from "./CommunityPage.module.css";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { useDeleteTool } from "../tool/useDeleteTool";
import { SearchField } from "../library/SearchField";
import { useBlocking } from "./blocking";
import { keepPagesShown, pagesShown } from "./pages-shown";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Field,
  IconButton,
  Notice,
  PageHeader,
  SketchCards,
} from "../ui";

const c = classes(styles);

type Sort = "new" | "top";

/** Cards shown at a time; "Show more" adds the next ones (pass 3, C2). */
export const PAGE_SIZE = 24;

/** "Guitar · beginner": who a tool is for, when its publisher said. */
const fitOf = (tool: CardData) =>
  [tool.instrument, tool.level]
    .filter(Boolean)
    .map((s) => tagLabel(s!))
    .map((s, i) => (i === 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s))
    .join(" · ");

/** What a search looks through: the card's words, and its category and tags in English too. */
export const searchText = (tool: CardData) =>
  [
    tool.title,
    tool.description,
    tool.ownerName,
    tool.category,
    t(tool.category),
    tool.instrument,
    tool.level,
    fitOf(tool),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

/** Tools other musicians published: search, filter, sort; add one to your library; publish your own. */
export function CommunityPage() {
  const { confirm, dialog } = useConfirm();
  const { community, user, tools: myTools } = useServices();
  const navigate = useNavigate();
  // People you blocked: their tools aren't listed (blocking.tsx).
  const { isBlocked } = useBlocking();
  const [removing, setRemoving] = useState<string | null>(null);
  const [unpublishError, setUnpublishError] = useState("");
  const adding = useAction();
  /** The card whose + was pressed last, so its card says if that failed. */
  const [addPressed, setAddPressed] = useState<{ id: string; gone?: true }>();
  // The list reads cards (no tool, no picture), and the pictures and ratings of the cards on screen.
  const [tools, setTools] = useState<CardData[] | null>(null);
  /** Everything you published, however long ago: the list holds only the newest (null until read, or if it can't be). */
  const [published, setPublished] = useState<CardData[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  const [images, setImages] = useState<Record<string, string>>({});
  const asked = useRef({
    ratings: new Set<string>(),
    images: new Set<string>(),
  });
  // A phone hides the pictures, so it doesn't fetch them; turned to where they show, it does.
  const noPictures = useNoDrawings();
  const skipPictures = useRef(noPictures);
  skipPictures.current = noPictures;
  const [pageCount, setPageCount] = useState(pagesShown);
  const [reload, setReload] = useState(0);
  const [retry, setRetry] = useState(0);
  // Ids of the tools in your library, so a card of yours can offer Delete when its original is there.
  const [libraryIds, setLibraryIds] = useState<Set<string>>(new Set());
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  // Only your own cards need it: each of their tools is looked up by id, never the whole library.
  const mineKey = (tools ?? [])
    .filter((tool) => tool.ownerId === user.id)
    .map((tool) => tool.toolId)
    .join("\n");
  useEffect(() => {
    if (!mineKey) return;
    let live = true;
    void Promise.all(
      mineKey.split("\n").map((id) =>
        myTools.get(id).then(
          (record) => (record ? id : null),
          () => null,
        ),
      ),
    ).then(
      (found) =>
        live && setLibraryIds(new Set(found.filter((id) => id !== null))),
    );
    return () => {
      live = false;
    };
  }, [myTools, mineKey]);

  /** Entries that came out of the community leave both lists. */
  const dropCards = (gone: (id: string) => boolean) => {
    for (const set of [setTools, setPublished])
      set((list) => list?.filter((t) => !gone(t.id)) ?? null);
  };

  /** Delete one of your tools (it goes to Recently deleted), which also takes it out of the community. */
  async function deleteOriginal(tool: CardData) {
    if (!(await deleteTool({ id: tool.toolId, title: tool.title }))) return;
    dropCards((id) => id === tool.id);
    setLibraryIds(
      (ids) => new Set([...ids].filter((id) => id !== tool.toolId)),
    );
  }
  // Search, category and sort live in the address, so coming back to the list keeps them.
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const instrument = params.get("instrument") ?? "";
  const level = params.get("level") ?? "";
  const sort: Sort = params.get("sort") === "top" ? "top" : "new";
  const setParam = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  // Folds only when pressed: setting the last filter back to Any used to shut it under the finger.
  const [moreOpen, setMoreOpen] = useState(
    Boolean(instrument || level || sort !== "new"),
  );
  const setSearch = (value: string) => setParam("q", value);
  const setCategory = (value: string) => setParam("category", value);
  const setSort = (value: Sort) =>
    setParam("sort", value === "new" ? "" : value);
  usePageMeta(
    t("Community tools | Practice Lab"),
    t(
      "Free practice tools built and shared by other musicians. Filter by instrument and level, play one in your browser, or copy it and change it.",
    ),
    { image: shareImage(PAGE_ART.community) },
  );

  // Your entries whose tool you deleted come out of the community as you open it (unpublishOrphans).
  const swept = useRef(new Set<string>());
  useEffect(() => {
    let live = true;
    sweepOrphansOnce(community, user, myTools).then(
      (ids) => {
        if (!live || !ids.length) return;
        for (const id of ids) swept.current.add(id);
        dropCards((id) => swept.current.has(id));
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [community, user, myTools]);

  useEffect(() => {
    let live = true;
    if (reload === 0) setTools(null);
    setError(null);
    pageRead(() => community.cards())
      .then(async (all) => {
        const list = all.filter((tool) => !swept.current.has(tool.id));
        // The first page's pictures come with it, so the cards don't jump as they arrive.
        const first = skipPictures.current
          ? []
          : list.slice(0, PAGE_SIZE).map((tool) => tool.id);
        for (const id of first) asked.current.images.add(id);
        const pictures = first.length
          ? await community
              .drawings(first)
              .catch(() => ({}) as Record<string, string>)
          : {};
        if (!live) return;
        setImages((current) => ({ ...current, ...pictures }));
        setTools(list);
      })
      .catch((e: unknown) => live && setError(e ?? new Error("No answer")));
    return () => {
      live = false;
    };
  }, [community, reload, retry]);

  useEffect(() => {
    let live = true;
    if (IS_NATIVE || !community.canWrite(user)) return setPublished(null);
    community.listBy(user.id).then(
      (entries) =>
        live &&
        setPublished(
          entries
            // As the list: an entry held back by a feature flag isn't there.
            .filter(
              ({ id }) =>
                isPublishedToolAvailable(id) && !swept.current.has(id),
            )
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map(asCard),
        ),
      () => live && setPublished(null),
    );
    return () => {
      live = false;
    };
  }, [community, user, reload]);

  const shown = useMemo(() => {
    const matches = (tools ?? [])
      .filter((tool) => !isBlocked(tool.ownerId))
      .filter((tool) => {
        if (category && tool.category !== category) return false;
        // A tool tagged for no instrument or level suits any; one tagged differently doesn't.
        if (instrument && tool.instrument && tool.instrument !== instrument)
          return false;
        if (level && tool.level && tool.level !== level) return false;
        return matchesQuery(search, searchText(tool));
      })
      .filter(latestPublication);
    if (sort === "top") {
      const score = (id: string) => rankScore(ratings[id]);
      return [...matches].sort(
        (a, b) =>
          score(b.id) - score(a.id) ||
          (ratings[b.id]?.count ?? 0) - (ratings[a.id]?.count ?? 0),
      );
    }
    return matches;
  }, [tools, search, category, instrument, level, sort, ratings, isBlocked]);

  // A new search or filter starts again at the first page; back from a tool, at the page you had.
  const filterKey = `${search}\n${category}\n${instrument}\n${level}\n${sort}`;
  useEffect(() => setPageCount(pagesShown()), [filterKey]);
  const visible = shown.slice(0, pageCount * PAGE_SIZE);
  // Ratings: of the cards on screen, or of every card when sorting by them.
  const rateIds = (sort === "top" ? (tools ?? []) : visible)
    .map((tool) => tool.id)
    .join("\n");
  // Counts already asked for still land when the cards on screen change (a search typed meanwhile).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const ids = rateIds
      .split("\n")
      .filter((id) => id && !asked.current.ratings.has(id));
    for (const id of ids) {
      asked.current.ratings.add(id);
      void community
        .summary(communityKey(id))
        .then(
          (summary) =>
            mounted.current &&
            setRatings((current) => ({ ...current, [id]: summary })),
        )
        .catch(() => asked.current.ratings.delete(id));
    }
  }, [community, rateIds]);
  // Pictures of cards that come on screen later (a filter, or Show more).
  const pictureIds = visible.map((tool) => tool.id).join("\n");
  useEffect(() => {
    const ids = pictureIds
      .split("\n")
      .filter((id) => id && !asked.current.images.has(id));
    if (noPictures || !ids.length) return;
    for (const id of ids) asked.current.images.add(id);
    void community
      .drawings(ids)
      .then((pictures) => setImages((current) => ({ ...current, ...pictures })))
      .catch(() => {
        for (const id of ids) asked.current.images.delete(id);
      });
  }, [community, pictureIds, noPictures]);

  /** The next page of cards, with its pictures, so the page doesn't jump as they arrive. */
  async function showMore() {
    // Before the pictures: the page may be left while they come.
    keepPagesShown(pageCount + 1);
    const next = (noPictures ? [] : shown)
      .slice(pageCount * PAGE_SIZE, (pageCount + 1) * PAGE_SIZE)
      .map((tool) => tool.id)
      .filter((id) => !asked.current.images.has(id));
    for (const id of next) asked.current.images.add(id);
    const pictures = next.length
      ? await community
          .drawings(next)
          .catch(() => ({}) as Record<string, string>)
      : {};
    setImages((current) => ({ ...current, ...pictures }));
    setPageCount((n) => n + 1);
  }

  /** Take one of your own tools out of the community. */
  async function unpublish(tool: CardData) {
    if (
      !(await confirm({
        title: t('Take "{title}" out of the community?', {
          title: tool.title,
        }),
        body: <p>{t("Ratings stay attached in case you publish it again.")}</p>,
        action: t("Unpublish"),
      }))
    )
      return;
    setRemoving(tool.id);
    setUnpublishError("");
    try {
      await community.unpublish(tool.id);
      forgetPublishedIds(community, user.id);
      dropCards((id) => id === tool.id);
    } catch (e) {
      setUnpublishError(
        explainActionError(
          t('Couldn\'t unpublish "{title}".', { title: tool.title }),
          e,
        ),
      );
    } finally {
      setRemoving(null);
    }
  }

  /**
   * A copy of someone else's tool, to change as you like. The card has no tool: the whole entry is read now.
   * One copy at a time (a second press while it saves does nothing), and a failure is said on the card.
   */
  async function addToLibrary(card: CardData) {
    await adding.run(async () => {
      setAddPressed({ id: card.id });
      const entry = await community.get(card.id);
      if (!entry) {
        setAddPressed({ id: card.id, gone: true });
        return;
      }
      const { record } = await myTools.addVersion({
        tool: asNewTool(entry.tool),
        label: addedFromCommunityLabel(entry),
        kind: "copied",
        basedOn: entry.id,
        fromCommunity: true,
      });
      await keepDrawing(myTools, record.id, entry);
      navigate(`/t/${record.id}`);
    }, t("Couldn't add it to your library."));
  }

  const mine = useMemo(
    () => (published ?? tools ?? []).filter((tool) => tool.ownerId === user.id),
    [published, tools, user.id],
  );
  const filtered = Boolean(search || category || instrument || level);

  return (
    <main className={c("page community")}>
      {dialog}
      {deleteDialog}
      <PageHeader
        glow="violet"
        className={c("intro")}
        eyebrow={t("Community")}
        title={t("Practice tools other musicians built and shared.")}
        titleId="community-title"
        art={communityScene}
        lede={
          <>
            {t("Open one and practice, or add a copy to your library.")}
            {community.scope === "device" &&
              ` ${t("Accounts aren't set up here, so this catalog lives on this device.")}`}
          </>
        }
        // The app runs Community tools; publishing stays on the website (its check sends the tool to AI).
        actions={
          !IS_NATIVE && (
            <ButtonLink
              href="#publish"
              size="lg"
              variant="primary"
              className={c("publish-link")}
              icon={<Icon name="upload" size={18} />}
            >
              {t("Publish one of your tools")}
            </ButtonLink>
          )
        }
      />

      <Card
        as="form"
        className={c("finder")}
        role="search"
        onSubmit={(event: FormEvent) => event.preventDefault()}
      >
        <SearchField
          id="community-search"
          label={t("Search community tools")}
          hideLabel
          landmark={false}
          size="lg"
          className={c("finder-search")}
          placeholder={t("Search: intervals, swing, bass clef…")}
          value={search}
          data-testid="community-search"
          onChange={setSearch}
        />
        <div className={c("finder-filters")}>
          <Field label={t("Category")}>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">{t("All categories")}</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(cat)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {/* Category and search cover most visits; the rest fold away until wanted (open when one is set). */}
        <details
          className={c("more-filters")}
          open={moreOpen}
          onToggle={(event) => setMoreOpen(event.currentTarget.open)}
        >
          <summary>{t("More filters")}</summary>
          <div className={c("finder-filters")}>
            <Field label={t("Instrument")}>
              <select
                value={instrument}
                data-testid="community-instrument"
                onChange={(event) => setParam("instrument", event.target.value)}
              >
                <option value="">{t("Any instrument")}</option>
                {INSTRUMENTS.map((i) => (
                  <option key={i} value={i}>
                    {tagLabel(i)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("Level")}>
              <select
                value={level}
                data-testid="community-level"
                onChange={(event) => setParam("level", event.target.value)}
              >
                <option value="">{t("Any level")}</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {tagLabel(l)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("Sort")}>
              <select
                value={sort}
                data-testid="community-sort"
                onChange={(event) => setSort(event.target.value as Sort)}
              >
                <option value="new">{t("Newest")}</option>
                <option value="top">{t("Top rated")}</option>
              </select>
            </Field>
          </div>
        </details>
      </Card>

      {error ? (
        <LoadFailed
          error={error}
          onRetry={() => setRetry((n) => n + 1)}
          what={t("The community didn't load.")}
        />
      ) : null}
      {unpublishError && (
        <p className={c("error")} role="alert">
          {unpublishError}
        </p>
      )}
      {tools === null && !error ? (
        // The list's shape until it arrives, so the page doesn't jump (docs/plans/layout-shift-e1.md).
        // "Loading…" exactly: the pre-render waits for it to go (prerender-snapshots.ts).
        <div className={c("results")} data-testid="community-loading">
          <p className={c("count")} role="status">
            {t("Loading…")}
          </p>
          <SketchCards
            count={6}
            minHeight={320}
            className={c("grid")}
            cardClassName={c("tool")}
          />
        </div>
      ) : tools?.length === 0 ? (
        <EmptyState>
          {/* The app can't publish (that stays on the website), so it doesn't ask people to. */}
          {IS_NATIVE ? (
            t("No tools here yet. Check back soon.")
          ) : (
            <Text>
              {t(
                "Nobody has published a tool yet. Open one of [your tools](/tools) and choose **Publish to community** to be the first.",
              )}
            </Text>
          )}
        </EmptyState>
      ) : tools === null ? null : (
        <div className={c("results")}>
          {/* The same element whatever a search finds, so a screen reader says how many. */}
          <div aria-live="polite">
            {shown.length === 0 ? (
              <EmptyState>
                {(tools?.length ?? 0) >= LIST_LIMIT
                  ? t("No match among the {count} newest tools.", {
                      count: LIST_LIMIT,
                    })
                  : t("No tools match.")}
              </EmptyState>
            ) : (
              <p className={c("count")}>
                {filtered
                  ? tn(
                      shown.length,
                      "{count} tool matches · {order}",
                      "{count} tools match · {order}",
                      {
                        order:
                          sort === "top"
                            ? t("top rated first")
                            : t("newest first"),
                      },
                    )
                  : tn(
                      shown.length,
                      "{count} tool · {order}",
                      "{count} tools · {order}",
                      {
                        order:
                          sort === "top"
                            ? t("top rated first")
                            : t("newest first"),
                      },
                    )}
              </p>
            )}
          </div>
          {shown.length > 0 && (
            <ul className={c("grid")} data-testid="community-list">
              {visible.map((tool) => (
                <CommunityCard
                  key={tool.id}
                  tool={tool}
                  drawing={images[tool.id]}
                  summary={ratings[tool.id]}
                  mine={tool.ownerId === user.id}
                  removing={removing === tool.id}
                  adding={adding.busy}
                  addError={
                    addPressed?.id !== tool.id
                      ? ""
                      : addPressed.gone
                        ? t('"{title}" isn\'t published any more.', {
                            title: tool.title,
                          })
                        : adding.error
                  }
                  onAdd={() => void addToLibrary(tool)}
                  onUnpublish={() => void unpublish(tool)}
                  onDelete={
                    tool.ownerId === user.id && libraryIds.has(tool.toolId)
                      ? () => void deleteOriginal(tool)
                      : undefined
                  }
                />
              ))}
            </ul>
          )}
          {shown.length > visible.length && (
            <p className={c("more")}>
              <Button
                data-testid="community-more"
                onClick={() => void showMore()}
              >
                {t("Show more ({count} more)", {
                  count: shown.length - visible.length,
                })}
              </Button>
            </p>
          )}
        </div>
      )}

      {!IS_NATIVE && (
        <YourPublished
          mine={mine}
          ratings={ratings}
          removing={removing}
          onUnpublish={(tool) => void unpublish(tool)}
          onPublished={() => setReload((n) => n + 1)}
        />
      )}
    </main>
  );
}

function CommunityCard({
  tool,
  drawing,
  summary,
  mine,
  removing,
  adding,
  addError,
  onAdd,
  onUnpublish,
  onDelete,
}: {
  tool: CardData;
  /**
   * Its drawn picture, once read (the list reads pictures for the cards on screen only). Until it has one the
   * card shows its category's drawing, so every card is in the same style (Bryan, 19 December).
   */
  drawing: string | undefined;
  summary: RatingSummary | undefined;
  mine: boolean;
  removing: boolean;
  /** A copy is being saved: no second one from another press. */
  adding: boolean;
  /** Why adding this one failed, or "". */
  addError: string;
  onAdd: () => void;
  onUnpublish: () => void;
  /** Yours, with its original in your library: delete it (and take it out of the community). */
  onDelete?: () => void;
}) {
  const fit = fitOf(tool);
  return (
    <Card
      as="li"
      className={c("tool", mine && "mine")}
      data-testid="community-card"
    >
      <Link
        to={`/community/${tool.id}`}
        className={c("picture", "art-box")}
        tabIndex={-1}
        aria-hidden="true"
      >
        <ToolPicture
          drawing={drawing}
          fallback={categoryArt(tool.category)}
          testId="community-picture"
        />
      </Link>
      <div className={c("tool-top")}>
        <div className={c("pills")}>
          <Badge className={c("category")}>{t(tool.category)}</Badge>
          {mine && <Badge tone="accent">{t("Yours")}</Badge>}
        </div>
        <Score summary={summary} />
      </div>
      <div className={c("tool-text")}>
        <h3>
          <Link to={`/community/${tool.id}`}>{tool.title}</Link>
        </h3>
        <p>{tool.description}</p>
      </div>
      <div className={c("foot")}>
        <p className={c("byline")}>
          {t("by {name} · v{version} · {time}", {
            name: mine ? t("you") : tool.ownerName,
            version: tool.version,
            time: timeAgo(tool.updatedAt),
          })}
          {fit && <span className={c("fit")}>{fit}</span>}
        </p>
        {mine ? (
          <details className={c("owner")}>
            <summary
              aria-label={t("Manage {title}", { title: tool.title })}
              data-testid="card-manage"
            >
              ⋯
            </summary>
            <div className={c("owner-links pop-surface")}>
              {!IS_NATIVE && (
                <ButtonLink variant="link" to={`/t/${tool.toolId}/edit`}>
                  {t("Edit your original")}
                </ButtonLink>
              )}
              <Button
                variant="link"
                className={c("danger")}
                data-testid="card-unpublish"
                disabled={removing}
                onClick={onUnpublish}
              >
                {removing ? t("Unpublishing…") : t("Unpublish")}
              </Button>
              {onDelete && (
                <Button
                  variant="link"
                  className={c("danger")}
                  data-testid="card-delete"
                  disabled={removing}
                  onClick={onDelete}
                >
                  {t("Delete")}
                </Button>
              )}
            </div>
          </details>
        ) : (
          <IconButton
            ghost
            data-testid="card-add"
            label={t("Add {title} to my library", { title: tool.title })}
            disabled={adding}
            onClick={onAdd}
          >
            <Icon name="plus" size={18} />
          </IconButton>
        )}
        <Link
          to={`/community/${tool.id}`}
          className="go"
          aria-label={t("Open {title}", { title: tool.title })}
        >
          <Icon name="arrow" size={18} />
        </Link>
      </div>
      <ActionError error={addError} className={c("add-error")} />
    </Card>
  );
}

/** The big score in a card's corner: "9.0/10" over "12 ratings". */
function Score({ summary }: { summary: RatingSummary | undefined }) {
  if (!summary) return null;
  // Unrated is the usual case; saying so on every card is noise.
  if (!summary.count) return null;
  return (
    <span
      className={c("score")}
      aria-label={tn(
        summary.count,
        "Rated {rating} out of {max} by {count} person",
        "Rated {rating} out of {max} by {count} people",
        { rating: formatRating(summary.average), max: RATING_MAX },
      )}
    >
      <span className={c("score-value")}>
        {formatRating(summary.average)}
        <span>/{RATING_MAX}</span>
      </span>
      <span className={c("score-count")}>
        {tn(summary.count, "{count} rating", "{count} ratings")}
      </span>
    </span>
  );
}

/** Your published tools, with their newer versions to publish, and a way to publish another one. */
function YourPublished({
  mine,
  ratings,
  removing,
  onUnpublish,
  onPublished,
}: {
  mine: CardData[];
  ratings: Record<string, RatingSummary>;
  removing: string | null;
  onUnpublish: (tool: CardData) => void;
  onPublished: () => void;
}) {
  const { community, user, auth, tools, progress } = useServices();
  const { theme } = useTheme();
  const [records, setRecords] = useState<ToolRecord[] | null>(null);
  /** The list, or the tool picked from it, couldn't be read. */
  const [unread, setUnread] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState("");
  const [version, setVersion] = useState<ToolVersionRecord | null>(null);
  const [copied, setCopied] = useState("");
  const canWrite = community.canWrite(user);
  const { signIn, error: signInError } = useSignIn();

  useEffect(() => {
    let live = true;
    setUnread(false);
    void tools
      .list()
      .then((list) => live && setRecords(list))
      .catch(() => live && setUnread(true));
    return () => {
      live = false;
    };
  }, [tools, attempt]);

  // The number of the version a published tool has now, where more were made since it was published: one put back with
  // Undo has the published one again, though it still counts the other.
  const [now, setNow] = useState<ReadonlyMap<string, number>>(new Map());
  useEffect(() => {
    let live = true;
    const changed = mine.filter((tool) =>
      records?.some(
        (r) => r.id === tool.toolId && r.versionCount > tool.version,
      ),
    );
    void Promise.all(
      changed.map(async ({ toolId }) => {
        const version = await tools.current(toolId).catch(() => null);
        return [toolId, version?.number ?? 0] as const;
      }),
    ).then((found) => live && setNow(new Map(found)));
    return () => {
      live = false;
    };
  }, [tools, mine, records]);

  const publishedIds = new Set(mine.map((tool) => tool.toolId));
  const unpublished = (records ?? []).filter(
    (record) => !publishedIds.has(record.id),
  );
  const pickedRecord =
    unpublished.find((record) => record.id === picked) ?? null;

  useEffect(() => {
    setVersion(null);
    if (!picked) return;
    let live = true;
    void tools
      .current(picked)
      .then((v) => live && setVersion(v ?? null))
      .catch(() => live && setUnread(true));
    return () => {
      live = false;
    };
  }, [tools, picked, attempt]);

  async function copyLink(tool: CardData) {
    try {
      await navigator.clipboard.writeText(siteUrl(`/community/${tool.id}`));
      setCopied(tool.id);
    } catch {
      setCopied("");
      showNotice(
        t(
          "Couldn't copy the link. Open the tool and copy its address instead.",
        ),
      );
    }
  }

  return (
    <Card
      as="section"
      pad="lg"
      className={c("published")}
      id="publish"
      aria-labelledby="publish-title"
      data-testid="your-published"
    >
      <div className={c("published-head")}>
        <h2 id="publish-title">{t("Your published tools")}</h2>
      </div>

      {!canWrite ? (
        <>
          <Notice
            action={
              auth.canSignIn && (
                <Button onClick={() => void signIn()}>{t("Sign in")}</Button>
              )
            }
          >
            {t("Sign in to publish a version of a tool you built.")}
          </Notice>
          <ActionError error={signInError} />
        </>
      ) : (
        <div className={c("published-body")}>
          {mine.length > 0 && (
            <ul className={c("published-list")}>
              {mine.map((tool) => {
                const current = now.get(tool.toolId) ?? 0;
                const newer = current > tool.version ? current : null;
                return (
                  <Card as="li" pad="sm" key={tool.id}>
                    <div className={c("published-top")}>
                      <div>
                        <strong>{tool.title}</strong>
                        <span className={c("byline")}>
                          {t("Version {version}", { version: tool.version })}
                          {ratings[tool.id]?.count ? (
                            <>
                              {" · "}
                              <RatingBadge summary={ratings[tool.id]} />
                            </>
                          ) : null}
                        </span>
                      </div>
                      <Badge tone="good">{t("Published")}</Badge>
                    </div>
                    {newer && (
                      <Notice>
                        {t("Your library has a newer version, v{version}.", {
                          version: newer,
                        })}
                      </Notice>
                    )}
                    <div className={c("published-actions")}>
                      {newer && (
                        <ButtonLink
                          to={`/t/${tool.toolId}`}
                          variant="primary"
                          size="sm"
                        >
                          {t("Publish v{version} from its page", {
                            version: newer,
                          })}
                        </ButtonLink>
                      )}
                      <Button size="sm" onClick={() => void copyLink(tool)}>
                        {copied === tool.id ? t("Link copied") : t("Copy link")}
                      </Button>
                      <ButtonLink to={`/community/${tool.id}`} size="sm">
                        {t("View in community")}
                      </ButtonLink>
                      <Button
                        variant="link"
                        className={c("danger to-end")}
                        disabled={removing === tool.id}
                        onClick={() => onUnpublish(tool)}
                      >
                        {removing === tool.id
                          ? t("Unpublishing…")
                          : t("Unpublish")}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </ul>
          )}

          <div className={c("publish-new")}>
            <h3>{t("Publish a tool")}</h3>
            {unread ? (
              <p className={c("small error")} role="alert">
                {t("Your tools couldn't be read.")}{" "}
                <Button variant="link" onClick={() => setAttempt((n) => n + 1)}>
                  {t("Try again")}
                </Button>
              </p>
            ) : records === null ? (
              <LoadingStatus>{t("Loading your tools…")}</LoadingStatus>
            ) : unpublished.length === 0 ? (
              <p className={c("muted small")}>
                {records.length === 0 ? (
                  <Text>
                    {t(
                      "Build or customize a tool in your [library](/) first, then publish it here.",
                    )}
                  </Text>
                ) : (
                  t("Every tool of yours is published.")
                )}
              </p>
            ) : (
              <>
                <Field label={t("Tool")}>
                  <select
                    value={picked}
                    data-testid="publish-pick"
                    onChange={(event) => setPicked(event.target.value)}
                  >
                    <option value="">{t("Choose one of your tools…")}</option>
                    {unpublished.map((record) => (
                      <option key={record.id} value={record.id}>
                        {record.title}
                      </option>
                    ))}
                  </select>
                </Field>
                {pickedRecord && version && (
                  <PublishPanel
                    key={pickedRecord.id}
                    record={pickedRecord}
                    version={version}
                    onChange={() => {
                      setPicked("");
                      onPublished();
                    }}
                  />
                )}
                {pickedRecord && version && (
                  // What other musicians will get: the version being published, starting fresh (its own
                  // storage, so trying it here leaves your saved progress alone).
                  <div
                    className={c("publish-preview")}
                    data-testid="publish-preview"
                  >
                    <h4>
                      {t("Preview")}{" "}
                      <span className={c("muted small")}>
                        {t("· version {version}, as others will see it", {
                          version: version.number,
                        })}
                      </span>
                    </h4>
                    <ToolFrame
                      key={version.id}
                      tool={version.tool}
                      theme={theme}
                      progress={progress}
                      toolbar={false}
                      excerpt={null}
                      storageKey={`publish-preview:${pickedRecord.id}`}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
