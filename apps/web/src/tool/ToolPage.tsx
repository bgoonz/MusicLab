import type { Excerpt, Tool } from "@practice-lab/protocol";
import { IS_NATIVE, siteUrl } from "../platform";
import { usePassageSlot } from "../excerpts/passage-slot";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { BuildingElsewhereNotice } from "../app/banners/BuildingElsewhereNotice";
import { useServices } from "../app/services";
import { useTheme } from "../app/settings/theme";
import { downloadTool, timeAgo } from "../library/export/files";
import {
  loadTemplate,
  loadedTemplate,
  templateSource,
} from "../library/templates/templates";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useThumbnailCapture } from "./useThumbnailCapture";
import type { ToolRecord, ToolVersionRecord } from "../services/tools/tools";
import { PublishPanel } from "../community/PublishPanel";
import { Ratings } from "../community/Ratings";
import { templateKey } from "../services/community/community";
import {
  firstPracticeStep,
  PRACTICE_PAGES,
} from "../library/practice-pages/seo";
import { ToolIntro } from "./ToolIntro";
import { PermissionBadges } from "./PermissionBadges";
import { useCountOpened } from "./practice/useCountOpened";
import { useFreePlay } from "./practice/use-free-play";
import { usePageMeta } from "../app/page-meta";
import { rememberOpened } from "../services/tools/recent";
import { useDeleteTool } from "./useDeleteTool";
import { Button, PageHeader } from "../ui";
import { useSettingsLink } from "./settings/SettingsLink";
import { useToolSetup } from "./settings/SaveSetup";
import { templateOpener } from "./templates/open-template";
import { TemplateUpdateBar } from "./templates/TemplateUpdateBar";
import { templateById } from "../library/templates/template-update";
import { ToolPageLayout } from "./ToolPageLayout";
import type { ToolCommand } from "./commands";
import { addTemplateToTools } from "./templates/add-template";
import { AccuracyLink } from "../accuracy/AccuracyLink";
import { toolGuideSlug } from "../library/practice-pages/practice-routes";
import { t } from "../i18n";
import { Text } from "../app/text/RichText";
import { PageLoadFailed, PageLoading, pageRead, useSlow } from "../app/load";
import { MissingItem, deviceTool } from "../app/account/MissingItem";
import { ActionError, useAction } from "../app/interaction/action";
import { lostScene } from "../art/scenes";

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
  usePageMeta(t("Tool | Practice Lab"), t("A practice tool in your library."), {
    index: false,
  });
  const { id, file } = useParams();
  const { tools, analytics, user } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  // Bumped to load the tool again (Retry, or after restoring it from Recently deleted).
  const [reload, setReload] = useState(0);
  const retry = () => setReload((n) => n + 1);
  const restoring = useAction();
  const adding = useAction();
  // Bumped by ⋯ › Publish (and an arrival at #publish, from a card's menu): the form under the tool opens.
  const { hash } = useLocation();
  const [publishAsk, setPublishAsk] = useState(() =>
    hash === "#publish" ? 1 : 0,
  );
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
    // Another tool, Retry after a failure, or one not found before signing in shows the sketch; a re-read of this one keeps it on screen.
    const fresh = shownId.current !== id;
    shownId.current = id;
    setLoaded((current) =>
      fresh || current.kind === "failed" || current.kind === "missing"
        ? { kind: "loading" }
        : current,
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

  // Share, and the settings a link opened this page with.
  const settingsLink = useSettingsLink(
    loaded.kind === "saved" || loaded.kind === "template"
      ? loaded.tool.manifest.settings
      : undefined,
    {
      idPrefix: "tool",
      title:
        loaded.kind === "saved" || loaded.kind === "template"
          ? loaded.tool.manifest.title
          : "",
      ...(loaded.kind === "saved"
        ? {
            note: t(
              "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.",
            ),
          }
        : {}),
    },
  );

  // A named setup (?setup=<id>): the tool in that setup's own saved state; ⋯ › Save setup makes one.
  const toolSetup = useToolSetup(
    loaded.kind === "saved"
      ? {
          ref: { kind: "saved", id: loaded.record.id },
          title: loaded.record.title,
        }
      : loaded.kind === "template"
        ? {
            ref: { kind: "template", file: loaded.file },
            title: loaded.tool.manifest.title,
          }
        : null,
    settingsLink.settings,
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
          art={lostScene}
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
    return (
      <MissingItem
        id={id}
        find={deviceTool}
        detail={t("This tool may have been deleted.")}
        onMoved={retry}
      />
    );

  const { tool } = loaded;
  const editPath =
    loaded.kind === "saved"
      ? `/t/${loaded.record.id}/edit`
      : `/templates/${loaded.file}/edit`;
  // A tool kept without an account is only on this device, so the website gets the template it came from.
  const copied =
    loaded.kind === "saved" && user.isGuest
      ? templateById(loaded.record.basedOn)
      : undefined;
  const websitePath = copied ? `/templates/${copied.file}/edit` : editPath;

  async function remove() {
    if (loaded.kind !== "saved") return;
    if (await deleteTool(loaded.record)) navigate("/tools");
  }

  /** A template kept as it is: your own copy, opened at once (U2: no change needed first). */
  async function addToTools() {
    if (loaded.kind !== "template") return;
    const template = loaded.tool;
    await adding.run(async () => {
      const record = await addTemplateToTools(tools, template);
      navigate(`/t/${record.id}`);
    }, t("Couldn't add it to your tools."));
  }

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

  const commands: (ToolCommand | false)[] = [
    // The app has no builder: changing a tool happens on the website (BuildOnWebsite.tsx says why).
    IS_NATIVE
      ? {
          slot: "customize",
          label: t("Customize on the website"),
          href: siteUrl(websitePath, true),
          testId: "edit-on-website",
        }
      : {
          slot: "customize",
          label: t("Customize"),
          to: editPath,
          testId: "edit-tool",
        },
    loaded.kind === "template" && {
      slot: "add",
      label: t("Add to your tools"),
      onSelect: () => void addToTools(),
      disabled: adding.busy,
      testId: "add-to-tools",
    },
    toolSetup.command,
    loaded.kind === "saved" &&
      !IS_NATIVE && {
        slot: "publish",
        label: t("Publish"),
        onSelect: () => setPublishAsk((n) => n + 1),
        testId: "menu-publish",
      },
    {
      slot: "export",
      label: t("Export"),
      onSelect: () => downloadTool(tool),
      testId: "export-tool",
    },
    loaded.kind === "saved" && {
      slot: "delete",
      label: t("Delete"),
      danger: true,
      onSelect: () => void remove(),
      testId: "delete-tool",
    },
  ];

  return (
    <ToolPageLayout
      title={tool.manifest.title}
      titleTestId="tool-title"
      back={
        loaded.kind === "template"
          ? { to: "/templates", label: t("Templates") }
          : { to: "/tools", label: t("Your tools") }
      }
      commands={commands}
      share={settingsLink.share}
      dialogs={dialog}
      before={
        <>
          {!IS_NATIVE && <BuildingElsewhereNotice />}
          {loaded.kind === "saved" && (
            <TemplateUpdateBar
              key={loaded.record.id}
              record={loaded.record}
              tool={tool}
              onUpdated={() => setReload((n) => n + 1)}
            />
          )}
          <ActionError error={adding.error} />
          {passage.home}
          {settingsLink.notice}
          {toolSetup.notice}
        </>
      }
      stage={(bar) =>
        (!tool.manifest.excerpt || excerpt !== undefined) &&
        !toolSetup.waiting && (
          <ToolFrame
            // Each setup is its own start: its saved state, its key.
            key={toolSetup.setup?.id ?? "own"}
            tool={tool}
            template={templateSource(tool)}
            theme={theme}
            progress={toolSetup.progress}
            {...(toolSetup.storageKey
              ? { storageKey: toolSetup.storageKey }
              : {})}
            fromCommunity={
              loaded.kind === "saved" && loaded.record.fromCommunity === true
            }
            settings={toolSetup.settings}
            excerpt={excerpt ?? null}
            onSnapshot={snapshot}
            onActivity={freePlay}
            onFullPageSlot={passage.onFullPageSlot}
            openPassage={passage.openFile}
            bar={bar}
            {...(loaded.kind === "template"
              ? {
                  openTool: templateOpener("template", loaded.file, navigate),
                  opensFilesOf: loaded.file,
                }
              : {})}
          />
        )
      }
      aboutSummary={kind}
      about={
        <>
          <ToolIntro
            permissions={tool.manifest.permissions}
            description={t(tool.manifest.description)}
            firstStep={firstStep && t(firstStep)}
            instructions={tool.manifest.instructions}
          />
          {loaded.kind === "template" && <AccuracyLink file={loaded.file} />}
          <p className="muted small">
            {kind} <PermissionBadges permissions={tool.manifest.permissions} />
          </p>
          {loaded.kind === "saved" && !IS_NATIVE && (
            <PublishPanel
              record={loaded.record}
              version={loaded.version}
              openRequest={publishAsk}
            />
          )}
          {loaded.kind === "template" && (
            <Ratings toolKey={templateKey(loaded.file)} />
          )}
          {loaded.kind === "template" && toolGuideSlug(loaded.file) && (
            <p className="muted small">
              <Link
                to={`/guides/${toolGuideSlug(loaded.file)}`}
                data-testid="tool-guide-link"
              >
                {t("Guide: every setting, and how it works")}
              </Link>
            </p>
          )}
        </>
      }
    />
  );
}
