import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ToolFileError, type Tool } from "@practice-lab/protocol";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import { usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { IS_NATIVE } from "../platform";
import { lastOpened } from "../services/recent";
import type { ToolRecord } from "../services/tools";
import { downloadAllTools, importToolFile } from "./files";
import { matchesQuery } from "./TemplatesPage";
import { TEMPLATES } from "./templates";
import { byNewest, toolSource } from "./shelf";
import { ToolCard } from "./ToolCard";
import styles from "./YourToolsPage.module.css";

const c = classes(styles);

const TEMPLATE_IDS = new Set(TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])));

/** Every tool you've made, newest first. The Library shows a short preview of this list. */
export function YourToolsPage() {
  usePageMeta("Your tools | Practice Lab", IS_NATIVE ? "Every practice tool in your account." : "Every practice tool you've built, customized or imported.", { index: false });
  const navigate = useNavigate();
  const { tools, user } = useServices();
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const exportLock = useRef(false);
  const opened = useMemo(() => lastOpened(user.id), [user.id]);

  useEffect(() => {
    let active = true;
    setMine(null);
    void tools.list().then((list) => { if (active) setMine(list); });
    return () => { active = false; };
  }, [tools]);

  const shown = (mine ?? []).filter((tool) => matchesQuery(query, tool.title, tool.description, tool.category)).sort(byNewest);

  async function onImport(file: File | undefined) {
    if (!file) return;
    setImportError("");
    try {
      const record = await importToolFile(file, tools, TEMPLATE_IDS);
      navigate(`/t/${record.id}`);
    } catch (error) {
      setImportError(error instanceof ToolFileError ? `That isn't a valid tool file. ${error.message}` : (error as Error).message);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function exportAll() {
    const list = mine;
    if (!list?.length || exportLock.current) return;
    exportLock.current = true;
    setExporting(true);
    setExportError(null);
    try {
      const saved: { title: string; tool: Tool }[] = [];
      for (const record of list) {
        const version = await tools.current(record.id);
        if (version) saved.push({ title: record.title, tool: version.tool });
      }
      await downloadAllTools(saved);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "The export didn't finish.");
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  }

  return (
    <main className={c("page tools-page")}>
      <div className={c("head")}>
        <div className={c("intro")}>
          <p className="crumbs"><Link to="/">Library</Link> / Your tools</p>
          <h1>Your tools</h1>
          <p className={c("lede")}>
            {IS_NATIVE ? "Every tool in your account, newest first." : "Every tool you've built, customized or imported, newest first."}
            {mine !== null && <span className={c("count")}> {mine.length} {mine.length === 1 ? "tool" : "tools"}.</span>}
          </p>
          {!IS_NATIVE && (
            <div className={c("actions")}>
              <button type="button" className="row" onClick={() => fileInput.current?.click()}>
                <Icon name="download" size={16} /> Import tool file
              </button>
              <input ref={fileInput} type="file" accept=".html,text/html" hidden data-testid="import-file" onChange={(event) => void onImport(event.target.files?.[0])} />
              {importError && <p className="error" role="alert">{importError}</p>}
            </div>
          )}
          {mine !== null && mine.length > 0 && (
            <div className={c("actions")}>
              <button type="button" data-testid="export-all-tools" disabled={exporting} aria-busy={exporting} onClick={() => void exportAll()}>
                {exporting ? "Exporting…" : "Export all"}
              </button>
              <p className={c("hint")}>One zip of every tool. Each file opens on its own{IS_NATIVE ? " in a browser" : ", and you can import it again"}.</p>
              {exportError && <p className="error" role="alert">{exportError}</p>}
            </div>
          )}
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
        <p className={c("empty")}>{IS_NATIVE ? "Tools you save are kept here, with every version." : "Tools you build, customize or import are saved here, with every version."}</p>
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
