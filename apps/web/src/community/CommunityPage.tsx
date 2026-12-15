import { LoadingStatus } from "../ui/LoadingStatus";
import { CATEGORIES } from "@practice-lab/protocol";
import { IS_NATIVE, siteUrl } from "../platform";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useServices } from "../app/services";
import { shareImage, usePageMeta } from "../app/page-meta";
import { Icon } from "../app/icons";
import { timeAgo } from "../library/files";
import {
  sweepOrphansOnce,
  INSTRUMENTS,
  LEVELS,
  RATING_MAX,
  communityKey,
  addedFromCommunityLabel,
  isFormerMember,
  formatRating,
  rankScore,
  type PublishedTool,
  type RatingSummary,
} from "../services/community";
import {
  asNewTool,
  showableImage,
  type ToolRecord,
  type ToolVersionRecord,
} from "../services/tools";
import { PublishPanel } from "./PublishPanel";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useTheme } from "../app/theme";
import { RatingBadge } from "./Ratings";
import { PAGE_ART } from "../library/site-meta";
import { classes } from "../app/classes";
import styles from "./CommunityPage.module.css";
import { useConfirm } from "../app/ConfirmDialog";
import { useDeleteTool } from "../tool/useDeleteTool";
import { SearchField } from "../library/SearchField";
import { useBlocking } from "./blocking";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  SketchCards,
} from "../ui";

const c = classes(styles);

type Sort = "new" | "top";

/** "Guitar · beginner": who a tool is for, when its publisher said. */
const fitOf = (tool: PublishedTool) =>
  [tool.instrument, tool.level]
    .filter(Boolean)
    .map((s, i) => (i === 0 ? s!.charAt(0).toUpperCase() + s!.slice(1) : s))
    .join(" · ");

/** Tools other musicians published: search, filter, sort; add one to your library; publish your own. */
export function CommunityPage() {
  const { confirm, dialog } = useConfirm();
  const { community, user, tools: myTools } = useServices();
  const navigate = useNavigate();
  // People you blocked: their tools aren't listed (blocking.tsx).
  const { isBlocked } = useBlocking();
  const [removing, setRemoving] = useState<string | null>(null);
  const [unpublishError, setUnpublishError] = useState("");
  const [tools, setTools] = useState<PublishedTool[] | null>(null);
  const [error, setError] = useState("");
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  const [reload, setReload] = useState(0);
  // Ids of the tools in your library, so a card of yours can offer Delete when its original is there.
  const [libraryIds, setLibraryIds] = useState<Set<string>>(new Set());
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  useEffect(() => {
    let live = true;
    void myTools
      .list()
      .then((list) => live && setLibraryIds(new Set(list.map((t) => t.id))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [myTools, reload]);

  /** Delete one of your tools (it goes to Recently deleted), which also takes it out of the community. */
  async function deleteOriginal(tool: PublishedTool) {
    if (!(await deleteTool({ id: tool.toolId, title: tool.title }))) return;
    setTools((list) => list?.filter((t) => t.id !== tool.id) ?? null);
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
  const setSearch = (value: string) => setParam("q", value);
  const setCategory = (value: string) => setParam("category", value);
  const setSort = (value: Sort) =>
    setParam("sort", value === "new" ? "" : value);
  usePageMeta(
    "Community tools | Practice Lab",
    "Practice tools other musicians built and shared, rated out of 10.",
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
        setTools(
          (list) => list?.filter((t) => !swept.current.has(t.id)) ?? null,
        );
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
    community
      .list()
      .then((all) => {
        const list = all.filter((tool) => !swept.current.has(tool.id));
        if (!live) return;
        setTools(list);
        for (const tool of list) {
          void community
            .summary(communityKey(tool.id))
            .then(
              (summary) =>
                live &&
                setRatings((current) => ({ ...current, [tool.id]: summary })),
            )
            .catch(() => {});
        }
      })
      .catch((e: unknown) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [community, reload]);

  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (tools ?? [])
      .filter((tool) => !isBlocked(tool.ownerId))
      .filter((tool) => {
        if (category && tool.category !== category) return false;
        // A tool tagged for no instrument or level suits any; one tagged differently doesn't.
        if (instrument && tool.instrument && tool.instrument !== instrument)
          return false;
        if (level && tool.level && tool.level !== level) return false;
        const haystack =
          `${tool.title} ${tool.description} ${tool.ownerName} ${tool.category} ${tool.instrument ?? ""} ${tool.level ?? ""}`.toLowerCase();
        return words.every((word) => haystack.includes(word));
      })
      .filter((tool, _, all) => {
        // The same person publishing a tool again under the same title shows once: their latest.
        // Former members' tools are each kept: they may be different people.
        const same = (entry: typeof tool) =>
          isFormerMember(entry)
            ? entry.id
            : `${entry.ownerId}\u0000${entry.title.trim().toLowerCase()}`;
        const key = same(tool);
        return !all.some(
          (other) =>
            other !== tool &&
            same(other) === key &&
            other.updatedAt > tool.updatedAt,
        );
      });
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

  /** Take one of your own tools out of the community. */
  async function unpublish(tool: PublishedTool) {
    if (
      !(await confirm({
        title: `Take "${tool.title}" out of the community?`,
        body: <p>Ratings stay attached in case you publish it again.</p>,
        action: "Unpublish",
      }))
    )
      return;
    setRemoving(tool.id);
    setUnpublishError("");
    try {
      await community.unpublish(tool.id);
      setTools((list) => list?.filter((t) => t.id !== tool.id) ?? null);
    } catch (e) {
      setUnpublishError(
        `Couldn't unpublish "${tool.title}": ${(e as Error).message}`,
      );
    } finally {
      setRemoving(null);
    }
  }

  /** A copy of someone else's tool, to change as you like. */
  async function addToLibrary(entry: PublishedTool) {
    const { record } = await myTools.addVersion({
      tool: asNewTool(entry.tool),
      label: addedFromCommunityLabel(entry),
      kind: "copied",
      basedOn: entry.id,
    });
    navigate(`/t/${record.id}`);
  }

  const mine = (tools ?? []).filter((tool) => tool.ownerId === user.id);
  const filtered = Boolean(search || category || instrument || level);

  return (
    <main className={c("page community")}>
      {dialog}
      {deleteDialog}
      <PageHeader
        className={c("intro")}
        eyebrow="Community"
        title="Practice tools other musicians built and shared."
        titleId="community-title"
        lede={
          <>
            Open one and practice, or add a copy to your library.
            {community.scope === "device" &&
              " Accounts aren't set up here, so this catalog lives on this device."}
          </>
        }
        // The app runs Community tools; publishing stays on the website (its check sends the tool to AI).
        actions={
          !IS_NATIVE && (
            <ButtonLink
              href="#publish"
              size="lg"
              className={c("publish-link")}
              icon={<Icon name="upload" size={18} />}
            >
              Publish one of your tools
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
          label="Search community tools"
          hideLabel
          landmark={false}
          size="lg"
          className={c("finder-search")}
          placeholder="Search: intervals, swing, bass clef…"
          value={search}
          data-testid="community-search"
          onChange={setSearch}
        />
        <div className={c("finder-filters")}>
          <Field label="Category">
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {/* Category and search cover most visits; the rest fold away until wanted (open when one is set). */}
        <details
          className={c("more-filters")}
          open={Boolean(instrument || level || sort !== "new") || undefined}
        >
          <summary>More filters</summary>
          <div className={c("finder-filters")}>
            <Field label="Instrument">
              <select
                value={instrument}
                data-testid="community-instrument"
                onChange={(event) => setParam("instrument", event.target.value)}
              >
                <option value="">Any instrument</option>
                {INSTRUMENTS.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Level">
              <select
                value={level}
                data-testid="community-level"
                onChange={(event) => setParam("level", event.target.value)}
              >
                <option value="">Any level</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Sort">
              <select
                value={sort}
                data-testid="community-sort"
                onChange={(event) => setSort(event.target.value as Sort)}
              >
                <option value="new">Newest</option>
                <option value="top">Top rated</option>
              </select>
            </Field>
          </div>
        </details>
      </Card>

      {error && (
        <p className={c("error")} role="alert">
          Couldn't load the community: {error}
        </p>
      )}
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
            Loading…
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
            "No tools here yet. Check back soon."
          ) : (
            <>
              Nobody has published a tool yet. Open one of{" "}
              <Link to="/">your tools</Link> and choose{" "}
              <strong>Publish to community</strong> to be the first.
            </>
          )}
        </EmptyState>
      ) : shown.length === 0 && tools ? (
        <EmptyState>No tools match.</EmptyState>
      ) : (
        <div className={c("results")}>
          <p className={c("count")}>
            {shown.length} {shown.length === 1 ? "tool" : "tools"}
            {filtered ? " match" : ""} ·{" "}
            {sort === "top" ? "top rated first" : "newest first"}
          </p>
          <ul className={c("grid")} data-testid="community-list">
            {shown.map((tool) => (
              <CommunityCard
                key={tool.id}
                tool={tool}
                summary={ratings[tool.id]}
                mine={tool.ownerId === user.id}
                removing={removing === tool.id}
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
  summary,
  mine,
  removing,
  onAdd,
  onUnpublish,
  onDelete,
}: {
  tool: PublishedTool;
  summary: RatingSummary | undefined;
  mine: boolean;
  removing: boolean;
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
      {showableImage(tool.image) && (
        <Link
          to={`/community/${tool.id}`}
          className={c("picture")}
          tabIndex={-1}
          aria-hidden="true"
        >
          <img
            src={tool.image}
            alt=""
            width={800}
            height={420}
            loading="lazy"
            decoding="async"
            data-testid="community-picture"
          />
        </Link>
      )}
      <div className={c("tool-top")}>
        <div className={c("pills")}>
          <Badge>{tool.category}</Badge>
          {mine && <Badge tone="accent">Yours</Badge>}
        </div>
        <Score summary={summary} />
      </div>
      <div className={c("tool-text")}>
        <h3>
          <Link to={`/community/${tool.id}`}>{tool.title}</Link>
        </h3>
        <p>{tool.description}</p>
      </div>
      {fit && <p className={c("fit")}>{fit}</p>}
      <p className={c("byline")}>
        by {mine ? "you" : tool.ownerName} · v{tool.version} ·{" "}
        {timeAgo(tool.updatedAt)}
      </p>
      <div className={c("tool-actions")}>
        <ButtonLink
          to={`/community/${tool.id}`}
          variant="primary"
          aria-label={`Open ${tool.title}`}
          icon={<Icon name="play" size={14} />}
        >
          Open
        </ButtonLink>
        {mine ? (
          <>
            {!IS_NATIVE && (
              <ButtonLink to={`/t/${tool.toolId}/edit`}>
                Edit your original
              </ButtonLink>
            )}
            {/* Their own row: Unpublish at the left edge, Delete at the right. */}
            <div className={c("owner-links")}>
              <Button
                variant="link"
                className={c("danger")}
                data-testid="card-unpublish"
                disabled={removing}
                onClick={onUnpublish}
              >
                {removing ? "Unpublishing…" : "Unpublish"}
              </Button>
              {onDelete && (
                <Button
                  variant="link"
                  className={c("danger")}
                  data-testid="card-delete"
                  disabled={removing}
                  onClick={onDelete}
                >
                  Delete
                </Button>
              )}
            </div>
          </>
        ) : (
          <Button
            data-testid="card-add"
            icon={<Icon name="plus" size={16} />}
            onClick={onAdd}
          >
            Add to my library
          </Button>
        )}
      </div>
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
      aria-label={`Rated ${formatRating(summary.average)} out of ${RATING_MAX} by ${summary.count} ${summary.count === 1 ? "person" : "people"}`}
    >
      <span className={c("score-value")}>
        {formatRating(summary.average)}
        <span>/{RATING_MAX}</span>
      </span>
      <span className={c("score-count")}>
        {summary.count} {summary.count === 1 ? "rating" : "ratings"}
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
  mine: PublishedTool[];
  ratings: Record<string, RatingSummary>;
  removing: string | null;
  onUnpublish: (tool: PublishedTool) => void;
  onPublished: () => void;
}) {
  const { community, user, auth, tools, progress } = useServices();
  const { theme } = useTheme();
  const [records, setRecords] = useState<ToolRecord[] | null>(null);
  const [picked, setPicked] = useState("");
  const [version, setVersion] = useState<ToolVersionRecord | null>(null);
  const [copied, setCopied] = useState("");
  const canWrite = community.canWrite(user);

  useEffect(() => {
    let live = true;
    void tools
      .list()
      .then((list) => live && setRecords(list))
      .catch(() => live && setRecords([]));
    return () => {
      live = false;
    };
  }, [tools]);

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
    void tools.current(picked).then((v) => live && setVersion(v ?? null));
    return () => {
      live = false;
    };
  }, [tools, picked]);

  async function copyLink(tool: PublishedTool) {
    try {
      await navigator.clipboard.writeText(siteUrl(`/community/${tool.id}`));
      setCopied(tool.id);
    } catch {
      setCopied("");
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
        <h2 id="publish-title">Your published tools</h2>
        <p>
          Share a version of a tool you built. You can update it or take it down
          any time.
        </p>
      </div>

      {!canWrite ? (
        <Notice
          action={
            auth.canSignIn && (
              <Button onClick={() => void auth.signIn().catch(() => {})}>
                Sign in
              </Button>
            )
          }
        >
          Sign in to publish a version of a tool you built.
        </Notice>
      ) : (
        <div className={c("published-body")}>
          {mine.length > 0 && (
            <ul className={c("published-list")}>
              {mine.map((tool) => {
                const record = records?.find((r) => r.id === tool.toolId);
                const newer =
                  record && record.versionCount > tool.version
                    ? record.versionCount
                    : null;
                return (
                  <Card as="li" pad="sm" key={tool.id}>
                    <div className={c("published-top")}>
                      <div>
                        <strong>{tool.title}</strong>
                        <span className={c("byline")}>
                          Version {tool.version}
                          {ratings[tool.id]?.count ? (
                            <>
                              {" · "}
                              <RatingBadge summary={ratings[tool.id]} />
                            </>
                          ) : null}
                        </span>
                      </div>
                      <Badge tone="good">Published</Badge>
                    </div>
                    {newer && (
                      <Notice>
                        Your library has a newer version, v{newer}.
                      </Notice>
                    )}
                    <div className={c("published-actions")}>
                      {newer && (
                        <ButtonLink
                          to={`/t/${tool.toolId}`}
                          variant="primary"
                          size="sm"
                        >
                          Publish v{newer} from its page
                        </ButtonLink>
                      )}
                      <Button size="sm" onClick={() => void copyLink(tool)}>
                        {copied === tool.id ? "Link copied" : "Copy link"}
                      </Button>
                      <ButtonLink to={`/community/${tool.id}`} size="sm">
                        View in community
                      </ButtonLink>
                      <Button
                        variant="link"
                        className={c("danger to-end")}
                        disabled={removing === tool.id}
                        onClick={() => onUnpublish(tool)}
                      >
                        {removing === tool.id ? "Unpublishing…" : "Unpublish"}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </ul>
          )}

          <div className={c("publish-new")}>
            <h3>Publish a tool</h3>
            {records === null ? (
              <LoadingStatus>Loading your tools…</LoadingStatus>
            ) : unpublished.length === 0 ? (
              <p className={c("muted small")}>
                {records.length === 0 ? (
                  <>
                    Build or customize a tool in your{" "}
                    <Link to="/">library</Link> first, then publish it here.
                  </>
                ) : (
                  "Every tool of yours is published."
                )}
              </p>
            ) : (
              <>
                <Field label="Tool">
                  <select
                    value={picked}
                    data-testid="publish-pick"
                    onChange={(event) => setPicked(event.target.value)}
                  >
                    <option value="">Choose one of your tools…</option>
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
                      Preview{" "}
                      <span className={c("muted small")}>
                        · version {version.number}, as others will see it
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
