import { CATEGORIES } from "@practice-lab/protocol";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { timeAgo } from "../library/files";
import { INSTRUMENTS, LEVELS, communityKey, rankScore, type PublishedTool, type RatingSummary } from "../services/community";
import { RatingBadge } from "./Ratings";
import { classes } from "../app/classes";
import styles from "./CommunityPage.module.css";

const c = classes(styles);

type Sort = "new" | "top";


/** Tools other musicians published: search, filter by category, sort by newest or rating. */
export function CommunityPage() {
  const { community, user } = useServices();
  const [removing, setRemoving] = useState<string | null>(null);
  const [unpublishError, setUnpublishError] = useState("");
  const [tools, setTools] = useState<PublishedTool[] | null>(null);
  const [error, setError] = useState("");
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  // Search, category and sort live in the address, so coming back to the list keeps them.
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const instrument = params.get("instrument") ?? "";
  const level = params.get("level") ?? "";
  const sort: Sort = params.get("sort") === "top" ? "top" : "new";
  const setParam = (name: string, value: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value) next.set(name, value);
    else next.delete(name);
    return next;
  }, { replace: true });
  const setSearch = (value: string) => setParam("q", value);
  const setCategory = (value: string) => setParam("category", value);
  const setSort = (value: Sort) => setParam("sort", value === "new" ? "" : value);
  usePageMeta("Community tools | Practice Lab", "Practice tools other musicians built and shared, rated out of 10.");

  useEffect(() => {
    let live = true;
    setTools(null);
    community.list().then((list) => {
      if (!live) return;
      setTools(list);
      for (const tool of list) {
        void community.summary(communityKey(tool.id)).then((summary) => live && setRatings((current) => ({ ...current, [tool.id]: summary }))).catch(() => {});
      }
    }).catch((e: unknown) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [community]);

  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (tools ?? []).filter((tool) => {
      if (category && tool.category !== category) return false;
      // A tool tagged for no instrument or level suits any; one tagged differently doesn't.
      if (instrument && tool.instrument && tool.instrument !== instrument) return false;
      if (level && tool.level && tool.level !== level) return false;
      const haystack = `${tool.title} ${tool.description} ${tool.ownerName} ${tool.category} ${tool.instrument ?? ""} ${tool.level ?? ""}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
    if (sort === "top") {
      const score = (id: string) => rankScore(ratings[id]);
      return [...matches].sort((a, b) => score(b.id) - score(a.id) || (ratings[b.id]?.count ?? 0) - (ratings[a.id]?.count ?? 0));
    }
    return matches;
  }, [tools, search, category, instrument, level, sort, ratings]);

  /** Take one of your own tools out of the community, from its card. */
  async function unpublish(tool: PublishedTool) {
    if (!window.confirm(`Take "${tool.title}" out of the community? Ratings stay attached in case you publish it again.`)) return;
    setRemoving(tool.id);
    setUnpublishError("");
    try {
      await community.unpublish(tool.id);
      setTools((list) => list?.filter((t) => t.id !== tool.id) ?? null);
    } catch (e) {
      setUnpublishError(`Couldn't unpublish "${tool.title}": ${(e as Error).message}`);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <main className={c("page community")}>
      <div>
        <h1>Community</h1>
        <p className={c("muted")}>
          Practice tools other musicians built and shared. Open one to practice with it, rate it out of 10, or add it to
          your library to make it your own.
          {community.scope === "device" && " Accounts aren't set up here, so this catalog lives on this device."}
        </p>
      </div>

      <div className={c("community-filters")}>
        <input type="search" aria-label="Search community tools" placeholder="Search: intervals, swing, bass clef…" value={search} data-testid="community-search"
          onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Instrument" value={instrument} data-testid="community-instrument" onChange={(event) => setParam("instrument", event.target.value)}>
          <option value="">Any instrument</option>
          {INSTRUMENTS.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
        <select aria-label="Level" value={level} data-testid="community-level" onChange={(event) => setParam("level", event.target.value)}>
          <option value="">Any level</option>
          {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <select aria-label="Sort" value={sort} data-testid="community-sort" onChange={(event) => setSort(event.target.value as Sort)}>
          <option value="new">Newest</option>
          <option value="top">Top rated</option>
        </select>
      </div>

      {error && <p className={c("error")} role="alert">Couldn't load the community: {error}</p>}
      {unpublishError && <p className={c("error")} role="alert">{unpublishError}</p>}
      {tools === null && !error ? (
        <p className={c("muted")}>Loading…</p>
      ) : tools?.length === 0 ? (
        <div className={c("empty-shelf muted")}>
          <p>Nobody has published a tool yet. Open one of <Link to="/">your tools</Link> and choose <strong>Publish to community</strong> to be the first.</p>
        </div>
      ) : shown.length === 0 && tools ? (
        <p className={c("muted")}>No tools match.</p>
      ) : (
        <div className={c("cards")} data-testid="community-list">
          {shown.map((tool) => {
            const mine = tool.ownerId === user.id;
            return (
              <div key={tool.id} className={c("card community-card")} data-testid="community-card">
                <Link to={`/community/${tool.id}`} className={c("community-card-link")}>
                  <span className={c("card-category")}>{tool.category}</span>
                  <strong>{tool.title}</strong>
                  <span className={c("card-description")}>{tool.description}</span>
                  <span className={c("card-meta row spread")}>
                    <RatingBadge summary={ratings[tool.id]} />
                    <span>by {mine ? "you" : tool.ownerName} · v{tool.version} · {timeAgo(tool.updatedAt)}</span>
                  </span>
                </Link>
                {mine && (
                  <div className={c("community-card-actions")}>
                    <span className={c("muted small")}>Yours</span>
                    <button type="button" className={c("small-button danger")} data-testid="card-unpublish" disabled={removing === tool.id} onClick={() => void unpublish(tool)}>
                      {removing === tool.id ? "Unpublishing…" : "Unpublish"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
