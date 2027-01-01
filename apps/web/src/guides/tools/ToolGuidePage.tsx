import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Excerpt } from "@practice-lab/protocol";
import { AccuracyLink } from "../../accuracy/AccuracyLink";
import { classes } from "../../app/interaction/classes";
import { scrollBehavior } from "../../app/interaction/motion";
import { LoadFailed, NotFoundPage, useLoad } from "../../app/load";
import { shareImage, usePageMeta } from "../../app/page-meta";
import { useServices } from "../../app/services";
import { useTheme } from "../../app/settings/theme";
import { RichText, Text } from "../../app/text/RichText";
import { usePassageSlot } from "../../excerpts/passage-slot";
import { currentLanguage, intlLocale, t } from "../../i18n";
import { toolGuideFile } from "../../library/practice-pages/practice-routes";
import {
  PRACTICE_PAGES,
  SITE_NAME,
  practiceImageSrc,
  relatedPages,
} from "../../library/practice-pages/seo";
import { TEMPLATES, templateSource } from "../../library/templates/templates";
import { useTemplateLoad } from "../../library/templates/useTemplate";
import { useListedTemplates } from "../../library/templates/useTemplateStatus";
import { ToolFrame, ToolFrameWaiting } from "../../sandbox/ToolFrame";
import { templateOpener } from "../../tool/templates/open-template";
import { useCountOpened } from "../../tool/practice/useCountOpened";
import { useFreePlay } from "../../tool/practice/use-free-play";
import { Button, PageHeader } from "../../ui";
import { loadToolGuide, loadedToolGuide } from "./load";
import { toolGuideOf, toolGuidePath } from "./tool-guides";
import type { ToolGuide } from "./types";
import { useTabOrder, useTwoPlaces } from "./use-two-places";
import styles from "./ToolGuidePage.module.css";

export { loadToolGuide } from "./load";

const c = classes(styles);

/**
 * A tool's guide (/guides/{slug}-guide), in the order Bryan asked for on 31 December: the tool, how to use it and
 * every setting, the tool again, then well below how it works. There is one tool on the page: it goes to the second
 * place once the first is out of view, and back (use-two-places.ts). The words are English in every language so far.
 */
export function ToolGuidePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const file = toolGuideFile(slug);
  const entry = toolGuideOf(file);
  const practice = PRACTICE_PAGES.find((page) => page.file === file);
  const manifest = TEMPLATES.find((one) => one.file === file)?.tool?.manifest;
  const known = entry && practice && manifest ? entry.file : null;
  const { tool, error, retry } = useTemplateLoad(known);
  const words = useLoad(
    () => (known ? loadToolGuide(known) : new Promise<ToolGuide>(() => {})),
    [known],
    { initial: () => (known ? loadedToolGuide(known) : undefined) },
  );
  const { analytics, progress } = useServices();
  const { theme } = useTheme();
  const { listed, state } = useListedTemplates();
  const [excerpt, setExcerpt] = useState<Excerpt | null | undefined>(undefined);
  const passage = usePassageSlot(
    known && manifest?.excerpt ? `template:${known}` : null,
    setExcerpt,
  );
  useCountOpened(Boolean(tool), analytics);
  const freePlay = useFreePlay(
    known && manifest
      ? { key: `template:${known}`, title: manifest.title }
      : null,
  );
  usePageMeta(
    entry
      ? `${entry.searchTitle ?? entry.title} · ${SITE_NAME}`
      : t("Guide not found | Practice Lab"),
    entry?.summary ?? "",
    {
      // As its practice page: a tool an admin hid keeps its guide for those with the link, out of search.
      index: Boolean(known && state(known) === "listed"),
      ...(practice ? { image: shareImage(practiceImageSrc(practice)) } : {}),
    },
  );
  const places = useTwoPlaces();
  const tab = useTabOrder(places);

  if (!known || !entry || !practice || !manifest || tool === null)
    return (
      <NotFoundPage
        detail={t("That guide doesn't exist.")}
        back={{ to: "/guides", label: t("All guides") }}
      />
    );

  const guide = words.value;
  const below = places.place === "below";
  const others = relatedPages(practice, 3, listed).flatMap(
    (page) => toolGuideOf(page.file) ?? [],
  );
  const toTop = () =>
    places.top.current?.scrollIntoView({
      behavior: scrollBehavior(),
      block: "center",
    });

  return (
    <main
      ref={places.page}
      className={c("page tool-guide")}
      data-testid="tool-guide"
    >
      <div className={c("guide-top")} data-guide-top="" tabIndex={-1}>
        <PageHeader
          size="tool"
          crumbs={[{ label: t("Guides"), to: "/guides" }]}
          title={<span lang="en">{entry.title}</span>}
        />
      </div>

      <div ref={places.top} className={c("place place-top")} />
      <div
        ref={places.stage}
        id="guide-tool"
        className={c("tool-stage guide-stage")}
        data-place={places.place}
        data-testid="guide-tool"
        role="group"
        aria-label={manifest.title}
      >
        {below && <TabStop onFocus={tab.before} />}
        {passage.home}
        {tool && (!manifest.excerpt || excerpt !== undefined) ? (
          <ToolFrame
            tool={tool}
            template={templateSource(tool)}
            ownTemplate
            theme={theme}
            progress={progress}
            excerpt={excerpt ?? null}
            onFullPageSlot={passage.onFullPageSlot}
            openPassage={passage.openFile}
            openTool={templateOpener("practice", known, navigate)}
            opensFilesOf={known}
            onActivity={freePlay}
          />
        ) : error ? (
          <LoadFailed
            error={error}
            onRetry={retry}
            what={t("The tool didn't load.")}
          />
        ) : (
          <ToolFrameWaiting title={manifest.title} toolId={manifest.id} />
        )}
        {below && <TabStop onFocus={tab.after} />}
      </div>

      <div className={c("words")} data-guide-text="">
        <p className="muted small">
          <Link to={`/practice/${practice.slug}`}>
            {t("Open {tool} on its own page", { tool: manifest.title })}
          </Link>
          {" · "}
          {t("By {site}. Updated {date}.", {
            site: SITE_NAME,
            date: new Date(`${entry.updated}T00:00:00Z`).toLocaleDateString(
              intlLocale(),
              { dateStyle: "long", timeZone: "UTC" },
            ),
          })}
          {currentLanguage() !== "en" && ` ${t("This guide is in English.")}`}
        </p>
        {guide ? (
          <GuideWords guide={guide} />
        ) : (
          words.error !== undefined && (
            <LoadFailed
              error={words.error}
              onRetry={words.retry}
              what={t("The guide didn't load.")}
            />
          )
        )}
        <div data-guide-end="" tabIndex={-1} />
      </div>

      <section className={c("again")} aria-labelledby="try-again">
        <h2 id="try-again">{t("Try it again")}</h2>
        <div
          ref={places.below}
          className={c("place place-below")}
          data-testid="guide-tool-below"
          // Read out where it shows, though it stays where it was in the document.
          aria-owns={below ? "guide-tool" : undefined}
        >
          {below ? (
            <TabStop onFocus={tab.enter} />
          ) : (
            <p className="muted">
              {t("The tool is at the top of the page.")}{" "}
              <Button size="sm" onClick={toTop}>
                {t("Go to the tool")}
              </Button>
            </p>
          )}
        </div>
      </section>

      <section
        className={c("words tech")}
        data-guide-after=""
        tabIndex={-1}
        aria-labelledby="how-it-works"
        data-testid="guide-tech"
      >
        <h2 id="how-it-works">
          {t("How {tool} works", { tool: manifest.title })}
        </h2>
        {guide && (
          <div lang="en" className={c("text")}>
            <RichText blocks={guide.tech} heading="h3" />
          </div>
        )}
        <AccuracyLink file={known} />
        {(others.length > 0 || practice.guide) && (
          <nav aria-label={t("More guides")}>
            <h2>{t("More guides")}</h2>
            <ul>
              {practice.guide && (
                <li>
                  <Link to={`/guides/${practice.guide.slug}`}>
                    {t(practice.guide.label)}
                  </Link>
                </li>
              )}
              {others.map((other) => (
                <li key={other.file} lang="en">
                  <Link to={toolGuidePath(other)}>{other.title}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </section>
    </main>
  );
}

/** An invisible stop for the Tab key that sends it on (useTabOrder). */
function TabStop({ onFocus }: { onFocus: (event: React.FocusEvent) => void }) {
  return (
    <span
      className={c("tab-stop")}
      tabIndex={0}
      aria-hidden="true"
      data-tab-stop=""
      onFocus={onFocus}
    />
  );
}

/** The guide itself: how to use the tool, every control, how to practise with it, then short answers. */
function GuideWords({ guide }: { guide: ToolGuide }) {
  return (
    <div lang="en" className={c("text")}>
      <p className="lede">
        <Text>{guide.intro}</Text>
      </p>
      <h2>{guide.start.title}</h2>
      <RichText
        blocks={[{ ol: guide.start.steps }, ...(guide.start.after ?? [])]}
        heading="h3"
      />
      <h2 id="settings">Every setting and control</h2>
      {guide.controls.map((group) => (
        <section key={group.title}>
          <h3>{group.title}</h3>
          {group.intro && (
            <p>
              <Text>{group.intro}</Text>
            </p>
          )}
          <dl className={c("controls")}>
            {group.items.map((item) => (
              <div key={item.name}>
                <dt>{item.name}</dt>
                <dd>
                  <Text>{item.text}</Text>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <h2>{guide.practice.title}</h2>
      <RichText blocks={guide.practice.body} heading="h3" />
      <h2>Common questions</h2>
      {guide.questions.map(({ q, a }) => (
        <section key={q}>
          <h3>{q}</h3>
          <p>
            <Text>{a}</Text>
          </p>
        </section>
      ))}
    </div>
  );
}
