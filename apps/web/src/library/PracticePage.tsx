import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { useServices } from "../app/services";
import { Ratings } from "../community/Ratings";
import { templateKey } from "../services/community";
import { useTheme } from "../app/theme";
import { ToolFrame } from "../sandbox/ToolFrame";
import { PermissionBadges } from "../tool/PermissionBadges";
import { ShareDrill, SharedPresetBanner, useSharedPreset } from "../tool/SharedDrill";
import { useCountOpened } from "../tool/useCountOpened";
import { HOME_DESCRIPTION, HOME_TITLE, SKILL_NAMES, pageBySlug, relatedPages } from "./seo";
import { TEMPLATES } from "./templates";

/** Set a head tag's attribute, creating the tag if the page doesn't have it (the dev server's page). */
function setHead(selector: string, create: () => HTMLElement, attribute: string, value: string) {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) {
    element = create();
    document.head.append(element);
  }
  element.setAttribute(attribute, value);
}

const meta = (key: "name" | "property", value: string) => () => {
  const element = document.createElement("meta");
  element.setAttribute(key, value);
  return element;
};

/** Title, description, canonical link and share-preview tags for the page being shown. */
function applyPageMeta(title: string, description: string, url: string) {
  document.title = title;
  setHead('meta[name="description"]', meta("name", "description"), "content", description);
  setHead('meta[property="og:title"]', meta("property", "og:title"), "content", title);
  setHead('meta[property="og:description"]', meta("property", "og:description"), "content", description);
  setHead('meta[property="og:url"]', meta("property", "og:url"), "content", url);
  setHead('link[rel="canonical"]', () => Object.assign(document.createElement("link"), { rel: "canonical" }), "href", url);
}

/**
 * Sets the page's title, description, canonical link and share-preview tags while it's shown, and
 * puts the home page's back when leaving, so moving around the app never leaves another page's tags.
 */
export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    applyPageMeta(title, description, `${location.origin}${location.pathname}`);
    return () => applyPageMeta(HOME_TITLE, HOME_DESCRIPTION, `${location.origin}/`);
  }, [title, description]);
}

/**
 * A built-in tool's public page (/practice/:slug): what it trains, an example and the tool itself,
 * playable without an account. The build pre-renders the same text for search engines.
 */
export function PracticePage() {
  const { slug = "" } = useParams();
  const page = pageBySlug(slug);
  const tool = page ? TEMPLATES.find((t) => t.file === page.file)?.tool : null;
  const { progress, analytics } = useServices();
  const { theme } = useTheme();
  usePageMeta(page ? `${page.title} | Practice Lab` : "Not found | Practice Lab", page?.description ?? "");
  useCountOpened(Boolean(tool), analytics);
  const shared = useSharedPreset(tool ?? null);

  if (!page || !tool) {
    return (
      <main className="page narrow">
        <h1>Not found</h1>
        <p className="muted">That practice page doesn't exist. <Link to="/">See all tools</Link>.</p>
      </main>
    );
  }

  return (
    <main className="page tool-page practice-page">
      <div className="tool-head">
        <div>
          <p className="crumbs"><Link to="/">Practice Lab</Link> / {page.skills.map((s) => SKILL_NAMES[s]).join(" · ")}</p>
          <h1 data-testid="practice-title">{page.title}</h1>
          <p className="muted">{page.description}</p>
          <p className="muted small">Free, no account needed. <PermissionBadges permissions={tool.manifest.permissions} /></p>
        </div>
        <div className="row">
          <Link to={`/templates/${page.file}/edit`} className="button primary">Customize with AI</Link>
        </div>
      </div>
      {shared.preset && <SharedPresetBanner tool={tool} preset={shared.preset} onClear={shared.clear} />}
      <ShareDrill tool={tool} initial={shared.preset} path={`/practice/${page.slug}`} />
      {tool.manifest.instructions && <p className="instructions">{tool.manifest.instructions}</p>}
      <div className="tool-stage">
        <ToolFrame tool={tool} theme={theme} progress={progress} settings={shared.preset} />
      </div>
      <div className="practice-copy">
        <section>
          <h2>What it trains</h2>
          <p>{page.trains}</p>
        </section>
        <section>
          <h2>Try this</h2>
          <p>{page.example}</p>
        </section>
        <section>
          <h2>Related practice</h2>
          <ul>
            {relatedPages(page).map((other) => (
              <li key={other.slug}><Link to={`/practice/${other.slug}`}>{other.title}</Link></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Need something different?</h2>
          <p>
            Describe what you want to practice, or paste notes from a lesson, and Practice Lab builds a tool for it.{" "}
            <Link to="/">Build your own</Link>.
          </p>
        </section>
      </div>
      <Ratings toolKey={templateKey(page.file)} />
    </main>
  );
}
