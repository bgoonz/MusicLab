import { Link, useParams } from "react-router";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import { HowItFits } from "../app/StartPage";
import { GUIDES, guideBySlug } from "./guides";

const c = classes();

/** /guides: how the site fits together, then every guide, musicians first. */
export function GuidesPage() {
  usePageMeta(
    "Guides: how Practice Lab works | Practice Lab",
    "How tools, routines, the calendar, lessons and the community fit together, plus guides to building tools, practicing with routines, turning lessons into plans and where your data goes.",
  );
  return (
    <main className={c("page guides-page")}>
      <p className={c("crumbs")}><Link to="/about">About</Link></p>
      <h1>Guides</h1>
      <HowItFits />
      {(["musicians", "developers"] as const).map((audience) => (
        <section key={audience} aria-labelledby={`guides-${audience}`}>
          <h2 id={`guides-${audience}`}>{audience === "musicians" ? "Guides for musicians" : "For developers"}</h2>
          <ul data-testid={`guides-${audience}`}>
            {GUIDES.filter((g) => g.audience === audience).map((guide) => (
              <li key={guide.slug}>
                <Link to={`/guides/${guide.slug}`}>{guide.title}</Link>
                <div className={c("muted small")}>{guide.summary}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

/** /guides/:slug: one guide, with links to the others. */
export function GuidePage() {
  const { slug = "" } = useParams();
  const guide = guideBySlug(slug);
  usePageMeta(guide ? `${guide.title} | Practice Lab` : "Guide not found | Practice Lab", guide?.summary ?? "", { index: Boolean(guide) });
  if (!guide) {
    return (
      <main className={c("page narrow")}>
        <h1>Guide not found</h1>
        <p className={c("muted")}><Link to="/guides">All guides</Link></p>
      </main>
    );
  }
  const others = GUIDES.filter((g) => g.slug !== guide.slug && g.audience === guide.audience);
  return (
    <main className={c("page narrow guide")} data-testid="guide">
      <p className={c("crumbs")}><Link to="/guides">Guides</Link></p>
      <h1>{guide.title}</h1>
      <p className={c("muted")}>{guide.summary}</p>
      {guide.body}
      {others.length > 0 && (
        <nav aria-label="More guides">
          <h2>More guides</h2>
          <ul>{others.map((g) => <li key={g.slug}><Link to={`/guides/${g.slug}`}>{g.title}</Link></li>)}</ul>
        </nav>
      )}
    </main>
  );
}
