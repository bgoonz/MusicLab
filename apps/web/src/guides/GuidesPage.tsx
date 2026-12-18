import { Link, useParams } from "react-router";
import { shareImage, usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import { GoodToKnow, HowItFits } from "../app/StartPage";
import { useAiOff } from "../app/settings";
import { IS_NATIVE } from "../platform";
import { GUIDES_FAQ } from "../app/public-faq";
import { PAGE_ART, SITE_NAME, guideArt } from "../library/site-meta";
import { GLOSSARY } from "./glossary";
import { RichText, Text } from "../app/RichText";
import { GUIDES_PAGE } from "./messages";
import { localize, t } from "../i18n";
import { GUIDES, guideBySlug, type Guide } from "./guides";
import styles from "./GuidesPage.module.css";
import { Card, PageHeader, Section } from "../ui";

const c = classes(styles);

/** Guides about what only the website has (the AI builder, lessons from a transcript, the SDK), left out of the app's list. */
const WEBSITE_ONLY_GUIDES = new Set([
  "build-a-tool",
  "lessons-to-routines",
  "developers",
]);
const listed = (guide: Guide) =>
  !(IS_NATIVE && WEBSITE_ONLY_GUIDES.has(guide.slug));

function GuideCards({ audience }: { audience: Guide["audience"] }) {
  return (
    <ul className={c("guide-list")} data-testid={`guides-${audience}`}>
      {GUIDES.filter((g) => g.audience === audience && listed(g)).map(
        (guide) => (
          <li key={guide.slug}>
            <Card
              as={Link}
              interactive
              to={`/guides/${guide.slug}`}
              className={c("guide-card")}
            >
              <img
                className={c("guide-art")}
                src={guideArt(guide.slug)}
                alt=""
                width={1200}
                height={630}
                loading="lazy"
                decoding="async"
              />
              <strong>{t(guide.title)}</strong>
              <span>{t(guide.summary)}</span>
              <Icon name="arrow" size={18} />
            </Card>
          </li>
        ),
      )}
    </ul>
  );
}

/** /guides: how the site fits together, the paths through it, then every guide, musicians first. */
export function GuidesPage() {
  const T = localize(GUIDES_PAGE);
  const aiOff = useAiOff();
  usePageMeta(`${T.eyebrow} · ${SITE_NAME}`, T.metaDescription, {
    image: shareImage(PAGE_ART.guides),
  });
  return (
    <main className={c("page guides")}>
      <PageHeader
        className={c("head")}
        eyebrow={T.eyebrow}
        title={T.title}
        lede={
          <>
            <Text>{T.lede}</Text>
            {aiOff ? T.ledeEnd.aiOff : T.ledeEnd.aiOn}
          </>
        }
      />
      <HowItFits />
      {!aiOff &&
        GUIDES_FAQ.map(({ question, answer, slug, label }) => (
          <Section
            key={slug}
            headingId={`faq-${slug}`}
            title={t(question)}
            sub={t(answer)}
          >
            <p>
              <Link to={`/guides/${slug}`}>{t(label)}</Link>
            </p>
          </Section>
        ))}
      <Section
        headingId="guides-musicians"
        title={T.musicians.title}
        sub={T.musicians.intro}
      >
        <GuideCards audience="musicians" />
      </Section>
      <Section headingId="glossary-title" title={T.glossaryTitle}>
        <dl className={c("glossary")} data-testid="glossary">
          {GLOSSARY.map(({ term, meaning }) => (
            <Card pad="sm" key={term}>
              <dt>{t(term)}</dt>
              <dd>{t(meaning)}</dd>
            </Card>
          ))}
        </dl>
      </Section>
      <div className={c("extras")}>
        <GoodToKnow />
        {!IS_NATIVE && (
          <section className={c("dev")} aria-labelledby="guides-developers">
            <h2 id="guides-developers">{T.developersTitle}</h2>
            <GuideCards audience="developers" />
          </section>
        )}
      </div>
    </main>
  );
}

/** /guides/:slug: one guide, with links to the others. */
export function GuidePage() {
  const T = localize(GUIDES_PAGE);
  const { slug = "" } = useParams();
  const guide = guideBySlug(slug);
  usePageMeta(
    guide ? `${t(guide.title)} · ${SITE_NAME}` : T.notFound.metaTitle,
    guide ? t(guide.summary) : "",
    {
      index: Boolean(guide),
      ...(guide ? { image: shareImage(guideArt(guide.slug)) } : {}),
    },
  );
  if (!guide) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          title={T.notFound.title}
          lede={<Link to="/guides">{T.notFound.back}</Link>}
        />
      </main>
    );
  }
  const others = GUIDES.filter(
    (g) => g.slug !== guide.slug && g.audience === guide.audience && listed(g),
  );
  return (
    <main className={c("page narrow guide")} data-testid="guide">
      <PageHeader
        crumbs={[{ label: T.eyebrow, to: "/guides" }]}
        title={t(guide.title)}
        lede={t(guide.summary)}
      >
        <img
          className="search-art"
          src={guideArt(guide.slug)}
          alt={t(guide.title)}
          width={1200}
          height={630}
          decoding="async"
        />
      </PageHeader>
      <RichText blocks={localize(guide.body)} />
      {others.length > 0 && (
        <nav aria-label={T.moreGuides}>
          <h2>{T.moreGuides}</h2>
          <ul>
            {others.map((g) => (
              <li key={g.slug}>
                <Link to={`/guides/${g.slug}`}>{t(g.title)}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </main>
  );
}
