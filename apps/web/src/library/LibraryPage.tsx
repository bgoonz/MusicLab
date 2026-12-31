import { Sentence } from "../app/RichText";
import { AppHome } from "./home/AppHome";
import { DailyFive } from "./home/HomeSections";
import { Art } from "../art/Art";
import { buildScene } from "../art/scenes";
import { onToolCollected } from "../workshop/tool-collected";
import type { SetupRecord } from "../services/setups";
import { t, tn } from "../i18n";
import { IS_NATIVE } from "../platform";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import { Link, useNavigate } from "react-router";
import { sayAccountDeleted } from "../app/account-deleted";
import { showNotice } from "../app/undo";
import { useAi } from "../app/ai";
import { AiOptions } from "../app/AiOptions";
import { AiUsage } from "../app/free-ai";
import { explainError } from "../app/load-state";
import { shareImage, usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { useAiOff, useBetaShown, useUserSettings } from "../app/settings";
import {
  moveDeviceLessons,
  moveDeviceProgress,
  moveDeviceTools,
  otherProgressCount,
} from "../services/move";
import { moveCalendarWeeks } from "../services/calendar";
import { moveRecords } from "../services/records";
import { moveDeviceMemory } from "../services/memory";
import type { DrillSource } from "../services/routines";
import {
  suggestPublished,
  sweepOrphansOnce,
  type PublishedTool,
} from "../services/community";
import {
  APP_HOME_DESCRIPTION,
  APP_HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  PAGE_ART,
  SITE_NAME,
} from "./site-meta";
import { TEMPLATES } from "./templates";
import { templatePath } from "./TemplatesPage";
import { matchTemplate } from "./template-match";
import { useListedTemplates } from "./useTemplateStatus";
import { Button, ButtonLink, Card, MicButton, Notice, Section } from "../ui";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import {
  PictureCamera,
  PromptPictureList,
  usePromptImages,
} from "../workshop/PromptPictures";
import { promptWithPictures } from "../workshop/prompt-images";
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
  const { tools, user, device } = services;
  const [deviceCount, setDeviceCount] = useState(0);
  const [moving, setMoving] = useState<string | null>(null);
  // Not told from the message, which is in the musician's language.
  const [moveFailed, setMoveFailed] = useState(false);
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
    let active = true;
    // Your community entries whose tool is gone leave the community (once per app load).
    void sweepOrphansOnce(services.community, user, tools).catch(() => {});
    // Signed in: tools still on this device from guest use can be moved into the account.
    if (!user.isGuest) {
      void Promise.all([
        device.tools.list(),
        device.lessons.list(),
        device.routines.list(),
        device.sessions.list(),
        device.calendar.list(),
        device.excerpts.list(),
        device.videos.list(),
        device.playlists.list(),
        device.scores.list(),
        device.memory.list(),
      ]).then(async (lists) => {
        // Progress saved by templates and community tools counts too (a guest's own tools' progress moves with them).
        const progress = await otherProgressCount(
          device.progress,
          lists[0].map((tool) => tool.id),
        );
        if (active)
          setDeviceCount(
            lists.reduce((count, list) => count + list.length, progress),
          );
      });
    } else setDeviceCount(0);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the other services are rebuilt together with the ones listed
  }, [tools, user.isGuest, device]);

  async function moveToAccount() {
    setMoveFailed(false);
    setMoving(t("Moving…"));
    try {
      // Remember renamed tools across attempts, so a retry after a failure still links lessons and
      // routines to the right copies.
      const key = `practice-lab:move-renames:${user.id}`;
      const renamed = new Map<string, string>(
        Object.entries(
          JSON.parse(localStorage.getItem(key) ?? "{}") as Record<
            string,
            string
          >,
        ),
      );
      const remember = () =>
        localStorage.setItem(key, JSON.stringify(Object.fromEntries(renamed)));
      await moveDeviceTools(
        device,
        { tools, progress: services.progress },
        (done, total) => {
          remember();
          setMoving(t("Moving tool {done} of {total}…", { done, total }));
        },
        renamed,
      );
      remember();
      for (const playlist of await device.playlists.list()) {
        if (!(await services.playlists.get(playlist.id)))
          await services.playlists.save(playlist);
        await device.playlists.remove(playlist.id);
      }
      // What templates and community tools saved (the guest's own tools' progress moved with them).
      await moveDeviceProgress(device.progress, services.progress);
      await moveDeviceLessons(device.lessons, services.lessons, renamed);
      // Lesson scores stay on this device; the account takes them over (lessons keep their ids).
      await moveRecords(device.scores, services.scores);
      const follow = (source: DrillSource): DrillSource =>
        source.kind === "tool" && renamed.has(source.id)
          ? { kind: "tool", id: renamed.get(source.id)! }
          : source;
      // Free play names its tool by its progress key ("tool:<id>").
      const followKey = (toolKey: string) => {
        const id = toolKey.replace(/^tool:/, "");
        return renamed.has(id) ? `tool:${renamed.get(id)!}` : toolKey;
      };
      await moveRecords(device.routines, services.routines, (r) => ({
        ...r,
        drills: r.drills.map((d) => ({ ...d, source: follow(d.source) })),
      }));
      await moveRecords(device.sessions, services.sessions, (s) => ({
        ...s,
        drills: s.drills.map((d) => ({ ...d, source: follow(d.source) })),
        ...(s.freePlay && {
          freePlay: { ...s.freePlay, tool: followKey(s.freePlay.tool) },
        }),
      }));
      await moveCalendarWeeks(device.calendar, services.calendar);
      await moveRecords(device.excerpts, services.excerpts);
      // Setups (their state moved with the rest of the progress, under setup:<id>).
      await moveRecords(
        device.setups,
        services.setups,
        (setup): SetupRecord =>
          setup.tool.kind === "saved" && renamed.has(setup.tool.id)
            ? {
                ...setup,
                tool: { kind: "saved", id: renamed.get(setup.tool.id)! },
              }
            : setup,
      );
      // What tools kept with lab.memory: items into the account, files handed to it on this device.
      await moveDeviceMemory(
        { records: device.memory, files: device.memoryFiles },
        { records: services.memory, files: services.memoryFiles },
        renamed,
      );
      for (const video of await device.videos.list()) {
        if (!(await services.videos.get(video.id)))
          await services.videos.save(video);
        await device.videos.remove(video.id);
      }
      localStorage.removeItem(key);
      setDeviceCount(0);
      setMovedCount((n) => n + 1);
      setMoving(null);
    } catch (error) {
      setMoveFailed(true);
      setMoving(
        t("Couldn't move everything: {error}", {
          error: explainError(error),
        }),
      );
    }
  }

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
                  if (event.key === "Enter" && !event.shiftKey) {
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

      {deviceCount > 0 && (
        <Notice
          data-testid="move-banner"
          action={
            <>
              <Button
                variant="primary"
                disabled={moving !== null && !moveFailed}
                onClick={() => void moveToAccount()}
              >
                {t("Move to my account")}
              </Button>
              {moving && <span className={c("muted small")}>{moving}</span>}
            </>
          }
        >
          {tn(
            deviceCount,
            "{count} item is saved only on this device from before you signed in.",
            "{count} items are saved only on this device from before you signed in.",
          )}
        </Notice>
      )}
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
  const [published, setPublished] = useState<PublishedTool[] | null>(null);
  const [debounced, setDebounced] = useState(request);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(request), 400);
    return () => clearTimeout(timer);
  }, [request]);
  useEffect(() => {
    if (published !== null || debounced.trim().length < 6) return;
    void community
      .list()
      .then(setPublished)
      .catch(() => setPublished([]));
  }, [community, debounced, published]);
  const found = published ? suggestPublished(published, debounced) : [];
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
