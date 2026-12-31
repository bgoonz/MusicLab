import { Sentence } from "../../app/text/RichText";
import { t, tn } from "../../i18n";
import { LoadingStatus } from "../../ui/LoadingStatus";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ToolFileError, type Tool } from "@practice-lab/protocol";
import { Icon } from "../../app/frame/icons";
import { classes } from "../../app/interaction/classes";
import { usePageMeta } from "../../app/page-meta";
import { MoveBanner } from "../../app/account/move-to-account";
import { useServices } from "../../app/services";
import { IS_NATIVE } from "../../platform";
import { lastOpened } from "../../services/tools/recent";
import { useLastPracticed } from "./useLastPracticed";
import { sweepOrphansOnce } from "../../services/community/community";
import type { ToolRecord } from "../../services/tools/tools";
import {
  askImport,
  downloadAllTools,
  importToolFile,
  whyFileFailed,
} from "../export/files";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { matchesQuery } from "../templates/TemplatesPage";
import { TEMPLATE_IDS } from "../templates/templates";
import { byNewest, toolSource } from "../shelf";
import { ToolCard, ToolGrid } from "../ToolCard";
import { RecentlyDeleted } from "./RecentlyDeleted";
import { onToolRestored } from "../../tool/tool-events";
import { onToolCollected } from "../../workshop/build/tool-collected";
import { Button, ButtonLink, EmptyState, PageHeader, Section } from "../../ui";
import { emptyArt } from "../../art/scenes";
import { HomeContinue, HomeRoutines } from "../home/HomeSections";
import { useContinueItems } from "../home/useContinueItems";
import { YourSetups } from "../home/YourSetups";
import { SearchField } from "../SearchField";
import { LoadFailed, pageRead } from "../../app/load";
import styles from "./YourToolsPage.module.css";
import { toolsScene } from "../../art/pages";
import { FromMyFiles } from "../../files/opening/pick";

/** What Import tool file opens: a tool saved as one page. */
const TOOL_FILE_ACCEPT = ".html,text/html";

const c = classes(styles);

/**
 * Everything of yours: what you used last, your routines, every tool you've made (newest first) and your
 * setups. The website's home leads here from the sidebar (Bryan, 19 December); the app's home shows a preview.
 */
export function YourToolsPage() {
  usePageMeta(
    t("Your tools | Practice Lab"),
    IS_NATIVE
      ? t("Every practice tool in your account.")
      : t("Every practice tool you've built, customized or imported."),
    { index: false },
  );
  const navigate = useNavigate();
  const { tools, user, community } = useServices();
  const { choose, dialog } = useConfirm();
  // Your community entries whose tool is gone leave the community (once per app load).
  useEffect(() => {
    void sweepOrphansOnce(community, user, tools).catch(() => {});
  }, [community, user, tools]);
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [mineError, setMineError] = useState<unknown>(null);
  const [mineAttempt, setMineAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const exportLock = useRef(false);
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  const practiced = useLastPracticed();
  const continueItems = useContinueItems(mine);
  // Bumped when a tool is deleted here, so Recently deleted lists it.
  const [deletedVersion, setDeletedVersion] = useState(0);
  // Bumped when what was on this device moved into the account, so every list here is read again.
  const [moved, setMoved] = useState(0);

  // Undo on a deleted tool's message puts it back: read the list again (and Recently deleted).
  useEffect(
    () =>
      onToolRestored(() => {
        setMineAttempt((n) => n + 1);
        setDeletedVersion((n) => n + 1);
      }),
    [],
  );

  useEffect(() => {
    let active = true;
    setMine(null);
    setMineError(null);
    pageRead(() => tools.list()).then(
      (list) => active && setMine(list),
      (e: unknown) => active && setMineError(e ?? new Error("No answer")),
    );
    return () => {
      active = false;
    };
  }, [tools, mineAttempt]);

  // A build whose page was closed was just saved: list its tool, without the list going away meanwhile.
  useEffect(() => {
    let active = true;
    const off = onToolCollected(
      () =>
        void tools.list().then(
          (list) => active && setMine(list),
          () => {},
        ),
    );
    return () => {
      active = false;
      off();
    };
  }, [tools]);

  const shown = (mine ?? [])
    .filter((tool) =>
      // The category as the card shows it, and in English.
      matchesQuery(
        query,
        tool.title,
        tool.description,
        tool.category,
        t(tool.category),
      ),
    )
    .sort(byNewest);

  async function onImport(file: File | undefined) {
    if (!file) return;
    setImportError("");
    try {
      const record = await importToolFile(
        file,
        tools,
        TEMPLATE_IDS,
        askImport(choose),
      );
      if (record) navigate(`/t/${record.id}`);
    } catch (error) {
      setImportError(
        error instanceof ToolFileError
          ? t("That isn't a valid tool file. {error}", {
              error: error.message,
            })
          : whyFileFailed(error),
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
        `${t("The export didn't finish.")} ${whyFileFailed(error)}`,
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
        ? t("{shown} of {total}", {
            shown: shown.length,
            total: mine.length,
          })
        : tn(mine.length, "{count} tool", "{count} tools");

  return (
    <main className={c("page tools-page")}>
      {dialog}
      <PageHeader
        glow="marigold"
        art={toolsScene}
        className={c("head")}
        crumbs={[{ label: t("Library"), to: "/" }, { label: t("Your tools") }]}
        title={t("Your tools")}
      />

      <MoveBanner
        onMoved={() => {
          setMineAttempt((n) => n + 1);
          setDeletedVersion((n) => n + 1);
          setMoved((n) => n + 1);
        }}
      />

      {/* The app's home has these two already. */}
      {!IS_NATIVE && <HomeContinue items={continueItems} />}
      {!IS_NATIVE && (
        <HomeRoutines key={`routines-${moved}`} myTools={mine ?? []} />
      )}

      <Section
        title={t("Tools")}
        headingId="tools-title"
        className={c("tools")}
        data-testid="your-tools-list"
      >
        {/* Search and import wait until there is a tool. An empty library is one line and one way in. */}
        {mine !== null && mine.length === 0 && IS_NATIVE ? null : (
          <div
            className={c("toolbar")}
            role="group"
            aria-label={t("Your tools")}
          >
            {mine?.length !== 0 && (
              <div className={c("toolbar-find")}>
                <SearchField
                  id="tools-search"
                  label={t("Search your tools")}
                  hideLabel
                  className={c("search")}
                  data-testid="tools-search"
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Search your tools")}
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
            )}
            <div className={c("toolbar-actions")}>
              {!IS_NATIVE && (
                <>
                  <Button
                    size="sm"
                    icon={<Icon name="download" size={16} />}
                    title={t(
                      "Open a tool file (.html) someone shared, or one you exported",
                    )}
                    onClick={() => fileInput.current?.click()}
                  >
                    {t("Import tool file")}
                  </Button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept={TOOL_FILE_ACCEPT}
                    hidden
                    data-testid="import-file"
                    onChange={(event) => void onImport(event.target.files?.[0])}
                  />
                  <FromMyFiles
                    accept={TOOL_FILE_ACCEPT}
                    testId="import-from-my-files"
                    onFile={(file) => void onImport(file)}
                  />
                  <ButtonLink
                    to="/new?code"
                    size="sm"
                    variant="ghost"
                    data-testid="write-code"
                    title={t("Start from code you wrote or pasted")}
                  >
                    {t("Paste code")}
                  </ButtonLink>
                </>
              )}
              {mine !== null && mine.length > 0 && (
                <Button
                  size="sm"
                  data-testid="export-all-tools"
                  disabled={exporting}
                  aria-busy={exporting}
                  title={
                    IS_NATIVE
                      ? t(
                          "One zip of every tool. Each file opens on its own in a browser.",
                        )
                      : t(
                          "One zip of every tool. Each file opens on its own, and you can import it again.",
                        )
                  }
                  onClick={() => void exportAll()}
                >
                  {exporting ? t("Exporting…") : t("Export all")}
                </Button>
              )}
            </div>
          </div>
        )}
        {(importError || exportError) && (
          <p className={c("error toolbar-error")} role="alert">
            {importError || exportError}
          </p>
        )}

        {mineError ? (
          <LoadFailed
            error={mineError}
            onRetry={() => setMineAttempt((n) => n + 1)}
            what={t("Your tools didn't load.")}
          />
        ) : mine === null ? (
          <LoadingStatus>{t("Loading your tools…")}</LoadingStatus>
        ) : mine.length === 0 ? (
          <EmptyState
            className={c("empty")}
            art={emptyArt}
            title={t("No tools yet")}
            action={
              <Link to="/templates" className="button primary">
                {t("Open a template")}
              </Link>
            }
          >
            {IS_NATIVE && t("Tools you save are kept here.")}
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState title={t("No matches")}>
            <Sentence
              text={t("None of your tools match “{query}”. {action}")}
              query={query}
              action={
                <button
                  type="button"
                  className={c("link-button")}
                  onClick={() => setQuery("")}
                >
                  {t("Clear the search")}
                </button>
              }
            />
          </EmptyState>
        ) : (
          <ToolGrid data-testid="all-tools">
            {shown.map((tool) => (
              <ToolCard
                key={tool.id}
                variant="card"
                tool={tool}
                source={toolSource(tool.basedOn, TEMPLATE_IDS)}
                lastPracticed={practiced.get(`tool:${tool.id}`)}
                lastOpened={opened.get(`/t/${tool.id}`)}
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
      </Section>

      {!IS_NATIVE && <YourSetups key={`setups-${moved}`} myTools={mine} />}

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
