import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { classes } from "../app/classes";
import { usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { lastOpened } from "../services/recent";
import type { ToolRecord } from "../services/tools";
import { matchesQuery } from "./TemplatesPage";
import { TEMPLATES } from "./templates";
import { byNewest, toolSource } from "./shelf";
import { ToolCard } from "./ToolCard";
import styles from "./YourToolsPage.module.css";

const c = classes(styles);

const TEMPLATE_IDS = new Set(TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])));

/** Every tool you've made, newest first. The Library shows a short preview of this list. */
export function YourToolsPage() {
  usePageMeta("Your tools | Practice Lab", "Every practice tool you've built, customized or imported.", { index: false });
  const { tools, user } = useServices();
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [query, setQuery] = useState("");
  const opened = useMemo(() => lastOpened(user.id), [user.id]);

  useEffect(() => {
    let active = true;
    setMine(null);
    void tools.list().then((list) => { if (active) setMine(list); });
    return () => { active = false; };
  }, [tools]);

  const shown = (mine ?? []).filter((tool) => matchesQuery(query, tool.title, tool.description, tool.category)).sort(byNewest);

  return (
    <main className={c("page tools-page")}>
      <div className={c("head")}>
        <div className={c("intro")}>
          <p className="crumbs"><Link to="/">Library</Link> / Your tools</p>
          <h1>Your tools</h1>
          <p className={c("lede")}>
            Every tool you've built, customized or imported, newest first.
            {mine !== null && <span className={c("count")}> {mine.length} {mine.length === 1 ? "tool" : "tools"}.</span>}
          </p>
        </div>
        <div className={c("search")} role="search">
          <label htmlFor="tools-search">Search your tools</label>
          <svg className={c("search-icon")} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
          </svg>
          <input id="tools-search" type="search" data-testid="tools-search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Metronome, ear training, theory…" />
        </div>
      </div>

      {mine === null ? <p className="muted" role="status">Loading your tools…</p> : mine.length === 0 ? (
        <p className={c("empty")}>Tools you build, customize or import are saved here, with every version.</p>
      ) : shown.length === 0 ? (
        <p className={c("empty")}>None of your tools match “{query}”.</p>
      ) : (
        <div className={c("tool-list")} data-testid="all-tools">
          {shown.map((tool) => (
            <ToolCard key={tool.id} tool={tool} source={toolSource(tool.basedOn, TEMPLATE_IDS)} lastPracticed={opened.get(`/t/${tool.id}`)} />
          ))}
        </div>
      )}
    </main>
  );
}
