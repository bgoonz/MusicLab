import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { useServices } from "../app/services";
import { Ratings } from "../community/Ratings";
import { templateKey } from "../services/community";
import { useTheme } from "../app/theme";
import { ToolFrame } from "../sandbox/ToolFrame";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/useCountOpened";
import { HOME_DESCRIPTION, HOME_TITLE, SKILL_NAMES, pageBySlug, relatedPages } from "./seo";
import { TEMPLATES } from "./templates";

/** Sets the document title and meta description while a page is shown. */
export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    // The built pages have this tag; the dev server's page doesn't.
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.append(meta);
    }
    document.title = title;
    meta.content = description;
    return () => {
      document.title = HOME_TITLE;
      meta.content = HOME_DESCRIPTION;
    };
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
      {tool.manifest.instructions && <p className="instructions">{tool.manifest.instructions}</p>}
      <div className="tool-stage">
        <ToolFrame tool={tool} theme={theme} progress={progress} />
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
