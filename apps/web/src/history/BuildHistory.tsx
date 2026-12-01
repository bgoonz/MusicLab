import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { timeAgo } from "../library/files";
import { clearFinished, listBuilds, onBackgroundFinish, onBuildsChange, removeBuild, type BuildEntry } from "../services/build-history";
import { classes } from "../app/classes";

const c = classes();

const STATUS: Record<BuildEntry["status"], string> = { running: "Building…", done: "Saved", failed: "Failed", cancelled: "Cancelled" };
const MODE: Record<BuildEntry["mode"], string> = { create: "Build", refine: "Change", repair: "Fix" };

function useBuilds() {
  const { user } = useServices();
  const [entries, setEntries] = useState(() => listBuilds(user.id));
  useEffect(() => {
    setEntries(listBuilds(user.id));
    return onBuildsChange(user.id, () => setEntries(listBuilds(user.id)));
  }, [user.id]);
  return { entries, owner: user.id };
}

/** /history: AI builds on this device, with their results, and their prompts to reuse. */
export function BuildHistoryPage() {
  usePageMeta("Build history | Practice Lab", "", { index: false });
  const { entries, owner } = useBuilds();
  const navigate = useNavigate();

  return (
    <main className={c("page narrow")}>
      <p className={c("crumbs")}><Link to="/new">Workshop</Link></p>
      <h1>Build history</h1>
      <p className={c("muted small")}>
        Your AI builds, changes and fixes on this device. Builds keep going if you leave the Workshop. Removing an entry doesn't
        delete the tool it made.
      </p>
      {entries.length === 0 ? <p className={c("muted")}>Nothing yet. <Link to="/new">Build a tool</Link>.</p> : (
        <>
          <ul className={c("history-list")} data-testid="build-history" style={{ listStyle: "none", padding: 0, display: "grid", gap: 10 }}>
            {entries.map((entry) => (
              <li key={entry.id} className={c("banner")} style={{ display: "grid", gap: 4 }}>
                <div className={c("row spread")}>
                  <strong>{entry.title ?? (entry.prompt ? `${MODE[entry.mode]}: ${entry.prompt.slice(0, 80)}${entry.prompt.length > 80 ? "…" : ""}` : MODE[entry.mode])}</strong>
                  <span className={c(`small ${entry.status === "failed" ? "error" : "muted"}`)}>{STATUS[entry.status]} · {timeAgo(entry.finishedAt ?? entry.startedAt)}</span>
                </div>
                {entry.prompt && entry.title && <span className={c("muted small")}>{MODE[entry.mode]}: {entry.prompt}</span>}
                {entry.error && <span className={c("small error")}>{entry.error}</span>}
                <span className={c("muted small")}>{entry.model}</span>
                <div className={c("row")}>
                  {entry.toolId && <Link to={`/t/${entry.toolId}`} className={c("button small-button")}>Open the tool</Link>}
                  {entry.prompt && entry.mode === "create" && (
                    <button type="button" className={c("small-button")} onClick={() => navigate("/new", { state: { prompt: entry.prompt } })}>
                      {entry.status === "done" ? "Use this prompt again" : "Try again"}
                    </button>
                  )}
                  {entry.prompt && entry.mode === "refine" && entry.status !== "done" && entry.baseToolId && (
                    <button type="button" className={c("small-button")} onClick={() => navigate(`/t/${entry.baseToolId}/edit`, { state: { prompt: entry.prompt } })}>Try the change again</button>
                  )}
                  {entry.status !== "running" && <button type="button" className={c("small-button link")} onClick={() => removeBuild(owner, entry.id)}>Remove</button>}
                </div>
              </li>
            ))}
          </ul>
          <p><button type="button" className={c("link")} onClick={() => clearFinished(owner)}>Clear finished builds</button></p>
        </>
      )}
    </main>
  );
}

/** A notice on any page when a build finishes while the Workshop isn't open. */
export function BuildNotice() {
  const [entry, setEntry] = useState<BuildEntry | null>(null);
  useEffect(() => onBackgroundFinish(setEntry), []);
  useEffect(() => {
    if (!entry) return;
    const timer = setTimeout(() => setEntry(null), 15_000);
    return () => clearTimeout(timer);
  }, [entry]);
  if (!entry || entry.status === "cancelled") return null;
  return (
    <div className="toast" role="status" data-testid="build-notice" style={{ position: "fixed", right: 16, bottom: 16, zIndex: 50, display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", borderRadius: 12, background: "var(--surface)", border: "1px solid var(--line)", boxShadow: "0 8px 24px rgb(0 0 0 / 0.15)" }}>
      {entry.status === "done" ? (
        <>
          <span>Your tool <strong>{entry.title ?? "is ready"}</strong> is ready.</span>
          {entry.toolId && <Link to={`/t/${entry.toolId}`} onClick={() => setEntry(null)}>Open</Link>}
        </>
      ) : (
        <>
          <span>A build failed{entry.error ? `: ${entry.error}` : "."}</span>
          <Link to="/history" onClick={() => setEntry(null)}>Build history</Link>
        </>
      )}
      <button type="button" className="link" aria-label="Dismiss" onClick={() => setEntry(null)}>✕</button>
    </div>
  );
}
