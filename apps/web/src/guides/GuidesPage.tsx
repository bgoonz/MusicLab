import { Link, useParams } from "react-router";
import { shareImage, usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import { GoodToKnow, HowItFits } from "../app/StartPage";
import { useAiOff } from "../app/settings";
import { GUIDES_FAQ } from "../app/public-faq";
import { PAGE_ART, SITE_NAME, guideArt } from "../library/site-meta";
import { GLOSSARY } from "./glossary";
import { RichText, Text } from "../app/RichText";
import { GUIDES_PAGE as T } from "./messages";
import { GUIDES, guideBySlug, type Guide } from "./guides";
import styles from "./GuidesPage.module.css";

const c = classes(styles);

function GuideCards({ audience }: { audience: Guide["audience"] }) {
  return (
    <ul className={c("guide-list")} data-testid={`guides-${audience}`}>
      {GUIDES.filter((g) => g.audience === audience).map((guide) => (
        <li key={guide.slug}>
          <Link to={`/guides/${guide.slug}`} className={c("guide-card")}>
            <img className={c("guide-art")} src={guideArt(guide.slug)} alt="" width={1200} height={630} loading="lazy" decoding="async" />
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
    `${T.eyebrow} · ${SITE_NAME}`,
    T.metaDescription,
    { image: shareImage(PAGE_ART.guides) },
  );
  return (
    <main className={c("page guides")}>
      <header className={c("head")}>
        <p className={c("eyebrow")}>{T.eyebrow}</p>
        <h1>{T.title}</h1>
        <img className="search-art" src={PAGE_ART.guides} alt="An open practice notebook beside a metronome" width={1200} height={630} decoding="async" />
        <p className={c("lede")}>
          <Text>{T.lede}</Text>
          {aiOff ? T.ledeEnd.aiOff : T.ledeEnd.aiOn}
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
          <h2 id="guides-musicians">{T.musicians.title}</h2>
          <p>{T.musicians.intro}</p>
        </div>
        <GuideCards audience="musicians" />
      </section>
      <section className={c("section")} aria-labelledby="glossary-title">
        <div className={c("section-head")}>
          <h2 id="glossary-title">{T.glossaryTitle}</h2>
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
          <h2 id="guides-developers">{T.developersTitle}</h2>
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
  usePageMeta(guide ? `${guide.title} · ${SITE_NAME}` : T.notFound.metaTitle, guide?.summary ?? "", { index: Boolean(guide), ...(guide ? { image: shareImage(guideArt(guide.slug)) } : {}) });
  if (!guide) {
    return (
      <main className={c("page narrow")}>
        <h1>{T.notFound.title}</h1>
        <p className={c("muted")}><Link to="/guides">{T.notFound.back}</Link></p>
      </main>
    );
  }
  const others = GUIDES.filter((g) => g.slug !== guide.slug && g.audience === guide.audience);
  return (
    <main className={c("page narrow guide")} data-testid="guide">
      <p className={c("crumbs")}><Link to="/guides">Guides</Link></p>
      <h1>{guide.title}</h1>
      <img className="search-art" src={guideArt(guide.slug)} alt={guide.title} width={1200} height={630} decoding="async" />
      <p className={c("muted")}>{guide.summary}</p>
      <RichText blocks={guide.body} />
      {others.length > 0 && (
        <nav aria-label="More guides">
          <h2>{T.moreGuides}</h2>
          <ul>{others.map((g) => <li key={g.slug}><Link to={`/guides/${g.slug}`}>{g.title}</Link></li>)}</ul>
        </nav>
      )}
    </main>
  );
}
