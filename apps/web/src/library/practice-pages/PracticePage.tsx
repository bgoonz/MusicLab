import { useEffect, useState } from "react";
import type { Excerpt } from "@practice-lab/protocol";
import { usePassageSlot } from "../../excerpts/passage-slot";
import { IS_NATIVE, siteUrl } from "../../platform";
import { useAiOff } from "../../app/settings/settings";
import { Link, useNavigate, useParams } from "react-router";
import { BuildingElsewhereNotice } from "../../app/banners/BuildingElsewhereNotice";
import { rememberOpened } from "../../services/tools/recent";
import {
  reportGapClickPractice,
  reportPracticeOpen,
  reportPracticeResult,
} from "../../services/firebase";
import { useServices } from "../../app/services";
import { firstToolFinished } from "../../services/after-startup";
import { Ratings } from "../../community/Ratings";
import { templateKey } from "../../services/community/community";
import { useTheme } from "../../app/settings/theme";
import { ToolFrame, ToolFrameWaiting } from "../../sandbox/ToolFrame";
import { ToolBar } from "../../sandbox/tool-view/tool-bar";
import type { SandboxEvent } from "../../sandbox/controller";
import { ToolIntro } from "../../tool/ToolIntro";
import { PermissionBadges } from "../../tool/PermissionBadges";
import { useCountOpened } from "../../tool/practice/useCountOpened";
import { useKeepScore } from "../../tool/practice/KeepScore";
import { useFreePlay } from "../../tool/practice/use-free-play";
import { useSettingsLink } from "../../tool/settings/SettingsLink";
import { useToolSetup } from "../../tool/settings/SaveSetup";
import { templateOpener } from "../../tool/templates/open-template";
import { shareImage, usePageMeta } from "../../app/page-meta";
import {
  firstPracticeStep,
  SKILL_NAMES,
  pageBySlug,
  practiceImageSrc,
  relatedPages,
} from "./seo";
import { toolGuideSlug } from "./practice-routes";
import { TEMPLATES, templateSource } from "../templates/templates";
import { useTemplateLoad } from "../templates/useTemplate";
import { LoadFailed, NotFoundPage } from "../../app/load";
import { useListedTemplates } from "../templates/useTemplateStatus";
import { classes } from "../../app/interaction/classes";
import { ToolPageLayout } from "../../tool/ToolPageLayout";
import type { ToolCommand } from "../../tool/commands";
import { addTemplateToTools } from "../../tool/templates/add-template";
import { exportTool } from "../export/export-tool";
import { ActionError, useAction } from "../../app/interaction/action";
import { AccuracyLink } from "../../accuracy/AccuracyLink";
import foldStyles from "../../tool/PermissionBadges.module.css";
import { Icon } from "../../app/frame/icons";
import styles from "./PracticePage.module.css";
import { t } from "../../i18n";
import { ButtonLink } from "../../ui";

const c = classes(styles);
/** The same fold as How to practice, which it sits under. */
const fold = classes(foldStyles);

/** Only the shipped silent-bar exercise on its public route may report pilot milestones. */
function onGapClickResult(event: SandboxEvent) {
  if (event.kind !== "result") return;
  const completed = event.result.measurements?.["silent-bar cycle"];
  if (completed === 0 || completed === 1) reportGapClickPractice(completed);
}

/**
 * A built-in tool's public page (/practice/:slug): what it trains, an example and the tool itself,
 * playable without an account. The build pre-renders the same text for search engines.
 */
export function PracticePage() {
  const aiOff = useAiOff();
  const navigate = useNavigate();
  const { slug = "" } = useParams();
  const page = pageBySlug(slug);
  // Its title and so on come with the app; its settings, instructions and HTML load with the page (preloaded
  // when the visit lands here).
  const manifest = page
    ? TEMPLATES.find((t) => t.file === page.file)?.tool?.manifest
    : undefined;
  const {
    tool,
    error: toolError,
    retry: retryTool,
  } = useTemplateLoad(page && manifest ? page.file : null);
  const { analytics, user, tools } = useServices();
  const adding = useAction();
  const { listed, state } = useListedTemplates();
  // A hidden template's page, or one taken off the list, still opens for anyone with the link, but search
  // engines leave it out, as the pre-rendered page says.
  const indexed = Boolean(page && state(page.file) === "listed");
  const { theme } = useTheme();
  // Tools that take a passage (Tab Riff Trainer): the same import as on the template page, kept under the
  // same key, so a song opened on either page is there on both. Undefined until the saved one is read.
  const [excerpt, setExcerpt] = useState<Excerpt | null | undefined>(undefined);
  const passage = usePassageSlot(
    page && manifest?.excerpt ? `template:${page.file}` : null,
    setExcerpt,
  );
  usePageMeta(
    page
      ? t("{page} · Practice Lab Music", {
          page: t(page.searchTitle ?? page.title),
        })
      : t("Not found | Practice Lab"),
    page ? t(page.description) : "",
    {
      index: indexed,
      ...(page ? { image: shareImage(practiceImageSrc(page)) } : {}),
    },
  );
  useCountOpened(Boolean(tool), analytics);
  // Time the tool sounds is kept as practice (a session record, signed in or not).
  const freePlay = useFreePlay(
    page && manifest
      ? { key: `template:${page.file}`, title: manifest.title }
      : null,
  );
  // Share, and the settings a link opened this page with.
  const settingsLink = useSettingsLink(tool?.manifest.settings, {
    idPrefix: "practice",
    title: manifest?.title ?? "",
  });
  // A named setup (?setup=<id>): the template in that setup's own saved state; ⋯ › Save setup makes one.
  const toolSetup = useToolSetup(
    page && manifest
      ? { ref: { kind: "template", file: page.file }, title: manifest.title }
      : null,
    settingsLink.settings,
  );
  // Signed out, a finished score asks to sign in rather than staying on the device without a word.
  const keepScore = useKeepScore(toolSetup.storageKey ?? manifest?.id ?? null);
  // Only once the tool has loaded: a page whose tool failed to download wasn't "opened" (U1).
  const loadedTool = Boolean(tool);
  useEffect(() => {
    if (toolError || !page || !manifest || tool === null) firstToolFinished();
  }, [toolError, page, manifest, tool]);
  useEffect(() => firstToolFinished, []);
  useEffect(() => {
    if (page && manifest && loadedTool)
      rememberOpened(user.id, `/practice/${page.slug}`, manifest.title);
  }, [page, manifest, loadedTool, user.id]);
  // Investigations 01/05: which arrival this is (direct landing or a link in the app), for its milestones.
  const measuredFile = page && manifest ? page.file : null;
  useEffect(() => {
    if (measuredFile) reportPracticeOpen(measuredFile);
  }, [measuredFile]);

  if (!page || !manifest || tool === null)
    return (
      <NotFoundPage
        detail={t("That practice page doesn't exist.")}
        back={{ to: "/templates", label: t("See all tools") }}
      />
    );

  const firstStep = firstPracticeStep(page, Boolean(excerpt));
  const isGapClick = page.file === "gap-click-ramp";

  async function addToTools() {
    if (!tool) return;
    const template = tool;
    await adding.run(async () => {
      const record = await addTemplateToTools(tools, template);
      navigate(`/t/${record.id}`);
    }, t("Couldn't add it to your tools."));
  }

  const editPath = `/templates/${page.file}/edit`;
  const commands: (ToolCommand | false)[] = [
    IS_NATIVE
      ? {
          slot: "customize",
          label: t("Customize on the website"),
          href: siteUrl(editPath, true),
          testId: "edit-on-website",
        }
      : {
          slot: "customize",
          label: t("Customize"),
          to: editPath,
          testId: "edit-tool",
        },
    Boolean(tool) && {
      slot: "add",
      label: t("Add to your tools"),
      onSelect: () => void addToTools(),
      disabled: adding.busy,
      testId: "add-to-tools",
    },
    Boolean(tool) && toolSetup.command,
    Boolean(tool) && {
      slot: "export",
      label: t("Export"),
      onSelect: () => tool && void exportTool(tool),
      testId: "export-tool",
    },
  ];
  const skills = page.skills.map((s) => t(SKILL_NAMES[s])).join(" · ");

  const copy = (
    <div className={c("practice-copy")}>
      <details className={fold("how-to")}>
        <summary>
          <h2>{t("What it trains")}</h2>
          <Icon name="more" size={18} />
        </summary>
        <p>{t(page.trains)}</p>
        <p>{t(page.example)}</p>
        {page.guide && (
          <p>
            <Link to={`/guides/${page.guide.slug}`}>{t(page.guide.label)}</Link>
          </p>
        )}
      </details>
      <section>
        <h2>{t("Related practice")}</h2>
        <ul>
          {relatedPages(page, 3, listed).map((other) => (
            <li key={other.slug}>
              <Link to={`/practice/${other.slug}`}>{t(other.title)}</Link>
            </li>
          ))}
        </ul>
      </section>
      {!aiOff && (
        <p>
          <ButtonLink to="/">{t("Build your own")}</ButtonLink>
        </p>
      )}
    </div>
  );

  return (
    <ToolPageLayout
      className={c("practice-page")}
      title={manifest.title}
      titleTestId="practice-title"
      back={{ to: "/templates", label: t("Templates") }}
      commands={commands}
      share={settingsLink.share}
      before={
        <>
          {!IS_NATIVE && <BuildingElsewhereNotice />}
          <ActionError error={adding.error} />
          {passage.home}
          {settingsLink.notice}
          {toolSetup.notice}
        </>
      }
      stage={(bar) =>
        tool &&
        (!manifest.excerpt || excerpt !== undefined) &&
        keepScore.ready &&
        !toolSetup.waiting ? (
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
            settings={toolSetup.settings}
            excerpt={excerpt ?? null}
            onFullPageSlot={passage.onFullPageSlot}
            openPassage={passage.openFile}
            openTool={templateOpener("practice", page.file, navigate)}
            opensFilesOf={page.file}
            bar={bar}
            onEvent={(event) => {
              if (event.kind === "status" && event.status !== "booting")
                firstToolFinished();
              keepScore.onEvent(event);
              if (isGapClick) onGapClickResult(event);
              if (event.kind === "result")
                reportPracticeResult(page.file, event.result, manifest.version);
            }}
            onActivity={(change, source, held) => {
              keepScore.onActivity();
              freePlay(change, source, held);
            }}
          />
        ) : toolError ? (
          // The page's words are here; only the tool didn't download (pass 3, E-3). The bar (and the
          // page's h1 in it) stays.
          <>
            <ToolBar
              fullPage={false}
              lead={bar.lead}
              tail={bar.tail({ openTuner: null })}
              onFullScreen={() => {}}
              onReset={() => {}}
              failed
            />
            <LoadFailed
              error={toolError}
              onRetry={retryTool}
              what={t("The tool didn't load.")}
            />
          </>
        ) : (
          <ToolFrameWaiting
            title={manifest.title}
            toolId={manifest.id}
            bar={bar}
          />
        )
      }
      after={keepScore.prompt}
      aboutSummary={skills}
      about={
        <>
          <ToolIntro
            permissions={manifest.permissions}
            description={t(page.description)}
            firstStep={t(firstStep)}
            instructions={tool?.manifest.instructions}
          />
          <AccuracyLink file={page.file} />
          <p className={c("muted small")}>
            {skills} <PermissionBadges permissions={manifest.permissions} />
          </p>
          {copy}
          <Ratings toolKey={templateKey(page.file)} />
          {toolGuideSlug(page.file) && (
            <p className={c("muted small")}>
              <Link
                to={`/guides/${toolGuideSlug(page.file)}`}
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
