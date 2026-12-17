import type { Excerpt, Tool } from "@practice-lab/protocol";
import { IS_NATIVE, siteUrl } from "../platform";
import { useAiOff } from "../app/settings";
import { usePassageSlot } from "../excerpts/passage-slot";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { BuildingElsewhereNotice } from "../app/BuildingElsewhereNotice";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { downloadTool, timeAgo } from "../library/files";
import { loadTemplate, loadedTemplate } from "../library/templates";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useThumbnailCapture } from "./useThumbnailCapture";
import type { ToolRecord, ToolVersionRecord } from "../services/tools";
import { PublishPanel } from "../community/PublishPanel";
import { Ratings } from "../community/Ratings";
import { templateKey } from "../services/community";
import { firstPracticeStep, PRACTICE_PAGES } from "../library/seo";
import { ToolIntro } from "./ToolIntro";
import { PermissionBadges } from "./PermissionBadges";
import { useCountOpened } from "./useCountOpened";
import { useFreePlay } from "./use-free-play";
import { usePageMeta } from "../app/page-meta";
import { rememberOpened } from "../services/recent";
import { useDeleteTool } from "./useDeleteTool";
import { Button, ButtonLink, PageHeader } from "../ui";
import { useSettingsLink } from "./SettingsLink";
import { templateOpener } from "./open-template";
import { TemplateUpdateBar } from "./TemplateUpdateBar";
import { ToolAbout } from "./ToolAbout";
import { AccuracyLink } from "../accuracy/AccuracyLink";
import { t } from "../i18n";
import { Text } from "../app/RichText";
import {
  NotFoundPage,
  PageLoadFailed,
  PageLoading,
  pageRead,
  useSlow,
} from "../app/load";
import { ActionError, useAction } from "../app/action";

type Loaded =
  | { kind: "loading" }
  | { kind: "failed"; error: unknown }
  | { kind: "missing" }
  /** One of yours in Recently deleted. */
  | { kind: "deleted"; record: ToolRecord }
  | { kind: "template"; tool: Tool; file: string }
  | {
      kind: "saved";
      tool: Tool;
      record: ToolRecord;
      version: ToolVersionRecord;
    };

/** Run a tool full size: one of yours (/t/:id) or a template (/templates/:file). */
export function ToolPage() {
  const { deleteTool, dialog } = useDeleteTool();
  const aiOff = useAiOff();
  usePageMeta(t("Tool | Practice Lab"), t("A practice tool in your library."), {
    index: false,
  });
  const { id, file } = useParams();
  const { tools, progress, analytics, user } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  // Bumped to load the tool again (Retry, or after restoring it from Recently deleted).
  const [reload, setReload] = useState(0);
  const retry = () => setReload((n) => n + 1);
  const restoring = useAction();
  const [loaded, setLoaded] = useState<Loaded>(() => {
    // A template preloaded with the page (main.tsx) draws straight away.
    const ready = file ? loadedTemplate(file) : undefined;
    return file && ready
      ? { kind: "template", tool: ready, file }
      : { kind: "loading" };
  });
  const slow = useSlow(loaded.kind === "loading", `${id}:${file}:${reload}`);
  // For tools that use a passage of music: undefined until the picker knows which one.
  const [excerpt, setExcerpt] = useState<Excerpt | null | undefined>(undefined);
  // On the page above the tool, and under the bar in full screen.
  const passage = usePassageSlot(
    loaded.kind === "saved" && loaded.tool.manifest.excerpt
      ? `tool:${loaded.record.id}`
      : loaded.kind === "template" && loaded.tool.manifest.excerpt
        ? `template:${loaded.file}`
        : null,
    setExcerpt,
  );

  const shownId = useRef<string | undefined>(undefined);
  useEffect(() => {
    let live = true;
    if (file) {
      shownId.current = undefined;
      const ready = loadedTemplate(file);
      if (ready !== undefined)
        setLoaded(
          ready ? { kind: "template", tool: ready, file } : { kind: "missing" },
        );
      else {
        setLoaded({ kind: "loading" });
        // A failed download isn't "not found": say why and offer Retry (pass 3, E-3).
        pageRead(() => loadTemplate(file)).then(
          (tool) => {
            if (live)
              setLoaded(
                tool ? { kind: "template", tool, file } : { kind: "missing" },
              );
          },
          (error: unknown) => {
            if (live) setLoaded({ kind: "failed", error });
          },
        );
      }
      return () => {
        live = false;
      };
    }
    if (!id) return;
    // Another tool, or Retry after a failure, shows the sketch; a re-read of this one keeps it on screen.
    const fresh = shownId.current !== id;
    shownId.current = id;
    setLoaded((current) =>
      fresh || current.kind === "failed" ? { kind: "loading" } : current,
    );
    // A failed read used to leave an empty page for ever (pass 3, E-4).
    pageRead(() =>
      Promise.all([
        tools.get(id),
        tools.current(id),
        tools.get(id, { includeDeleted: true }),
      ]),
    ).then(
      ([record, version, any]) => {
        if (!live) return;
        setLoaded(
          record && version
            ? { kind: "saved", tool: version.tool, record, version }
            : any?.deletedAt !== undefined
              ? { kind: "deleted", record: any }
              : { kind: "missing" },
        );
      },
      (error: unknown) => live && setLoaded({ kind: "failed", error }),
    );
    return () => {
      live = false;
    };
  }, [id, file, tools, reload]);

  // "Link with settings", and the settings a link opened this page with.
  const settingsLink = useSettingsLink(
    loaded.kind === "saved" || loaded.kind === "template"
      ? loaded.tool.manifest.settings
      : undefined,
    {
      idPrefix: "tool",
      ...(loaded.kind === "saved"
        ? {
            note: t(
              "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.",
            ),
          }
        : {}),
    },
  );

  // A tool built with AI that has no picture of this version yet gets one while it runs.
  const snapshot = useThumbnailCapture(
    loaded.kind === "saved" ? loaded.record : null,
    loaded.kind === "saved" ? loaded.tool : null,
  );

  // Remember it for the Library's Continue and "last practiced".
  useEffect(() => {
    if (loaded.kind === "saved")
      rememberOpened(user.id, `/t/${loaded.record.id}`, loaded.record.title);
    else if (loaded.kind === "template")
      rememberOpened(
        user.id,
        `/templates/${loaded.file}`,
        loaded.tool.manifest.title,
      );
  }, [loaded, user.id]);

  useCountOpened(
    loaded.kind === "saved" || loaded.kind === "template",
    analytics,
  );
  // Time the tool sounds is kept as practice (a session record, signed in or not).
  const freePlay = useFreePlay(
    loaded.kind === "saved"
      ? { key: `tool:${loaded.record.id}`, title: loaded.record.title }
      : loaded.kind === "template"
        ? { key: `template:${loaded.file}`, title: loaded.tool.manifest.title }
        : null,
  );

  if (loaded.kind === "loading")
    return <PageLoading slow={slow} onRetry={retry} />;
  if (loaded.kind === "failed")
    return <PageLoadFailed error={loaded.error} onRetry={retry} />;
  if (loaded.kind === "deleted") {
    const { record } = loaded;
    return (
      <main className="page narrow">
        <PageHeader
          title={t('"{title}" is in Recently deleted', { title: record.title })}
          lede={
            <Text>
              {t(
                "You deleted it {when}. Restore it to use it again, or find it under [Recently deleted](/tools#recently-deleted) in your library.",
                { when: timeAgo(record.deletedAt!) },
              )}
            </Text>
          }
        />
        <div className="row">
          <Button
            variant="primary"
            data-testid="restore-here"
            disabled={restoring.busy}
            onClick={() =>
              void restoring
                .run(() => tools.restore(record.id), t("Couldn't restore it."))
                .then((done) => done && retry())
            }
          >
            {restoring.busy ? t("Restoring…") : t("Restore")}
          </Button>
        </div>
        <ActionError error={restoring.error} />
      </main>
    );
  }
  if (loaded.kind === "missing")
    return <NotFoundPage detail={t("This tool may have been deleted.")} />;

  const { tool } = loaded;
  const editPath =
    loaded.kind === "saved"
      ? `/t/${loaded.record.id}/edit`
      : `/templates/${loaded.file}/edit`;

  async function remove() {
    if (loaded.kind !== "saved") return;
    if (await deleteTool(loaded.record)) navigate("/tools");
  }

  const stage = (
    <div className="tool-stage">
      {(!tool.manifest.excerpt || excerpt !== undefined) && (
        <ToolFrame
          tool={tool}
          theme={theme}
          progress={progress}
          settings={settingsLink.settings}
          excerpt={excerpt ?? null}
          onSnapshot={snapshot}
          onActivity={freePlay}
          onFullPageSlot={passage.onFullPageSlot}
          {...(loaded.kind === "template"
            ? { openTool: templateOpener("template", loaded.file, navigate) }
            : {})}
        />
      )}
    </div>
  );
  const practicePage =
    loaded.kind === "template"
      ? PRACTICE_PAGES.find((page) => page.file === loaded.file)
      : undefined;
  const firstStep =
    practicePage && firstPracticeStep(practicePage, Boolean(excerpt));
  const kind =
    loaded.kind === "template"
      ? t("{category} · Template", { category: t(tool.manifest.category) })
      : t("{category} · saved {when}", {
          category: t(tool.manifest.category),
          when: timeAgo(loaded.version.createdAt),
        });

  // The app: the tool is the whole screen; what the website shows around it opens from "About this tool".
  if (IS_NATIVE) {
    return (
      <main className="page tool-page tool-screen">
        {dialog}
        <h1 className="sr-only" data-testid="tool-title">
          {tool.manifest.title}
        </h1>
        {loaded.kind === "saved" && (
          <TemplateUpdateBar
            key={loaded.record.id}
            record={loaded.record}
            tool={tool}
            onUpdated={() => setReload((n) => n + 1)}
          />
        )}
        {passage.home}
        {settingsLink.notice}
        {stage}
        <ToolAbout title={tool.manifest.title} summary={kind}>
          <p className="muted">{t(tool.manifest.description)}</p>
          {loaded.kind === "template" && <AccuracyLink file={loaded.file} />}
          <p className="muted small">
            {kind} <PermissionBadges permissions={tool.manifest.permissions} />
          </p>
          <div className="row">
            {/* The app has no builder: changing a tool happens on the website (BuildOnWebsite.tsx says why). */}
            <ButtonLink
              href={siteUrl(editPath, true)}
              data-testid="edit-on-website"
            >
              {loaded.kind === "template"
                ? t("Customize on the website")
                : t("Change on the website")}
            </ButtonLink>
            {settingsLink.button}
            <Button onClick={() => downloadTool(tool)}>{t("Export")}</Button>
            {loaded.kind === "saved" && (
              <Button
                variant="danger"
                data-testid="delete-tool"
                onClick={() => void remove()}
              >
                {t("Delete")}
              </Button>
            )}
          </div>
          {settingsLink.panel}
          <ToolIntro
            permissions={tool.manifest.permissions}
            firstStep={firstStep && t(firstStep)}
            instructions={tool.manifest.instructions}
          />
          {loaded.kind === "template" && (
            <Ratings toolKey={templateKey(loaded.file)} />
          )}
        </ToolAbout>
      </main>
    );
  }

  return (
    <main className="page tool-page">
      {dialog}
      <div className="tool-head">
        <div>
          <p className="crumbs">
            <Link to="/">{t("Library")}</Link> /{" "}
            {loaded.kind === "template" ? (
              t("Templates")
            ) : (
              <Link to="/tools">{t("Your tools")}</Link>
            )}
          </p>
          <h1 data-testid="tool-title">{tool.manifest.title}</h1>
          <p className="muted">{t(tool.manifest.description)}</p>
          {loaded.kind === "template" && <AccuracyLink file={loaded.file} />}
          <p className="muted small">
            {kind} <PermissionBadges permissions={tool.manifest.permissions} />
          </p>
        </div>
        <div className="row">
          {/* Secondary: the tool's own Start is the page's one bright button (interaction standard, rule 1). */}
          <ButtonLink to={editPath} data-testid="edit-tool">
            {loaded.kind === "template"
              ? t("Customize")
              : aiOff
                ? t("Edit")
                : t("Change with AI")}
          </ButtonLink>
          {settingsLink.button}
          <Button onClick={() => downloadTool(tool)}>{t("Export")}</Button>
          {loaded.kind === "saved" && (
            <Button
              variant="danger"
              data-testid="delete-tool"
              onClick={() => void remove()}
            >
              {t("Delete")}
            </Button>
          )}
        </div>
      </div>
      <BuildingElsewhereNotice />
      {settingsLink.panel}
      {loaded.kind === "saved" && (
        <TemplateUpdateBar
          key={loaded.record.id}
          record={loaded.record}
          tool={tool}
          onUpdated={() => setReload((n) => n + 1)}
        />
      )}
      {loaded.kind === "saved" && (
        <PublishPanel record={loaded.record} version={loaded.version} />
      )}
      <ToolIntro
        permissions={tool.manifest.permissions}
        firstStep={firstStep && t(firstStep)}
        instructions={tool.manifest.instructions}
      />
      {passage.home}
      {settingsLink.notice}
      {stage}
      {loaded.kind === "template" && (
        <Ratings toolKey={templateKey(loaded.file)} />
      )}
    </main>
  );
}
