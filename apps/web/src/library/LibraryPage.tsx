import { isEnter } from "@practice-lab/protocol";
import { Sentence } from "../app/text/RichText";
import { AppHome } from "./home/AppHome";
import { DailyFive } from "./home/HomeSections";
import { Art } from "../art/Art";
import { buildScene } from "../art/scenes";
import { onToolCollected } from "../workshop/build/tool-collected";
import { t } from "../i18n";
import { IS_NATIVE } from "../platform";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import { Link, useNavigate } from "react-router";
import { sayAccountDeleted } from "../app/account/account-deleted";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import { useAi } from "../app/ai/ai";
import { AiOptions } from "../app/ai/AiOptions";
import { AiUsage } from "../app/ai/free-ai";
import { MoveBanner } from "../app/account/move-to-account";
import { shareImage, usePageMeta } from "../app/page-meta";
import { useBlocking } from "../community/blocking";
import { useServices } from "../app/services";
import { useAiOff, useBetaShown, useUserSettings } from "../app/settings/settings";
import {
  suggestPublished,
  sweepOrphansOnce,
  type CommunityCard,
} from "../services/community/community";
import {
  APP_HOME_DESCRIPTION,
  APP_HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  PAGE_ART,
  SITE_NAME,
} from "./practice-pages/site-meta";
import { TEMPLATES } from "./templates/templates";
import { templatePath } from "./templates/TemplatesPage";
import { matchTemplate } from "./templates/template-match";
import { useListedTemplates } from "./templates/useTemplateStatus";
import { Button, ButtonLink, Card, MicButton, Notice, Section } from "../ui";
import { Icon } from "../app/frame/icons";
import { classes } from "../app/interaction/classes";
import {
  PictureCamera,
  PromptPictureList,
  usePromptImages,
} from "../workshop/request/PromptPictures";
import { promptWithPictures } from "../workshop/request/prompt-images";
import styles from "./LibraryPage.module.css";
import { BuildOnWebsite } from "./BuildOnWebsite";
import { TOOLS_NAV } from "../app/nav";

const c = classes(styles);

const HomeIntro = lazyChunk(
  () => import("./HomeIntro"),
  (m) => m.HomeIntro,
);

/**
 * Home. The website's is two sections (Bryan, 19 December): Build your own, the thing that sets the site
 * apart, and Start practicing. Routines, setups and your tools are on Your tools (/tools), linked at the top.
 * The app has no builder, so its home starts practice and lists your things (home/AppHome.tsx).
 */
export function LibraryPage() {
  usePageMeta(
    t(IS_NATIVE ? APP_HOME_TITLE : HOME_TITLE),
    t(IS_NATIVE ? APP_HOME_DESCRIPTION : HOME_DESCRIPTION),
    { image: shareImage(PAGE_ART.home) },
  );
  const aiOff = useAiOff();
  const lessons = useBetaShown("lessons");
  const services = useServices();
  const { tools, user } = services;
  const ai = useAi();
  const navigate = useNavigate();
  // Goes up when guest items moved into the account, so the app's home reads its tools again.
  const [movedCount, setMovedCount] = useState(0);
  // Or when a build whose page was closed was just saved.
  useEffect(() => onToolCollected(() => setMovedCount((n) => n + 1)), []);
  const [prompt, setPrompt] = useState("");
  const pictures = usePromptImages();
  // "Paste lesson notes" only where Lessons is turned on (Settings → Beta features).
  const lessonsOn =
    useUserSettings().settings.betaFeatures.includes("lessons") && lessons;

  useEffect(
    () => sayAccountDeleted(() => showNotice(t("Your account was deleted."))),
    [],
  );

  useEffect(() => {
    // Your community entries whose tool is gone leave the community (once per app load).
    void sweepOrphansOnce(services.community, user, tools).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the other services are rebuilt together with the ones listed
  }, [tools, user.isGuest]);

  function build(text = prompt) {
    const request = promptWithPictures(text, pictures.images.length);
    if (!request || pictures.busy) return;
    navigate("/new", {
      state: {
        prompt: request,
        ...(pictures.images.length ? { images: pictures.images } : {}),
      },
    });
  }

  return (
    <main className={c("page library page-glow")}>
      <h1 className="sr-only">
        {t("{site}: start practicing", { site: SITE_NAME })}
      </h1>
      {/* The builder is what sets the site apart: first on home (Bryan, 18 December). The heading names
          the section, the label the box; no picture hint or sign-in note (Bryan, 19 December: Build asks to sign in). */}
      {!aiOff && (
        <Section
          title={t("Build")}
          headingId="build-title"
          className={c("home-block")}
          action={!IS_NATIVE && <YourToolsLink />}
        >
          <Card
            as="form"
            className={c("hero-form")}
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              build();
            }}
            onDragOver={pictures.onDragOver}
            onDrop={pictures.onDrop}
          >
            <label htmlFor="hero-prompt" id="hero-title">
              {t("Build your own music tool")}
            </label>
            <div className={c("prompt-box")}>
              <textarea
                id="hero-prompt"
                data-testid="hero-prompt"
                rows={3}
                value={prompt}
                placeholder={t(
                  "e.g. Practice switching between G, C and D chords with a countdown",
                )}
                onChange={(event) => setPrompt(event.target.value)}
                onPaste={pictures.onPaste}
                onKeyDown={(event) => {
                  if (isEnter(event) && !event.shiftKey) {
                    event.preventDefault();
                    build();
                  }
                }}
              />
              <span className={c("prompt-tools")}>
                <MicButton
                  value={prompt}
                  onChange={setPrompt}
                  label={t("Speak your idea")}
                />
                <PictureCamera
                  images={pictures.images}
                  busy={pictures.busy}
                  add={pictures.add}
                />
              </span>
            </div>
            <PromptPictureList
              images={pictures.images}
              error={pictures.error}
              remove={pictures.remove}
            />
            <div className={c("hero-actions")}>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className={c("build-button")}
                data-testid="hero-build"
                disabled={
                  pictures.busy ||
                  !promptWithPictures(prompt, pictures.images.length)
                }
              >
                {t("Build tool")} <Icon name="arrow" size={18} />
              </Button>
              {lessonsOn && (
                <ButtonLink
                  to="/lessons/new"
                  size="lg"
                  icon={<Icon name="lessons" size={18} />}
                  data-testid="hero-lesson-notes"
                >
                  {t("Paste lesson notes")}
                </ButtonLink>
              )}
              {/* Which model and who pays: only for people who have a choice to make. */}
              {(ai.canPay.build.key || ai.canPay.build.credits) && (
                <AiOptions kind="build" />
              )}
            </div>
            <Art drawing={buildScene} className={c("hero-art")} />
          </Card>
          <TemplateSuggestion request={prompt} onBuildAnyway={() => build()} />
          <CommunitySuggestions request={prompt} />
          {ai.keySource === "none" && !user.isGuest && (
            <AiUsage kind="build" compact />
          )}
        </Section>
      )}
      {/* No Build heading to sit beside: Your tools gets its own row. */}
      {aiOff && !IS_NATIVE && (
        <div className={c("your-tools-row")}>
          <YourToolsLink />
        </div>
      )}
      {/* The website's home is these two sections (Bryan, 19 December). What you've made and used is one
          press away, on Your tools. The app has no builder, so its home lists them itself. */}
      {IS_NATIVE ? <AppHome attempt={movedCount} /> : <DailyFive bright />}
      {IS_NATIVE && <BuildOnWebsite />}

      {user.isGuest && !IS_NATIVE && (
        <Suspense fallback={null}>
          <HomeIntro aiOff={aiOff} />
        </Suspense>
      )}

      <MoveBanner onMoved={() => setMovedCount((n) => n + 1)} />
    </main>
  );
}

/**
 * Your tools (/tools): what you've made, your routines and what you used last. The Library links it here,
 * beside Build, instead of the sidebar (Bryan, 20 December). The app's home lists those things itself.
 */
function YourToolsLink() {
  return (
    <ButtonLink to={TOOLS_NAV.to} data-testid={TOOLS_NAV.testId}>
      {t(TOOLS_NAV.label)} <Icon name="arrow" size={16} />
    </ButtonLink>
  );
}

/**
 * Before building: a template that already does what's being typed. Opening it is free and needs no
 * sign-in; building anyway stays one click away. A plain keyword match, no AI.
 */
function TemplateSuggestion({
  request,
  onBuildAnyway,
}: {
  request: string;
  onBuildAnyway: () => void;
}) {
  const [debounced, setDebounced] = useState(request);
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(request), 300);
    return () => clearTimeout(timer);
  }, [request]);
  // Only templates this visitor can see in the catalog (none an admin hid or deleted).
  const { listed } = useListedTemplates();
  const found = useMemo(
    () =>
      matchTemplate(
        TEMPLATES.filter((t) => listed(t.file)),
        debounced,
      ),
    [debounced, listed],
  );
  if (!found?.tool || dismissed === found.file || !request.trim()) return null;
  return (
    <Notice role="status" data-testid="template-suggestion">
      <p>
        <Sentence
          text={t("{title} already does this.")}
          title={<strong>{found.tool.manifest.title}</strong>}
        />{" "}
        {t(found.tool.manifest.description)}
      </p>
      <div className={c("row suggestion-actions")}>
        <ButtonLink
          to={templatePath(found.file)}
          variant="primary"
          data-testid="template-suggestion-open"
        >
          {t("Open it")}{" "}
          <span className={c("suggestion-note")}>{t("free, no sign-in")}</span>
        </ButtonLink>
        <Button
          data-testid="template-suggestion-build"
          onClick={() => {
            setDismissed(found.file);
            onBuildAnyway();
          }}
        >
          {t("Build my own anyway")}
        </Button>
      </div>
    </Notice>
  );
}

/** Before building: published tools that already look like the request, to try first. */
function CommunitySuggestions({ request }: { request: string }) {
  const { community } = useServices();
  const { isBlocked } = useBlocking();
  const [published, setPublished] = useState<CommunityCard[] | null>(null);
  const [debounced, setDebounced] = useState(request);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(request), 400);
    return () => clearTimeout(timer);
  }, [request]);
  useEffect(() => {
    if (published !== null || debounced.trim().length < 6) return;
    void community
      .cards()
      .then(setPublished)
      .catch(() => setPublished([]));
  }, [community, debounced, published]);
  const found = published
    ? suggestPublished(
        published.filter((tool) => !isBlocked(tool.ownerId)),
        debounced,
      )
    : [];
  if (!found.length) return null;
  return (
    <p className={c("small")} data-testid="community-suggestions">
      {t("Already in the community:")}{" "}
      {found.map((tool, i) => (
        <span key={tool.id}>
          {i > 0 && ", "}
          <Link to={`/community/${tool.id}`}>{tool.title}</Link>
        </span>
      ))}
      . {t("Try one, or build your own.")}
    </p>
  );
}
