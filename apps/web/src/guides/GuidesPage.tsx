import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { shareImage, usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { GoodToKnow, HowItFits } from "../app/public/StartPage";
import { useAiOff, useUserSettings } from "../app/settings/settings";
import { IS_NATIVE } from "../platform";
import { GUIDES_FAQ } from "../app/credits/public-faq";
import {
  PAGE_ART,
  SITE_NAME,
  guideArt,
} from "../library/practice-pages/site-meta";
import { GLOSSARY } from "./glossary";
import { RichText } from "../app/text/RichText";
import { GUIDES_PAGE } from "./messages";
import { intlLocale, localize, t } from "../i18n";
import { useListedTemplates } from "../library/templates/useTemplateStatus";
import { GUIDE_DATES } from "./dates";
import { TOOL_GUIDES, toolGuidePath } from "./tools/tool-guides";
import { GUIDES, guideBySlug, type Guide } from "./guides";
import { inTheApp } from "./app-words";
import { Art, type Drawing } from "../art/Art";
import {
  bookArt,
  calendarArt,
  checkedArt,
  cloudArt,
  deviceArt,
  fileArt,
  guidesScene,
  lostScene,
  playArt,
  shareArt,
  timerArt,
} from "../art/scenes";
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

/** The guides the page lists: the lessons one once that beta feature is on (the rest work without any). */
function useListed() {
  const lessons = useUserSettings().settings.betaFeatures.includes("lessons");
  return (slug: string) => lessons || slug !== "lessons-to-routines";
}

const GUIDE_ART: Readonly<Record<string, Drawing>> = {
  "build-a-tool": deviceArt,
  "practice-routines": calendarArt,
  "practice-with-a-gap-click": timerArt,
  "send-a-student-an-exercise": checkedArt,
  "three-against-two": timerArt,
  "solo-over-your-own-chords": playArt,
  "slow-down-and-loop-a-song": fileArt,
  "save-and-share": shareArt,
  "lessons-to-routines": checkedArt,
  "your-data": cloudArt,
  developers: fileArt,
};

function GuideCards({ audience }: { audience: Guide["audience"] }) {
  const shown = useListed();
  return (
    <ul className={c("guide-list")} data-testid={`guides-${audience}`}>
      {GUIDES.filter(
        (g) => g.audience === audience && listed(g) && shown(g.slug),
      ).map((guide) => (
        <li key={guide.slug}>
          <Card
            as={Link}
            interactive
            to={`/guides/${guide.slug}`}
            className={c("guide-card")}
          >
            <span className={c("guide-art", "art-box")}>
              <Art drawing={GUIDE_ART[guide.slug] ?? bookArt} />
            </span>
            <strong>{t(guide.title)}</strong>
            <span>{t((IS_NATIVE ? inTheApp(guide) : guide).summary)}</span>
            <Icon name="arrow" size={18} />
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** /guides: how the site fits together, the paths through it, then every guide, musicians first. */
export function GuidesPage() {
  const T = localize(GUIDES_PAGE);
  const aiOff = useAiOff();
  const shown = useListed();
  const { listed: listedTemplate } = useListedTemplates();
  usePageMeta(`${T.eyebrow} · ${SITE_NAME}`, T.metaDescription, {
    image: shareImage(PAGE_ART.guides),
  });
  return (
    <main className={c("page guides")}>
      <PageHeader
        glow="violet"
        className={c("head")}
        eyebrow={T.eyebrow}
        title={T.title}
        art={guidesScene}
        lede={T.lede}
      />
      <HowItFits />
      <Section headingId="guides-musicians" title={T.musicians.title}>
        <GuideCards audience="musicians" />
      </Section>
      <Section headingId="guides-tools" title={T.tools.title}>
        <ul className={c("tool-guides")} data-testid="guides-tools" lang="en">
          {TOOL_GUIDES.filter((guide) => listedTemplate(guide.file)).map(
            (guide) => (
              <li key={guide.file}>
                <Link to={toolGuidePath(guide)}>{guide.title}</Link>
                <span>{guide.summary}</span>
              </li>
            ),
          )}
        </ul>
      </Section>
      {!IS_NATIVE && (
        <Section headingId="guides-developers" title={T.developersTitle}>
          <GuideCards audience="developers" />
        </Section>
      )}
      {/* Answers to look up, not to read through: each folds away under its own heading. */}
      <div className="folds">
        {!aiOff &&
          GUIDES_FAQ.filter(({ slug }) => shown(slug)).map(
            ({ question, answer, slug, label }) => (
              <details key={slug} className="fold">
                <summary>
                  <h2>{t(question)}</h2>
                </summary>
                <p>{t(answer)}</p>
                <p>
                  <Link to={`/guides/${slug}`}>{t(label)}</Link>
                </p>
              </details>
            ),
          )}
        <GoodToKnow />
        <details className="fold" data-testid="glossary-fold">
          <summary>
            <h2>{T.glossaryTitle}</h2>
          </summary>
          <dl className={c("glossary")} data-testid="glossary">
            {GLOSSARY.map(({ term, meaning }) => (
              <Card pad="sm" key={term}>
                <dt>{t(term)}</dt>
                <dd>{t(meaning)}</dd>
              </Card>
            ))}
          </dl>
        </details>
      </div>
    </main>
  );
}

/** The day a guide's words last changed, written out in the reader's language. */
const guideDay = (slug: string) =>
  new Date(
    `${GUIDE_DATES[slug as keyof typeof GUIDE_DATES].updated}T00:00:00Z`,
  ).toLocaleDateString(intlLocale(), { dateStyle: "long", timeZone: "UTC" });

/** /guides/:slug: one guide, with links to the others. */
export function GuidePage() {
  const T = localize(GUIDES_PAGE);
  const { slug = "" } = useParams();
  const words = guideBySlug(slug);
  const guide = useMemo(
    () => (words && IS_NATIVE ? inTheApp(words) : words),
    [words],
  );
  const shown = useListed();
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
          art={lostScene}
          title={T.notFound.title}
          lede={<Link to="/guides">{T.notFound.back}</Link>}
        />
      </main>
    );
  }
  const others = GUIDES.filter(
    (g) =>
      g.slug !== guide.slug &&
      g.audience === guide.audience &&
      listed(g) &&
      shown(g.slug),
  );
  return (
    <main className={c("page narrow guide")} data-testid="guide">
      <PageHeader
        glow="violet"
        art={GUIDE_ART[guide.slug] ?? bookArt}
        crumbs={[{ label: T.eyebrow, to: "/guides" }]}
        title={t(guide.title)}
        lede={t(guide.summary)}
      >
        <p className="muted small" data-testid="guide-byline">
          {t("By {site}. Updated {date}.", {
            site: SITE_NAME,
            date: guideDay(guide.slug),
          })}
        </p>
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
