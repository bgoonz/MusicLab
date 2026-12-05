import { ToolFileError, parseToolFile, serializeToolFile, type Excerpt, type Tool } from "@practice-lab/protocol";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useAi, useModels } from "../app/ai";
import { useAiOff } from "../app/settings";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import type { LessonLink } from "../lessons/LessonPage";
import { downloadTool } from "../library/files";
import type { LessonRecord } from "../services/lessons";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useThumbnailCapture } from "../tool/useThumbnailCapture";
import { ExcerptPicker } from "../excerpts/ExcerptPicker";
import { PermissionBadges } from "../tool/PermissionBadges";
import { AiBar } from "./AiBar";
import { usePromptImages } from "./PromptPictures";
import { useGeneration } from "./useGeneration";
import { useLessonLink } from "./useLessonLink";
import { useToolRun } from "./useToolRun";
import { useToolVersions } from "./useToolVersions";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import styles from "./WorkshopPage.module.css";
import { useWorkshopPresence } from "../services/build-history";
import { SignInNudge } from "../app/SignInNudge";

const c = classes(styles);

const CODE_KEY = "practice-lab:workshop-code";

/**
 * Build and change tools: AI prompt, live sandbox, tool file editor and console. Works on a new
 * tool (/new), one of yours (/t/:id/edit) or a template (/templates/:file/edit). Every result is
 * saved as a version; changing a template saves your own copy.
 *
 * The parts live in hooks: useToolRun (sandbox and console), useToolVersions (what's open and its
 * versions), useGeneration (AI builds and automatic fixes) and useLessonLink.
 */
export function WorkshopPage() {
  usePageMeta("Build a tool | Practice Lab", "Describe what you want to practice and AI builds a tool for it.", { index: false });
  const { id, file } = useParams();
  const location = useLocation();
  // Builds that finish while the Workshop is open show here; elsewhere the app announces them.
  useWorkshopPresence();
  const navigate = useNavigate();
  const { progress, lessons } = useServices();
  const ai = useAi();
  const models = useModels();
  const aiOff = useAiOff();
  const { theme } = useTheme();

  /** A passage of music for tools with "excerpt": true (see ExcerptPicker). */
  const [excerpt, setExcerpt] = useState<Excerpt | null>(null);
  const [source, setSource] = useState("");
  const [parseError, setParseError] = useState("");
  // The code editor and console stay out of the way unless you open them; the choice is remembered.
  const [showCode, setShowCodeState] = useState(() => localStorage.getItem(CODE_KEY) === "open");
  const setShowCode = (open: boolean) => {
    localStorage.setItem(CODE_KEY, open ? "open" : "closed");
    setShowCodeState(open);
  };

  const handoff = location.state as { prompt?: string; lesson?: string; lessonLink?: LessonLink; images?: string[] } | null;
  const pendingPrompt = useRef<string | null>(handoff?.prompt ?? null);
  const pendingLesson = useRef<string | null>(handoff?.lesson ?? null);
  const pictures = usePromptImages(handoff?.images);
  const imagesNow = useRef(pictures.images);
  imagesNow.current = pictures.images;
  /** Building for a lesson's plan item: the first tool built is linked to it. */
  const [lessonLink] = useState<LessonLink | null>(handoff?.lessonLink ?? null);
  const keyAsked = useRef(false);
  const [savedLessons, setSavedLessons] = useState<LessonRecord[]>([]);

  useEffect(() => {
    void lessons.list().then(setSavedLessons).catch(() => setSavedLessons([]));
  }, [lessons]);

  const run = useToolRun();
  const { tool, running, runKey, statusLabel, logs, errorLines, onEvent } = run;
  const { start: startTool, clear: clearTool } = run;
  const previewing = tool && running;

  const startRun = useCallback((next: Tool) => {
    setParseError("");
    startTool(next);
  }, [startTool]);

  /** Put a tool in the editor and run it; null empties the workshop. */
  const show = useCallback((next: Tool | null) => {
    if (!next) {
      setSource("");
      clearTool();
      return;
    }
    setSource(serializeToolFile(next));
    startRun(next);
  }, [startRun, clearTool]);

  const { subject, versions, versionId, version, save, saveEdited, choose: chooseVersion, editable } = useToolVersions({ id, file, show });
  const { failure: linkFailure, link: linkToLesson } = useLessonLink(lessonLink);
  const generation = useGeneration({ save, show, watch: run.watch, linkCreated: linkToLesson });
  const { state: gen, setState: setGen } = generation;
  // A tool built with AI gets its card picture the first time each new version runs here.
  const snapshot = useThumbnailCapture(subject.kind === "saved" ? subject.record : null, tool);

  /** Run what's in the editor, saving it as a version if it changed. */
  async function runSource(text = source) {
    let parsed: Tool;
    try {
      parsed = parseToolFile(text);
    } catch (error) {
      setParseError(error instanceof ToolFileError ? error.message : String(error));
      return;
    }
    const unchanged = tool !== null && serializeToolFile(tool) === serializeToolFile(parsed);
    if (unchanged) return startRun(parsed);
    try {
      startRun(await saveEdited(parsed));
    } catch (error) {
      setParseError((error as Error).message);
    }
  }

  function fixErrors() {
    const target = editable(tool);
    if (target) generation.fix(errorLines.map((l) => l.text), target);
  }

  // A prompt handed over from the library starts building as soon as the AI settings are known.
  useEffect(() => {
    const prompt = pendingPrompt.current;
    if (!prompt || !ai.ready || subject.kind !== "new") return;
    // No key yet: ask for one and keep the request (and its lesson) until a key is saved.
    if (ai.toolSource === "none") {
      if (!keyAsked.current) ai.askForAi();
      keyAsked.current = true;
      return;
    }
    pendingPrompt.current = null;
    const lesson = pendingLesson.current ?? undefined;
    const images = imagesNow.current;
    navigate(".", { replace: true, state: null });
    generation.create(prompt, lesson, images.length ? images : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai.ready, ai.toolSource, subject.kind]);

  if (subject.kind === "loading") return <main className={c("page")} />;
  if (subject.kind === "missing") {
    return (
      <main className={c("page narrow")}>
        <h1>Tool not found</h1>
        <p className={c("muted")}>It may have been deleted. <Link to="/">Back to the library</Link>.</p>
      </main>
    );
  }

  return (
    <main className={c("page workshop")}>
      {aiOff ? (
        <p className={c("banner")} data-testid="ai-off-note">
          AI is off{tool ? ": change this tool by editing its code (Show code), or export it." : ". Start from a ready-made tool in the Library or import a tool file there."}{" "}
          <Link to="/settings#ai">Turn AI back on</Link>
        </p>
      ) : (
        <AiBar
          initialPrompt={pendingPrompt.current ?? undefined}
          initialLesson={pendingLesson.current ?? undefined}
          savedLessons={savedLessons}
          hasTool={tool !== null}
          state={gen}
          model={ai.model}
          models={models}
          keySource={ai.toolSource}
          onNeedAi={ai.askForAi}
          pictures={pictures}
          onCreate={(prompt, lesson, images) => generation.create(prompt, lesson.trim() || undefined, images)}
          onRefine={(prompt, images) => {
            const target = editable(tool);
            if (target) generation.refine(prompt, target, images);
          }}
          onCancel={generation.cancel}
          onReplace={generation.replaceRunning}
          publish={subject.kind === "saved" && version ? { record: subject.record, version } : null}
        />
      )}

      {lessonLink && (
        <p className={c("banner")} data-testid="lesson-banner">
          Building a tool for your lesson <strong>{lessonLink.lessonTitle}</strong>. <Link to={`/lessons/${lessonLink.lessonId}`}>Back to the lesson</Link>
        {linkFailure && (
            <>
              {" "}<span className={c("error")}>Couldn't link the tool to the lesson ({linkFailure.message}).</span>{" "}
              <button type="button" className={c("link")} data-testid="retry-link"
                onClick={() => void linkToLesson(linkFailure.toolId).then((ok) => ok && setGen((g) => ({ ...g, summary: "It's linked to your lesson plan." })))}>
                Try again
              </button>
            </>
          )}
        </p>
      )}

      {/* The first tool saved on this device is the moment to offer an account, once. */}
      {subject.kind === "saved" && tool && !gen.busy && <SignInNudge />}

      {subject.kind === "template" && (
        <p className={c("banner")} data-testid="template-banner">
          This is the <strong>{subject.tool.manifest.title}</strong> template. Changes you make are saved as your own copy.
        </p>
      )}

      <div className={c("pg-toolbar")}>
        <div>
          <p className={c("crumbs")}>
            <Link to="/">Library</Link>
            {subject.kind === "saved" && <> / <Link to={`/t/${subject.record.id}`}>Open tool</Link></>}
          </p>
          <h1>{tool?.manifest.title ?? (gen.busy ? "Building your tool…" : "New tool")}</h1>
          <p>{tool?.manifest.description} {tool && <PermissionBadges permissions={tool.manifest.permissions} />}</p>
        </div>
        <div className={c("pg-actions")}>
          {versions.length > 1 && (
            <div className={c("pg-version")}>
              <select aria-label="Version" data-testid="versions" value={versionId ?? ""} onChange={(event) => void chooseVersion(event.target.value)}>
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>{`v${v.number} · ${v.label}`}</option>
                ))}
              </select>
            </div>
          )}
          {tool && <span className={c(`pg-status ${statusLabel}`)} data-testid="status">{statusLabel}</span>}
          {tool && <button type="button" onClick={() => startRun(tool)}>Restart</button>}
          {tool && <button type="button" onClick={run.stop} disabled={!running}>Stop</button>}
          {tool && <button type="button" onClick={() => downloadTool(tool)}>Export</button>}
          <button type="button" data-testid="show-code" aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
            {showCode ? "Hide code" : "Show code"}
          </button>
        </div>
      </div>

      {!showCode && errorLines.length > 0 && tool && (
        <div className={c("pg-error-bar")} role="alert">
          <span>{errorLines.length === 1 ? "The tool reported an error" : `The tool reported ${errorLines.length} errors`}: {errorLines.at(-1)!.text}</span>
          <div className={c("row")}>
            {ai.toolSource !== "none" && !aiOff && (
              <button type="button" data-testid="fix-with-ai" disabled={gen.busy} onClick={fixErrors}>Fix with AI</button>
            )}
            <button type="button" onClick={() => setShowCode(true)}>Show console</button>
          </div>
        </div>
      )}

      {tool?.manifest.excerpt && <ExcerptPicker toolKey={`workshop:${tool.manifest.id}`} onChange={setExcerpt} />}
      <div className={c("tool-stage", "pg-stage", !previewing && "idle", !previewing && !showCode && "tall")}>
        {previewing ? (
          <ToolFrame key={runKey} tool={tool} theme={theme} progress={progress} onEvent={onEvent} onSnapshot={snapshot} excerpt={tool.manifest.excerpt ? excerpt : null} />
        ) : (
          <div className={c("pg-stopped")}>
            {tool ? (
              <>
                <p>Tool stopped.</p>
                <button type="button" className={c("primary")} onClick={() => startRun(tool)}>Run</button>
              </>
            ) : (
              <p className={c("muted")}>
                Describe a tool to build it with AI, <Link to="/">start from a template</Link>, or{" "}
                <button type="button" className={c("link")} onClick={() => setShowCode(true)}>paste a tool file</button>.
              </p>
            )}
          </div>
        )}
      </div>

      {showCode && <div className={c("pg-panels")}>
        <section className={c("pg-panel")}>
          <div className={c("pg-panel-head")}>
            <h2>Tool file</h2>
            <button type="button" className={c("primary")} data-testid="run" onClick={() => void runSource()}>Run</button>
          </div>
          <textarea
            data-testid="source"
            spellCheck={false}
            value={source}
            placeholder="Paste or write a tool file here and press Run."
            onChange={(event) => setSource(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void runSource();
            }}
          />
          {parseError && <p className={c("pg-error")} role="alert">{parseError}</p>}
        </section>
        <section className={c("pg-panel")}>
          <div className={c("pg-panel-head")}>
            <h2>Console</h2>
            <div className={c("row")}>
              {errorLines.length > 0 && tool && ai.toolSource !== "none" && !aiOff && (
                <button type="button" data-testid="fix-with-ai" disabled={gen.busy} onClick={fixErrors}>
                  Fix with AI
                </button>
              )}
              <button type="button" onClick={run.clearLogs}>Clear</button>
            </div>
          </div>
          <ol className={c("pg-console")} data-testid="console">
            {logs.length === 0 && <li className={c("empty")}>No output yet.</li>}
            {logs.map((entry) => (
              <li key={entry.id} className={c(entry.level)}>{entry.text}</li>
            ))}
          </ol>
        </section>
      </div>}
    </main>
  );
}
