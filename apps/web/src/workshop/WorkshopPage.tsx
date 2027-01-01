import {
  ToolFileError,
  parseToolFile,
  serializeToolFile,
  type Excerpt,
  type Tool,
} from "@practice-lab/protocol";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router";
import { useBuildPoolStatus, useAi, useModels } from "../app/ai/ai";
import { useAiOff } from "../app/settings/settings";
import { useServices } from "../app/services";
import { useTheme } from "../app/settings/theme";
import type { LessonLink } from "../services/lessons/lesson-link";
import { downloadTool } from "../library/export/files";
import type { LessonRecord } from "../services/lessons/lessons";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useThumbnailCapture } from "../tool/useThumbnailCapture";
import {
  ExcerptPicker,
  type PassageFileOpener,
} from "../excerpts/ExcerptPicker";
import { PermissionBadges } from "../tool/PermissionBadges";
import { AiBar } from "./request/AiBar";
import { AiProgress } from "../app/ai/AiProgress";
import { usePromptImages } from "./request/PromptPictures";
import { COST_WAIT_MS, withTotal } from "./build/run-cost";
import { oneAtATime } from "./build/one-at-a-time";
import { useGeneration } from "./build/useGeneration";
import { useLessonLink } from "./useLessonLink";
import { useToolRun } from "./useToolRun";
import { hasTypedCode, useToolVersions } from "./useToolVersions";
import {
  keepTyped,
  stillWaiting,
  typedBeforePaying,
  typedOn,
} from "./request/typed-request";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { Badge, Button, Card, Notice, PageHeader, type Crumb } from "../ui";
import styles from "./WorkshopPage.module.css";
import {
  buildUnderWay,
  useWorkshopPresence,
} from "../services/ai/builds/build-history";
import { loadPausedBuild } from "../services/ai/builds/paused-build";
import { loadUnsavedBuilds } from "../services/ai/builds/unsaved-build";
import { SignInNudge } from "../app/account/SignInNudge";
import { useDeleteTool } from "../tool/useDeleteTool";
import { useLeaveWarning } from "../app/frame/leave-warning";
import { PageLoadFailed, PageLoading, useSlow } from "../app/load";
import { plainMessage } from "../app/load-state";
import { MissingItem, deviceTool } from "../app/account/MissingItem";
import { t } from "../i18n";

const c = classes(styles);

const CODE_KEY = "practice-lab:workshop-code";
/** Whether the code was left open; a browser that blocks storage starts with it closed. */
function codeWasOpen(): boolean {
  try {
    return localStorage.getItem(CODE_KEY) === "open";
  } catch {
    return false;
  }
}
/** Where the AI panel stands beside the tool instead of under it (WorkshopPage.module.css). */
const BESIDE = "(min-width: 1200px)";
/** The run status badge: green while running, red when the sandbox had to stop it. */
const STATUS_TONES: Record<string, "good" | "bad"> = {
  running: "good",
  unresponsive: "bad",
  navigated: "bad",
  unavailable: "bad",
};

/** What another page sends to /new with its link. */
type Handoff = {
  prompt?: string;
  lesson?: string;
  lessonLink?: LessonLink;
  images?: string[];
};

/**
 * /new opens the Workshop only with something to do: a request from the Library's box, a lesson or the
 * planner, a build to finish (running, paused for credits, or not saved yet), or `?code`, for a tool
 * written or pasted as code. An empty /new was a second copy of the Library's box, so it goes there
 * (Bryan, 19 December 2026).
 */
export function WorkshopPage() {
  const { user } = useServices();
  const location = useLocation();
  // Decided on arriving at an address, not again while there: the request leaves the address once it runs.
  const decide = () => {
    if (location.pathname !== "/new") return false;
    const params = new URLSearchParams(location.search);
    const handoff = location.state as Handoff | null;
    return !(
      handoff?.prompt ||
      handoff?.lessonLink ||
      params.has("code") ||
      params.has("credits") ||
      typedBeforePaying("/new") ||
      loadPausedBuild(user.id, "/new") ||
      loadUnsavedBuilds(user.id, "/new").length ||
      buildUnderWay(user.id)
    );
  };
  const [gate, setGate] = useState(() => ({
    path: location.pathname,
    empty: decide(),
  }));
  if (gate.path !== location.pathname)
    setGate({ path: location.pathname, empty: decide() });
  return gate.empty ? <Navigate to="/" replace /> : <Workshop />;
}

/**
 * Build and change tools: AI prompt, live sandbox, tool file editor and console. Works on a new
 * tool (/new), one of yours (/t/:id/edit) or a template (/templates/:file/edit). Every result is
 * saved as a version; changing a template saves your own copy.
 *
 * The parts live in hooks: useToolRun (sandbox and console), useToolVersions (what's open and its
 * versions), useGeneration (AI builds and automatic fixes) and useLessonLink.
 */
function Workshop() {
  usePageMeta(
    "Build a tool | Practice Lab",
    "Describe what you want to practice and AI builds a tool for it.",
    { index: false },
  );
  const { id, file } = useParams();
  const location = useLocation();
  // Builds that finish while the Workshop is open show here; elsewhere the app announces them.
  useWorkshopPresence();
  const navigate = useNavigate();
  const { progress, lessons } = useServices();
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  const ai = useAi();
  const models = useModels();
  const aiOff = useAiOff();
  const { theme } = useTheme();

  /** A passage of music for tools with "excerpt": true (see ExcerptPicker). */
  const [excerpt, setExcerpt] = useState<Excerpt | null>(null);
  const passageFile = useRef<PassageFileOpener | null>(null);
  const openPassage = useCallback(
    async (file: File) => passageFile.current?.(file),
    [],
  );
  const [source, setSource] = useState("");
  // The text last run or shown: when the editor differs, the typed code isn't in a saved version yet.
  const [cleanSource, setCleanSource] = useState("");
  const { dialog: leaveDialog } = useLeaveWarning(source !== cleanSource);
  const editor = useRef({ source, cleanSource });
  editor.current = { source, cleanSource };
  /**
   * Code typed on while the tool it came from was saved as a copy still names the original: `from`. It is the
   * copy's, `to`, so running it changes that one and doesn't make another.
   */
  const typedFor = useRef<{ from: string; to: string } | null>(null);
  const typedOnFor = (from: string | undefined, to: string) => {
    if (from && from !== to && typedFor.current?.to !== to)
      typedFor.current = { from, to };
  };
  /** An AI result arrived while the editor held typed code: the typed code stayed. */
  const [typedKept, setTypedKept] = useState(false);
  const [parseError, setParseError] = useState("");
  // The code editor and console stay out of the way unless you open them; the choice is remembered.
  const [showCode, setShowCodeState] = useState(
    () =>
      codeWasOpen() ||
      (location.pathname === "/new" &&
        new URLSearchParams(location.search).has("code")),
  );
  const setShowCode = (open: boolean) => {
    setShowCodeState(open);
    try {
      localStorage.setItem(CODE_KEY, open ? "open" : "closed");
    } catch {
      // The browser keeps nothing for this site: open or closed for now, just not remembered.
    }
  };

  const handoff = location.state as Handoff | null;
  // Read once: the box notes what it says from then on.
  const [before] = useState(() => ({
    edited: typedOn(location.key),
    paid: typedBeforePaying(location.pathname),
  }));
  const pendingPrompt = useRef<string | null>(
    handoff?.prompt
      ? stillWaiting(handoff.prompt, before.edited?.prompt ?? handoff.prompt)
      : null,
  );
  const pendingLesson = useRef<string | null>(
    (handoff && before.edited?.lesson) ?? handoff?.lesson ?? null,
  );
  const pictures = usePromptImages(handoff?.images);
  const imagesNow = useRef(pictures.images);
  imagesNow.current = pictures.images;
  /** Building for a lesson's plan item: the first tool built is linked to it. */
  const {
    building: lessonLink,
    failure: linkFailure,
    link: linkToLesson,
    next: lessonForNext,
  } = useLessonLink(handoff?.lessonLink ?? before.paid?.lessonLink ?? null);
  const lessonNow = useRef(lessonForNext);
  lessonNow.current = lessonForNext;
  const keyAsked = useRef(false);
  // Signing in swaps this page for a moment (the tool may have to move into the account first): what was
  // typed comes back with it, on the same address.
  const typed = useRef(before.paid);
  const at = useRef(location);
  at.current = location;
  const onTyped = useCallback((prompt: string, lesson: string) => {
    const { key: entry, pathname: path } = at.current;
    const lessonLink = lessonNow.current();
    typed.current = {
      entry,
      path,
      prompt,
      lesson,
      ...(lessonLink ? { lessonLink } : {}),
    };
    keepTyped(typed.current);
    // A request still waiting for AI is the one in the box now.
    pendingPrompt.current = stillWaiting(pendingPrompt.current, prompt);
    pendingLesson.current = lesson || null;
  }, []);
  const typedHere =
    typed.current?.path === location.pathname ? typed.current : null;
  const [savedLessons, setSavedLessons] = useState<LessonRecord[]>([]);

  useEffect(() => {
    void lessons
      .list()
      .then(setSavedLessons)
      .catch(() => setSavedLessons([]));
  }, [lessons]);

  const run = useToolRun();
  const { tool, running, runKey, statusLabel, logs, errorLines, onEvent } = run;
  const { start: startTool, clear: clearTool } = run;
  const shownId = useRef<string | undefined>(undefined);
  shownId.current = tool?.manifest.id;
  const previewing = tool && running;

  const startRun = useCallback(
    (next: Tool) => {
      setParseError("");
      startTool(next);
    },
    [startTool],
  );

  /** Put a tool in the editor and run it; null empties the workshop. */
  const show = useCallback(
    (next: Tool | null) => {
      setTypedKept(false);
      typedFor.current = null;
      if (!next) {
        setSource("");
        setCleanSource("");
        clearTool();
        return;
      }
      const text = serializeToolFile(next);
      setSource(text);
      setCleanSource(text);
      startRun(next);
    },
    [startRun, clearTool],
  );

  /** Run an AI result, or the version Undo went back to. Code typed and not run yet stays in the editor. */
  const showResult = useCallback(
    (next: Tool) => {
      const { source, cleanSource } = editor.current;
      if (!hasTypedCode(source, cleanSource)) return show(next);
      setCleanSource(serializeToolFile(next));
      typedOnFor(shownId.current, next.manifest.id);
      setTypedKept(true);
      startRun(next);
    },
    [show, startRun],
  );

  const {
    subject,
    retry,
    version,
    review,
    save,
    saveEdited,
    keep,
    undo,
    editable,
  } = useToolVersions({ id, file, show, showResult });
  const slow = useSlow(subject.kind === "loading", `${id}:${file}`);
  const [deciding, setDeciding] = useState(false);
  async function decide(action: () => Promise<void>) {
    setDeciding(true);
    setGen((g) => ({ ...g, error: undefined }));
    try {
      await action();
    } catch (error) {
      setGen((g) => ({ ...g, error: plainMessage(error) }));
    } finally {
      setDeciding(false);
    }
  }
  const generation = useGeneration({
    save,
    show: showResult,
    watch: run.watch,
    linkCreated: linkToLesson,
    loading: subject.kind === "loading",
    picturesUsed: pictures.clear,
  });
  const { state: gen, setState: setGen } = generation;
  // A tool built with AI gets its card picture the first time each new version runs here.
  const snapshot = useThumbnailCapture(
    subject.kind === "saved" ? subject.record : null,
    tool,
    (run, cost) => setGen((state) => withTotal(state, run, cost)),
  );
  // No picture came of it (the tool never ran, or it is taking too long): say what is known.
  const { costRun, costPending } = gen;
  useEffect(() => {
    if (!costPending) return;
    const timer = setTimeout(
      () => setGen((state) => withTotal(state, costRun)),
      COST_WAIT_MS,
    );
    return () => clearTimeout(timer);
  }, [costRun, costPending, setGen]);

  const top = useRef<HTMLDivElement>(null);
  /** On a phone the prompt is below the tool: this goes to it, ready to type. */
  function toPrompt() {
    const box = document.querySelector<HTMLTextAreaElement>(
      "[data-ai-bar] textarea",
    );
    box?.focus({ preventScroll: true });
    box?.scrollIntoView({ block: "center" });
  }
  // A change asked for below the tool, now ready: bring the tool back into view, where Keep and Undo are.
  const wasBusy = useRef(false);
  useEffect(() => {
    const finished = wasBusy.current && !gen.busy && !gen.error;
    wasBusy.current = gen.busy;
    if (finished && !window.matchMedia(BESIDE).matches)
      top.current?.scrollIntoView({ block: "start" });
  }, [gen.busy, gen.error]);

  const [oneRun] = useState(() => oneAtATime<Tool | null>());
  /**
   * Run what's in the editor, saving it as a version if it changed. The tool as saved, or null if it can't be.
   * Pressed twice, it is one run: a second save of a template's code would be a second tool. Pressed again with
   * more typed since, that runs once the first is saved.
   */
  const underWay = useRef<string | null>(null);
  const newestRun = useRef(runTyped);
  newestRun.current = runTyped;
  async function runSource(): Promise<Tool | null> {
    const pressed = source;
    const run = () =>
      oneRun(() => {
        underWay.current = pressed;
        return newestRun.current(pressed);
      });
    const saved = await run();
    return underWay.current === pressed ? saved : run();
  }

  async function runTyped(text: string): Promise<Tool | null> {
    let parsed: Tool;
    try {
      parsed = parseToolFile(text);
    } catch (error) {
      setParseError(
        error instanceof ToolFileError ? error.message : String(error),
      );
      return null;
    }
    const written = parsed.manifest.id;
    if (
      subject.kind === "saved" &&
      typedFor.current?.from === written &&
      typedFor.current.to === subject.record.id
    )
      parsed = {
        ...parsed,
        manifest: { ...parsed.manifest, id: subject.record.id },
      };
    const unchanged =
      tool !== null && serializeToolFile(tool) === serializeToolFile(parsed);
    if (unchanged) {
      setCleanSource(text);
      setTypedKept(false);
      startRun(parsed);
      return tool;
    }
    try {
      const saved = await saveEdited(parsed);
      startRun(saved);
      if (saved.manifest.id === written) setCleanSource(text);
      else {
        // Saved as a new tool (it was a template's code): the editor has that one now, so the next Run changes it.
        const own = serializeToolFile(saved);
        setCleanSource(own);
        setSource((now) => (now === text ? own : now));
        if (editor.current.source === text) typedFor.current = null;
        else typedOnFor(written, saved.manifest.id);
      }
      setTypedKept(false);
      return saved;
    } catch (error) {
      setParseError(plainMessage(error));
      return null;
    }
  }

  const keepingTyped = useRef(false);
  /**
   * Ask the AI for something. Code typed and not run yet is run and saved first: the AI then works from it,
   * and its result can't replace it. If it can't be read or saved, nothing is sent.
   */
  async function askAi(send: (target: ReturnType<typeof editable>) => void) {
    if (!hasTypedCode(source, cleanSource)) return send(editable(tool));
    if (keepingTyped.current) return;
    keepingTyped.current = true;
    try {
      const saved = await runSource();
      // Only its layout differed, so nothing was saved: a template still needs its own copy.
      if (saved) return send(saved === tool ? editable(tool) : { base: saved });
      setShowCodeState(true);
      setGen({
        busy: false,
        error:
          "The code you typed couldn't be saved, so nothing was sent. The reason is under the code: fix it, or clear the code, and try again.",
      });
    } finally {
      keepingTyped.current = false;
    }
  }

  function fixErrors() {
    const errors = errorLines.map((l) => l.text);
    void askAi((target) => {
      if (target) generation.fix(errors, target);
    });
  }

  // Nothing of their own can build: the month's free builds for anyone may.
  const poolNeeded = ai.ready && ai.toolSource === "none";
  const poolKnown = useBuildPoolStatus(poolNeeded) !== null;
  // A prompt handed over from the library starts building as soon as the AI settings are known.
  useEffect(() => {
    const prompt = pendingPrompt.current;
    if (!prompt || !ai.ready || subject.kind !== "new") return;
    // No key yet: ask for one and keep the request (and its lesson) until a key is saved.
    if (ai.toolSource === "none") {
      if (!poolKnown) return;
      if (!keyAsked.current) ai.askForAi();
      keyAsked.current = true;
      return;
    }
    pendingPrompt.current = null;
    const lesson = pendingLesson.current ?? undefined;
    const images = imagesNow.current;
    navigate(".", { replace: true, state: null });
    generation.create(
      prompt,
      lesson,
      images.length ? images : undefined,
      lessonForNext(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai.ready, ai.toolSource, poolKnown, subject.kind]);

  if (subject.kind === "loading")
    return <PageLoading slow={slow} onRetry={retry} />;
  if (subject.kind === "failed")
    return <PageLoadFailed error={subject.error} onRetry={retry} />;
  if (subject.kind === "missing")
    return (
      <>
        {leaveDialog}
        <MissingItem
          id={id}
          find={deviceTool}
          detail={t("This tool may have been deleted.")}
          onMoved={retry}
        />
      </>
    );

  const crumbs: Crumb[] = [{ label: "Library", to: "/" }];
  if (subject.kind === "saved")
    crumbs.push({ label: "Open tool", to: `/t/${subject.record.id}` });

  return (
    <main className={c("page workshop", !tool && !gen.busy && "empty-shop")}>
      {deleteDialog}
      {leaveDialog}
      {lessonLink && (
        <Notice data-testid="lesson-banner">
          Building a tool for your lesson{" "}
          <strong>{lessonLink.lessonTitle}</strong>.{" "}
          <Link to={`/lessons/${lessonLink.lessonId}`}>Back to the lesson</Link>
          {linkFailure && (
            <>
              {" "}
              <span className={c("error")}>
                Couldn't link the tool to the lesson ({linkFailure.message}).
              </span>{" "}
              <Button
                variant="link"
                data-testid="retry-link"
                onClick={() =>
                  void linkToLesson(linkFailure.toolId, linkFailure.link).then(
                    (ok) =>
                      ok &&
                      setGen((g) => ({
                        ...g,
                        summary: "It's linked to your lesson plan.",
                      })),
                  )
                }
              >
                Try again
              </Button>
            </>
          )}
        </Notice>
      )}

      {/* An AI change to your tool waits here: keep it (the earlier version goes) or undo it. */}
      {review && !gen.busy && (
        <Notice
          data-testid="revision-review"
          role="status"
          action={
            <div className={c("row")}>
              <Button
                size="sm"
                variant="primary"
                data-testid="keep-change"
                disabled={deciding}
                onClick={() => void decide(keep)}
              >
                {review.change.replaces === review.base.id
                  ? "Keep change"
                  : "Keep this one"}
              </Button>
              <Button
                size="sm"
                data-testid="undo-change"
                disabled={deciding}
                onClick={() => void decide(undo)}
              >
                {review.change.replaces === review.base.id ? "Undo" : "Go back"}
              </Button>
            </div>
          }
        >
          {review.change.replaces === review.base.id ? (
            <>
              <strong>Keep this change?</strong> Try it first. Keep replaces the
              earlier version; Undo puts it back.
            </>
          ) : (
            <>
              <strong>This tool has older versions saved.</strong> Tools now
              keep one version: keep this one, or go back to the one before it.
            </>
          )}
        </Notice>
      )}

      {/* The first tool saved on this device is the moment to offer an account, once. */}
      {subject.kind === "saved" && tool && !gen.busy && <SignInNudge />}

      {subject.kind === "template" && (
        <Notice className={c("pg-template-note")} data-testid="template-banner">
          This is the <strong>{subject.tool.manifest.title}</strong> template.
          Changes you make are saved as your own copy.
        </Notice>
      )}

      <div className={c("pg-toolbar")} ref={top}>
        <PageHeader
          size="tool"
          crumbs={crumbs}
          title={
            tool?.manifest.title ??
            (gen.busy ? "Building your tool…" : "New tool")
          }
          lede={
            tool && (
              <>
                <span className={c("pg-about")}>
                  {tool.manifest.description}
                </span>{" "}
                <PermissionBadges permissions={tool.manifest.permissions} />
              </>
            )
          }
        />
        <div className={c("pg-actions")}>
          {tool && (
            <Badge
              tone={STATUS_TONES[statusLabel] ?? "neutral"}
              className={c("pg-status")}
              data-testid="status"
            >
              {statusLabel}
            </Badge>
          )}
          {tool && !aiOff && (
            <button
              type="button"
              className={c("to-prompt")}
              data-testid="to-prompt"
              onClick={toPrompt}
            >
              {t("Describe a change")}
            </button>
          )}
          {tool && (
            <button type="button" onClick={() => startRun(tool)}>
              Restart
            </button>
          )}
          {tool && (
            <button type="button" onClick={run.stop} disabled={!running}>
              Stop
            </button>
          )}
          {tool && (
            <button type="button" onClick={() => downloadTool(tool)}>
              Export
            </button>
          )}
          {subject.kind === "saved" && !gen.busy && (
            <button
              type="button"
              className={c("pg-delete")}
              data-testid="delete-tool"
              onClick={() =>
                void deleteTool(subject.record).then(
                  (ok) => ok && navigate("/tools"),
                )
              }
            >
              Delete
            </button>
          )}
          <button
            type="button"
            data-testid="show-code"
            aria-expanded={showCode}
            onClick={() => setShowCode(!showCode)}
          >
            {showCode ? "Hide code" : "Show code"}
          </button>
        </div>
      </div>

      {!showCode && errorLines.length > 0 && tool && (
        <Notice
          tone="bad"
          role="alert"
          className={c("pg-error-bar")}
          action={
            <div className={c("row")}>
              {ai.fixSource !== "none" && !aiOff && (
                <Button
                  size="sm"
                  data-testid="fix-with-ai"
                  disabled={gen.busy}
                  onClick={fixErrors}
                >
                  Fix with AI
                </Button>
              )}
              <Button size="sm" onClick={() => setShowCode(true)}>
                Show console
              </Button>
            </div>
          }
        >
          <span className={c("pg-error-text")}>
            {errorLines.length === 1
              ? "The tool reported an error"
              : `The tool reported ${errorLines.length} errors`}
            : {errorLines.at(-1)!.text}
          </span>
        </Notice>
      )}

      {tool?.manifest.excerpt && (
        <ExcerptPicker
          toolKey={`workshop:${tool.manifest.id}`}
          onChange={setExcerpt}
          opener={passageFile}
        />
      )}
      <div
        className={c(
          "tool-stage",
          "pg-stage",
          !previewing && "idle",
          !previewing && !showCode && "tall",
          !tool && (gen.busy ? "building" : "waiting"),
        )}
      >
        {previewing ? (
          <ToolFrame
            key={runKey}
            tool={tool}
            fromCommunity={
              subject.kind === "saved" && subject.record.fromCommunity === true
            }
            countFailures={false}
            theme={theme}
            progress={progress}
            onEvent={onEvent}
            onSnapshot={snapshot}
            excerpt={tool.manifest.excerpt ? excerpt : null}
            openPassage={openPassage}
          />
        ) : (
          <div className={c("pg-stopped")}>
            {tool ? (
              <>
                <p>Tool stopped.</p>
                <Button variant="primary" onClick={() => startRun(tool)}>
                  Run
                </Button>
              </>
            ) : gen.busy ? (
              // Building the first version: the progress where the tool will appear, too. Wide screens only:
              // on a phone the AI bar comes first and has the same line (WorkshopPage.module.css).
              <AiProgress progress={gen} testId="stage-progress" />
            ) : (
              <p className={c("muted")}>
                {aiOff ? "" : "Describe a tool to build it with AI, "}
                <Link to="/templates">
                  {aiOff ? "Start from a template" : "start from a template"}
                </Link>
                {aiOff ? " or " : ", or "}
                <Button variant="link" onClick={() => setShowCode(true)}>
                  paste a tool file
                </Button>
                .
              </p>
            )}
          </div>
        )}
      </div>

      {/* After the tool, so a phone shows the tool first (Bryan, 20 December); wide screens put it beside. */}
      {aiOff ? (
        <Notice data-testid="ai-off-note">
          AI is off
          {tool ? (
            ": change this tool by editing its code (Show code), or export it."
          ) : (
            <>
              . Start from a <Link to="/templates">ready-made tool</Link> or{" "}
              <Link to="/tools">import a tool file</Link>.
            </>
          )}{" "}
          <Link to="/settings#ai">Turn AI back on</Link>
        </Notice>
      ) : (
        <AiBar
          initialPrompt={pendingPrompt.current ?? typedHere?.prompt}
          initialLesson={pendingLesson.current ?? typedHere?.lesson}
          savedLessons={savedLessons}
          hasTool={tool !== null}
          state={gen}
          model={ai.model}
          models={models}
          keySource={ai.toolSource}
          onNeedAi={ai.askForAi}
          onTyped={onTyped}
          pictures={pictures}
          onCreate={(prompt, lesson, images) =>
            void askAi(() =>
              generation.create(
                prompt,
                lesson.trim() || undefined,
                images,
                lessonForNext(),
              ),
            )
          }
          onRefine={(prompt, images) =>
            void askAi((target) => {
              if (target) generation.refine(prompt, target, images);
            })
          }
          onCancel={generation.cancel}
          onReplace={generation.replaceRunning}
          onContinue={generation.continuePaused}
          onDiscardPaused={generation.discardPaused}
          onSaveAgain={generation.saveAgain}
          onDiscardUnsaved={generation.discardUnsaved}
          publish={
            subject.kind === "saved" && version
              ? { record: subject.record, version }
              : null
          }
        />
      )}

      {showCode && (
        <div className={c("pg-panels")}>
          <Card as="section" className={c("pg-panel")}>
            <div className={c("pg-panel-head")}>
              <h2>Tool file</h2>
              <Button
                variant="primary"
                size="sm"
                data-testid="run"
                onClick={() => void runSource()}
              >
                Run
              </Button>
            </div>
            <textarea
              data-testid="source"
              spellCheck={false}
              value={source}
              placeholder="Paste or write a tool file here and press Run."
              onChange={(event) => setSource(event.target.value)}
              onKeyDown={(event) => {
                if (
                  (event.metaKey || event.ctrlKey) &&
                  event.key === "Enter" &&
                  !event.repeat
                )
                  void runSource();
              }}
            />
            {parseError && (
              <p className={c("error small")} role="alert">
                {parseError}
              </p>
            )}
            {typedKept && tool && source !== cleanSource && (
              <p
                className={c("muted small")}
                role="status"
                data-testid="typed-kept"
              >
                The new version is running, and what you typed is still here,
                not saved. Press Run to use yours instead, or{" "}
                <Button variant="link" onClick={() => show(tool)}>
                  show the new code
                </Button>
                .
              </p>
            )}
          </Card>
          <Card as="section" className={c("pg-panel")}>
            <div className={c("pg-panel-head")}>
              <h2>Console</h2>
              <div className={c("row")}>
                {errorLines.length > 0 &&
                  tool &&
                  ai.fixSource !== "none" &&
                  !aiOff && (
                    <Button
                      size="sm"
                      data-testid="fix-with-ai"
                      disabled={gen.busy}
                      onClick={fixErrors}
                    >
                      Fix with AI
                    </Button>
                  )}
                <Button size="sm" onClick={run.clearLogs}>
                  Clear
                </Button>
              </div>
            </div>
            <ol className={c("pg-console")} data-testid="console">
              {logs.length === 0 && (
                <li className={c("empty")}>No output yet.</li>
              )}
              {logs.map((entry) => (
                <li key={entry.id} className={c(entry.level)}>
                  {entry.text}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}
    </main>
  );
}
