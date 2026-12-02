import { useEffect, useState } from "react";
import { Link } from "react-router";
import { onBackgroundFinish, type BuildEntry } from "../services/build-history";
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
          <Link to="/new" onClick={() => setEntry(null)}>Try again</Link>
        </>
      )}
      <button type="button" className="link" aria-label="Dismiss" onClick={() => setEntry(null)}>✕</button>
    </div>
  );
}
