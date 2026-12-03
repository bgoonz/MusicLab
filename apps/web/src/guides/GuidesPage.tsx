import { Link, useParams } from "react-router";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import { GoodToKnow, HowItFits } from "../app/StartPage";
import { useAiOff } from "../app/settings";
import { GUIDES_FAQ } from "../app/public-faq";
import { SITE_NAME } from "../library/seo";
import { GLOSSARY } from "./glossary";
import { GUIDES, guideBySlug, type Guide } from "./guides";
import styles from "./GuidesPage.module.css";

const c = classes(styles);

function GuideCards({ audience }: { audience: Guide["audience"] }) {
  return (
    <ul className={c("guide-list")} data-testid={`guides-${audience}`}>
      {GUIDES.filter((g) => g.audience === audience).map((guide) => (
        <li key={guide.slug}>
          <Link to={`/guides/${guide.slug}`} className={c("guide-card")}>
            <strong>{guide.title}</strong>
            <span>{guide.summary}</span>
            <Icon name="arrow" size={18} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** /guides: how the site fits together, the paths through it, then every guide, musicians first. */
export function GuidesPage() {
  const aiOff = useAiOff();
  usePageMeta(
    `Guides · ${SITE_NAME}`,
    "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.",
  );
  return (
    <main className={c("page guides")}>
      <header className={c("head")}>
        <p className={c("eyebrow")}>Guides</p>
        <h1>How Practice Lab fits together</h1>
        <p className={c("lede")}>
          <strong>Tools</strong> are small practice exercises. A <strong>routine</strong> strings tools together with minutes
          for each, and the <strong>calendar</strong> plans routines across your week.
          {aiOff ? " Lessons and the community feed into that plan." : " Lessons, the community and AI all feed into that plan."}
        </p>
      </header>
      <HowItFits />
      {!aiOff && GUIDES_FAQ.map(({ question, answer, slug, label }) => (
        <section key={slug} className={c("section-head")} aria-labelledby={`faq-${slug}`}>
          <h2 id={`faq-${slug}`}>{question}</h2>
          <p>{answer}</p>
          <p><Link to={`/guides/${slug}`}>{label}</Link></p>
        </section>
      ))}
      <section className={c("section")} aria-labelledby="guides-musicians">
        <div className={c("section-head")}>
          <h2 id="guides-musicians">How do I use the practice tools?</h2>
          <p>Open a ready-made drill, then use these guides to plan your practice, save your work or share a tool.</p>
        </div>
        <GuideCards audience="musicians" />
      </section>
      <section className={c("section")} aria-labelledby="glossary-title">
        <div className={c("section-head")}>
          <h2 id="glossary-title">Words we use</h2>
        </div>
        <dl className={c("glossary")} data-testid="glossary">
          {GLOSSARY.map(({ term, meaning }) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className={c("extras")}>
        <GoodToKnow />
        <section className={c("dev")} aria-labelledby="guides-developers">
          <h2 id="guides-developers">For developers</h2>
          <GuideCards audience="developers" />
        </section>
      </div>
    </main>
  );
}

/** /guides/:slug: one guide, with links to the others. */
export function GuidePage() {
  const { slug = "" } = useParams();
  const guide = guideBySlug(slug);
  usePageMeta(guide ? `${guide.title} · ${SITE_NAME}` : "Guide not found | Practice Lab", guide?.summary ?? "", { index: Boolean(guide) });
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
