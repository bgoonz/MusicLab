import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ToolFileError, type Tool } from "@practice-lab/protocol";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import { usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { IS_NATIVE } from "../platform";
import { lastOpened } from "../services/recent";
import { sweepOrphansOnce } from "../services/community";
import type { ToolRecord } from "../services/tools";
import { downloadAllTools, importToolFile } from "./files";
import { matchesQuery } from "./TemplatesPage";
import { REMOVED_TEMPLATES, TEMPLATES } from "./templates";
import { byNewest, toolSource } from "./shelf";
import { ToolCard, ToolGrid } from "./ToolCard";
import { RecentlyDeleted } from "./RecentlyDeleted";
import { Button, EmptyState, PageHeader } from "../ui";
import { SearchField } from "./SearchField";
import styles from "./YourToolsPage.module.css";

const c = classes(styles);

const TEMPLATE_IDS = new Set([
  ...TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])),
  ...REMOVED_TEMPLATES,
]);

/** Every tool you've made, newest first. The Library shows a short preview of this list. */
export function YourToolsPage() {
  usePageMeta(
    "Your tools | Practice Lab",
    IS_NATIVE
      ? "Every practice tool in your account."
      : "Every practice tool you've built, customized or imported.",
    { index: false },
  );
  const navigate = useNavigate();
  const { tools, user, community } = useServices();
  // Your community entries whose tool is gone leave the community (once per app load).
  useEffect(() => {
    void sweepOrphansOnce(community, user, tools).catch(() => {});
  }, [community, user, tools]);
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const exportLock = useRef(false);
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  // Bumped when a tool is deleted here, so Recently deleted lists it.
  const [deletedVersion, setDeletedVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setMine(null);
    void tools.list().then((list) => {
      if (active) setMine(list);
    });
    return () => {
      active = false;
    };
  }, [tools]);

  const shown = (mine ?? [])
    .filter((tool) =>
      matchesQuery(query, tool.title, tool.description, tool.category),
    )
    .sort(byNewest);

  async function onImport(file: File | undefined) {
    if (!file) return;
    setImportError("");
    try {
      const record = await importToolFile(file, tools, TEMPLATE_IDS);
      navigate(`/t/${record.id}`);
    } catch (error) {
      setImportError(
        error instanceof ToolFileError
          ? `That isn't a valid tool file. ${error.message}`
          : (error as Error).message,
      );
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
      setExportError(
        error instanceof Error ? error.message : "The export didn't finish.",
      );
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  }

  const count =
    mine === null
      ? null
      : query && shown.length !== mine.length
        ? `${shown.length} of ${mine.length}`
        : `${mine.length} ${mine.length === 1 ? "tool" : "tools"}`;

  return (
    <main className={c("page tools-page")}>
      <PageHeader
        className={c("head")}
        crumbs={[{ label: "Library", to: "/" }, { label: "Your tools" }]}
        title="Your tools"
        lede={
          IS_NATIVE
            ? "Every tool in your account, newest first."
            : "Every tool you've built, customized or imported, newest first."
        }
      />

      {/* One toolbar: search and count on the left, the file actions on the right. */}
      <div className={c("toolbar")} role="group" aria-label="Your tools">
        <div className={c("toolbar-find")}>
          <SearchField
            id="tools-search"
            label="Search your tools"
            hideLabel
            className={c("search")}
            data-testid="tools-search"
            value={query}
            onChange={setQuery}
            placeholder="Search your tools"
          />
          {count && (
            <span
              className={c("count")}
              aria-live="polite"
              data-testid="tools-count"
            >
              {count}
            </span>
          )}
        </div>
        <div className={c("toolbar-actions")}>
          {!IS_NATIVE && (
            <>
              <Button
                size="sm"
                icon={<Icon name="download" size={16} />}
                title="Open a tool file (.html) someone shared, or one you exported"
                onClick={() => fileInput.current?.click()}
              >
                Import tool file
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept=".html,text/html"
                hidden
                data-testid="import-file"
                onChange={(event) => void onImport(event.target.files?.[0])}
              />
            </>
          )}
          {mine !== null && mine.length > 0 && (
            <Button
              size="sm"
              data-testid="export-all-tools"
              disabled={exporting}
              aria-busy={exporting}
              title={`One zip of every tool. Each file opens on its own${IS_NATIVE ? " in a browser" : ", and you can import it again"}.`}
              onClick={() => void exportAll()}
            >
              {exporting ? "Exporting…" : "Export all"}
            </Button>
          )}
        </div>
      </div>
      {(importError || exportError) && (
        <p className={c("error toolbar-error")} role="alert">
          {importError || exportError}
        </p>
      )}

      {mine === null ? (
        <LoadingStatus>Loading your tools…</LoadingStatus>
      ) : mine.length === 0 ? (
        <EmptyState
          className={c("empty")}
          title="No tools yet"
          action={
            <div className={c("empty-actions")}>
              {!IS_NATIVE && (
                <Link to="/" className="button primary">
                  Build a tool
                </Link>
              )}
              <Link to="/templates" className="button">
                Browse templates
              </Link>
              {!IS_NATIVE && (
                <Button onClick={() => fileInput.current?.click()}>
                  Import a tool file
                </Button>
              )}
            </div>
          }
        >
          {IS_NATIVE
            ? "Tools you save are kept here."
            : "Tools you build, customize or import are kept here. Start from a template, describe one, or open a tool file."}
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState title="No matches">
          None of your tools match “{query}”.{" "}
          <button
            type="button"
            className={c("link-button")}
            onClick={() => setQuery("")}
          >
            Clear the search
          </button>
        </EmptyState>
      ) : (
        <ToolGrid data-testid="all-tools">
          {shown.map((tool) => (
            <ToolCard
              key={tool.id}
              variant="card"
              tool={tool}
              source={toolSource(tool.basedOn, TEMPLATE_IDS)}
              lastPracticed={opened.get(`/t/${tool.id}`)}
              onDeleted={() => {
                setMine(
                  (list) => list?.filter((t) => t.id !== tool.id) ?? null,
                );
                setDeletedVersion((n) => n + 1);
              }}
            />
          ))}
        </ToolGrid>
      )}

      <RecentlyDeleted
        version={deletedVersion}
        onRestored={(record) =>
          setMine((list) =>
            list ? [...list.filter((t) => t.id !== record.id), record] : list,
          )
        }
      />
    </main>
  );
}
