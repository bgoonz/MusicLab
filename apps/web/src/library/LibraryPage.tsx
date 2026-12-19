import { Sentence, Text } from "../app/RichText";
import { onToolRestored } from "../tool/tool-events";
import { continueList } from "./home/continue-list";
import { DailyFive, HomeContinue, HomeRoutines } from "./home/HomeSections";
import { YourSetups } from "./home/YourSetups";
import type { SetupRecord } from "../services/setups";
import { t, tn } from "../i18n";
import { LoadingStatus } from "../ui/LoadingStatus";
import { IS_NATIVE } from "../platform";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import { Link, useNavigate } from "react-router";
import { useAi } from "../app/ai";
import { AiUsage } from "../app/free-ai";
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
import { moveDeviceMemory, savedByTool } from "../services/memory";
import type { DrillSource, SessionRecord } from "../services/routines";
import { lastOpened, recentTools } from "../services/recent";
import { lastPracticedByTool } from "../services/practiced";
import {
  listLibrary,
  remainingDeleted,
  type ToolRecord,
} from "../services/tools";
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
import { TEMPLATE_IDS, TEMPLATES } from "./templates";
import { templatePath } from "./TemplatesPage";
import { matchTemplate } from "./template-match";
import { useListedTemplates } from "./useTemplateStatus";
import { byNewest, toolSource } from "./shelf";
import { ToolCard, ToolList } from "./ToolCard";
import { Button, ButtonLink, Card, Notice, Section } from "../ui";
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
import { MyFilesRow } from "../files/MyFilesRow";
import { LoadFailed, pageRead } from "../app/load";

const c = classes(styles);

const HomeIntro = lazyChunk(
  () => import("./HomeIntro"),
  (m) => m.HomeIntro,
);

const PREVIEW_COUNT = 5;

/**
 * Home starts practice (U4 of docs/plans/intuitive-app.md), top to bottom: Build your own (web only; Bryan,
 * 18 December: the builder is what sets the site apart), Continue, Start practicing (the daily five), Your
 * routines, Your tools. The lesson story lives in its guide.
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
  const ai = useAi();
  const navigate = useNavigate();
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  // Your tools' read failing says why with Retry; it used to stay "Loading your tools…" (pass 3, E-4).
  const [mineError, setMineError] = useState<unknown>(null);
  const [mineAttempt, setMineAttempt] = useState(0);
  // How many tools wait in Recently deleted (on Your tools), after purging the ones past 30 days.
  const [deletedCount, setDeletedCount] = useState(0);
  const [prompt, setPrompt] = useState("");
  const pictures = usePromptImages();
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  // The practice record: "Practiced" on your tools' cards, and Continue across devices.
  const [sessionList, setSessionList] = useState<SessionRecord[]>([]);
  const practiced = useMemo(
    () => lastPracticedByTool(sessionList),
    [sessionList],
  );
  // "Paste lesson notes" only where Lessons is turned on (Settings → Beta features).
  const lessonsOn =
    useUserSettings().settings.betaFeatures.includes("lessons") && lessons;

  useEffect(() => {
    let live = true;
    services.sessions.list().then(
      (list) => live && setSessionList(list),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [services.sessions]);

  // Undo on a deleted tool's message puts it back: list it again.
  useEffect(() => onToolRestored(() => setMineAttempt((n) => n + 1)), []);

  useEffect(() => {
    setMine(null);
    setMineError(null);
    let active = true;
    setDeletedCount(0);
    pageRead(() => listLibrary(tools)).then(
      (library) => {
        if (!active) return;
        setMine(library.active);
        if (library.deleted.length)
          void remainingDeleted(
            tools,
            savedByTool(
              services.progress,
              services.memory,
              services.memoryFiles,
            ),
            library.deleted,
          ).then(
            (list) => {
              if (active) setDeletedCount((count) => count + list.length);
            },
            () => {},
          );
      },
      (e: unknown) => {
        if (active) setMineError(e ?? new Error("No answer"));
      },
    );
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
  }, [tools, user.isGuest, device, mineAttempt]);

  async function moveToAccount() {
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
      await moveRecords(device.routines, services.routines, (r) => ({
        ...r,
        drills: r.drills.map((d) => ({ ...d, source: follow(d.source) })),
      }));
      await moveRecords(device.sessions, services.sessions, (s) => ({
        ...s,
        drills: s.drills.map((d) => ({ ...d, source: follow(d.source) })),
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
      setMine(await tools.list());
      setMoving(null);
    } catch (error) {
      setMoving(
        t("Couldn't move everything: {error}", {
          error: (error as Error).message,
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

  const preview = [...(mine ?? [])].sort(byNewest).slice(0, PREVIEW_COUNT);
  // Continue: tools opened on this device and the practice record, minus your tools that are gone.
  const continueItems = useMemo(
    () =>
      continueList(recentTools(user.id), sessionList, (key) =>
        key.startsWith("tool:") && mine !== null
          ? mine.some((tool) => `tool:${tool.id}` === key)
          : true,
      ),
    [user.id, sessionList, mine],
  );

  return (
    <main className={c("page library")}>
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
              <PictureCamera
                images={pictures.images}
                busy={pictures.busy}
                add={pictures.add}
              />
            </div>
            <PromptPictureList
              images={pictures.images}
              error={pictures.error}
              remove={pictures.remove}
            />
            <div className={c("hero-actions")}>
              {lessonsOn && (
                <ButtonLink
                  to="/lessons/new"
                  icon={<Icon name="lessons" size={18} />}
                  data-testid="hero-lesson-notes"
                >
                  {t("Paste lesson notes")}
                </ButtonLink>
              )}
              <Button
                type="submit"
                className={c("build-button")}
                data-testid="hero-build"
                disabled={
                  pictures.busy ||
                  !promptWithPictures(prompt, pictures.images.length)
                }
              >
                {t("Build tool")} <Icon name="arrow" size={18} />
              </Button>
            </div>
          </Card>
          <TemplateSuggestion request={prompt} onBuildAnyway={() => build()} />
          <CommunitySuggestions request={prompt} />
          {ai.keySource === "none" && !user.isGuest && (
            <AiUsage kind="build" compact />
          )}
        </Section>
      )}
      <HomeContinue items={continueItems} />
      <DailyFive firstVisit={continueItems.length === 0} />
      {/* My files has no tab (Bryan, 16 December): its row sits here, in the app's first screen. */}
      {IS_NATIVE && <MyFilesRow />}
      {/* D2: routines for everyone, in the app too (Bryan, 17 December: "Show to everyone"). */}
      <HomeRoutines myTools={mine ?? []} />
      {/* Named setups (docs/features/setups.md): only once there is one. */}
      <YourSetups myTools={mine} />

      <Section
        title={t("Your tools")}
        headingId="mine-title"
        className={c("home-block")}
        action={
          mine !== null && mine.length > 0 ? (
            <span className={c("count")}>
              {tn(mine.length, "{count} tool", "{count} tools")}
            </span>
          ) : undefined
        }
      >
        {mineError ? (
          <LoadFailed
            error={mineError}
            onRetry={() => setMineAttempt((n) => n + 1)}
            what={t("Your tools didn't load.")}
          />
        ) : mine === null ? (
          <LoadingStatus>{t("Loading your tools…")}</LoadingStatus>
        ) : mine.length === 0 ? (
          <p className={c("mine-empty")} data-testid="mine-empty">
            {IS_NATIVE
              ? t("Tools you save are kept here.")
              : t("Tools you build, customize or import are saved here.")}
          </p>
        ) : (
          <ToolList data-testid="my-tools" id="my-tools">
            {preview.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                source={toolSource(tool.basedOn, TEMPLATE_IDS)}
                lastPracticed={practiced.get(`tool:${tool.id}`)}
                lastOpened={opened.get(`/t/${tool.id}`)}
                onDeleted={() => {
                  setMine(
                    (list) => list?.filter((t) => t.id !== tool.id) ?? null,
                  );
                  setDeletedCount((n) => n + 1);
                }}
              />
            ))}
          </ToolList>
        )}
        {(mine?.length ?? 0) > 0 || deletedCount > 0 ? (
          <div className={c("mine-links")}>
            {mine !== null && mine.length > 0 && (
              <ButtonLink to="/tools" data-testid="show-more-tools">
                {t("Go to the rest of your tools")}{" "}
                <Icon name="arrow" size={16} />
              </ButtonLink>
            )}
            {deletedCount > 0 && (
              <Link
                to="/tools#recently-deleted"
                className={c("deleted-link")}
                data-testid="recently-deleted-link"
              >
                {t("Recently deleted ({count}): restore a tool", {
                  count: deletedCount,
                })}
              </Link>
            )}
          </div>
        ) : null}
      </Section>

      {aiOff && (
        <p className={c("muted more-links")} data-testid="hero-no-ai">
          <Text>
            {t(
              "Find more in the [community](/community), or see [how it all fits together](/guides).",
            )}
          </Text>
          {lessonsOn && (
            <>
              {" "}
              <Text>
                {t(
                  "Had a lesson? [Keep your notes](/lessons/new) next to your practice.",
                )}
              </Text>
            </>
          )}
        </p>
      )}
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
                disabled={moving !== null && !moving.startsWith("Couldn't")}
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
