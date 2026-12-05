import { useEffect } from "react";
import { useAiOff } from "../app/settings";
import { Link, useParams } from "react-router";
import { rememberOpened } from "../services/recent";
import { reportGapClickPractice } from "../services/firebase";
import { useServices } from "../app/services";
import { Ratings } from "../community/Ratings";
import { templateKey } from "../services/community";
import { useTheme } from "../app/theme";
import { ToolFrame } from "../sandbox/ToolFrame";
import type { SandboxEvent } from "../sandbox/controller";
import { ToolIntro } from "../tool/ToolIntro";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/useCountOpened";
import { usePageMeta } from "../app/page-meta";
import { SKILL_NAMES, pageBySlug, practiceImageSrc, practicePageTitle, relatedPages } from "./seo";
import { TEMPLATES } from "./templates";
import { useTemplateTool } from "./useTemplate";
import { classes } from "../app/classes";
import styles from "./PracticePage.module.css";

const c = classes(styles);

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
  const { slug = "" } = useParams();
  const page = pageBySlug(slug);
  // The manifest comes with the app; the tool's HTML loads with the page (preloaded when the visit lands here).
  const manifest = page ? TEMPLATES.find((t) => t.file === page.file)?.tool?.manifest : undefined;
  const tool = useTemplateTool(page && manifest ? page.file : null);
  const { progress, analytics, user } = useServices();
  const { theme } = useTheme();
  usePageMeta(page ? practicePageTitle(page) : "Not found | Practice Lab", page?.description ?? "", { index: Boolean(page) });
  useCountOpened(Boolean(tool), analytics);
  useEffect(() => {
    if (page && manifest) rememberOpened(user.id, `/practice/${page.slug}`, manifest.title);
  }, [page, manifest, user.id]);

  if (!page || !manifest || tool === null) {
    return (
      <main className={c("page narrow")}>
        <h1>Not found</h1>
        <p className={c("muted")}>That practice page doesn't exist. <Link to="/">See all tools</Link>.</p>
      </main>
    );
  }

  const isGapClick = page.file === "gap-click-ramp";
  const artwork = (
    <img className={c(isGapClick ? "practice-art practice-art-after" : "practice-art")}
      src={practiceImageSrc(page)} alt={page.title} width={1200} height={630}
      loading={isGapClick ? "lazy" : undefined} decoding="async" />
  );

  return (
    <main className={c("page tool-page practice-page")}>
      <div className={c("tool-head", "practice-head")}>
        <div>
          <p className={c("crumbs")}><Link to="/">Practice Lab</Link> / {page.skills.map((s) => SKILL_NAMES[s]).join(" · ")}</p>
          <h1 data-testid="practice-title">{page.title}</h1>
          <p className={c("muted")}>{page.description}</p>
          <p className={c("muted small")}>Free, no account needed. <PermissionBadges permissions={manifest.permissions} /></p>
        </div>
        <div className={c("row")}>
          <Link to={`/templates/${page.file}/edit`} className={c("button primary")}>{aiOff ? "Customize" : "Customize with AI"}</Link>
        </div>
      </div>
      {!isGapClick && artwork}
      <ToolIntro permissions={manifest.permissions} instructions={manifest.instructions} />
      <div className={c("tool-stage")}>
        {tool ? <ToolFrame tool={tool} theme={theme} progress={progress} onEvent={isGapClick ? onGapClickResult : undefined} /> : <p className={c("muted")} role="status">Loading the tool…</p>}
      </div>
      <div className={c("practice-copy")}>
        <section>
          <h2>What it trains</h2>
          <p>{page.trains}</p>
        </section>
        <section>
          <h2>Try this</h2>
          <p>{page.example}</p>
          {page.guide && <p><Link to={`/guides/${page.guide.slug}`}>{page.guide.label}</Link></p>}
        </section>
        <section>
          <h2>Related practice</h2>
          <ul>
            {relatedPages(page).map((other) => (
              <li key={other.slug}><Link to={`/practice/${other.slug}`}>{other.title}</Link></li>
            ))}
          </ul>
        </section>
        {!aiOff && <section>
          <h2>Need something different?</h2>
          <p>
            Describe what you want to practice, or paste notes from a lesson, and Practice Lab builds a tool for it.{" "}
            <Link to="/">Build your own</Link>.
          </p>
        </section>}
      </div>
      {isGapClick && artwork}
      <Ratings toolKey={templateKey(page.file)} />
    </main>
  );
}
