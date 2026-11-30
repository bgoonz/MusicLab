import { ModelIdSchema, type GenerateUsage } from "@practice-lab/protocol";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { LessonLink } from "../lessons/LessonPage";
import { settleInterrupted, sortNewest, type BuildEntry } from "../services/builds";
import { IndexedDbRecords, type RecordRepository } from "../services/records";
import type { ToolRecord, ToolVersionRecord } from "../services/tools";
import { useAi } from "./ai";
import { useServices } from "./services";

/**
 * New tool builds, kept above the routes so a build keeps going when you leave the Workshop. Each
 * build has one history entry (IndexedDB on this device, per owner) that follows it from Building
 * to Built, Failed or Canceled. A finished build is saved once, here; the Workshop page that
 * started it takes over if it is still open, otherwise a notice with a link appears on any page.
 */

export interface BuildProgress {
  message?: string;
  chars?: number;
}

export interface BuildResult {
  entry: BuildEntry;
  record: ToolRecord;
  version: ToolVersionRecord;
  summary: string;
  usage?: GenerateUsage;
  /** Linked to the lesson's plan item it was built for. */
  linked: boolean;
  /** Linking to the lesson failed (the tool is still saved). */
  linkError?: string;
}

/** A page following one build; while one is watching, no notice is shown for it. */
export interface BuildWatcher {
  progress?: (progress: BuildProgress) => void;
  built: (result: BuildResult) => void;
  failed: (entry: BuildEntry) => void;
}

export interface StartBuild {
  prompt: string;
  lesson?: string;
  /** Link the built tool to this lesson plan item. */
  lessonLink?: LessonLink;
}

interface Notice {
  entry: BuildEntry;
}

interface BuildsContextValue {
  /** This owner's builds, newest first. */
  history: BuildEntry[];
  /** Progress of builds running in this tab, by entry id. */
  progress: Record<string, BuildProgress>;
  /** Start a build. Returns its entry, or an error to show (no key, bad model id). */
  start(input: StartBuild, watcher?: BuildWatcher): Promise<{ entry: BuildEntry } | { error: string; needsKey?: boolean }>;
  cancel(id: string): void;
  /** Follow a build from a page. Returns a function to stop watching. */
  watch(id: string, watcher: BuildWatcher): () => void;
  /** Remove a history entry (not the tool it built). */
  remove(id: string): Promise<void>;
}

const BuildsContext = createContext<BuildsContextValue | null>(null);
const newId = () => crypto.randomUUID();
/** How many history entries to keep per owner. */
const KEEP = 50;

export function BuildsProvider({ children }: { children: ReactNode }) {
  const { user, tools, lessons, analytics } = useServices();
  const ai = useAi();
  const aiRef = useRef(ai);
  aiRef.current = ai;
  const servicesRef = useRef({ tools, lessons, analytics });
  servicesRef.current = { tools, lessons, analytics };

  const store = useMemo<RecordRepository<BuildEntry>>(() => new IndexedDbRecords<BuildEntry>(user.id, "builds"), [user.id]);
  const [history, setHistory] = useState<BuildEntry[]>([]);
  const [progress, setProgress] = useState<Record<string, BuildProgress>>({});
  const [notices, setNotices] = useState<Notice[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const watchers = useRef(new Map<string, BuildWatcher>());

  useEffect(() => {
    let live = true;
    void store.list().then(async (entries) => {
      const settled = settleInterrupted(entries, new Set(controllers.current.keys()));
      await Promise.all(settled.filter((e, i) => e !== entries[i]).map((e) => store.save(e)));
      // Keep the newest; older entries are removed (their tools stay in the library).
      const sorted = [...settled].sort(sortNewest);
      await Promise.all(sorted.slice(KEEP).map((e) => store.remove(e.id)));
      // A build started while this was loading is already in the list; keep it.
      const kept = sorted.slice(0, KEEP);
      if (live) setHistory((current) => [...current.filter((c) => !kept.some((e) => e.id === c.id)), ...kept].sort(sortNewest));
    }).catch(() => { if (live) setHistory([]); });
    return () => { live = false; };
  }, [store]);

  const put = useCallback(async (entry: BuildEntry) => {
    const saved = await store.save(entry).catch(() => entry);
    setHistory((list) => [saved, ...list.filter((e) => e.id !== saved.id)].sort(sortNewest));
    return saved;
  }, [store]);

  const finish = useCallback((id: string) => {
    controllers.current.delete(id);
    setProgress(({ [id]: _, ...rest }) => rest);
  }, []);

  const start = useCallback<BuildsContextValue["start"]>(async ({ prompt, lesson, lessonLink }, watcher) => {
    const ai = aiRef.current;
    const generator = ai.generator();
    if (!generator) return { error: "Add an API key to build tools.", needsKey: true };
    if (!ModelIdSchema.safeParse(ai.model).success) {
      return { error: `"${ai.model}" isn't a valid OpenRouter model id (like anthropic/claude-opus-5.5).` };
    }
    const now = Date.now();
    const controller = new AbortController();
    const id = newId();
    controllers.current.set(id, controller);
    // Watch from the first moment, so a fast result still goes to the page that asked for it.
    if (watcher) watchers.current.set(id, watcher);
    setProgress((p) => ({ ...p, [id]: { message: "Starting…" } }));
    let entry = await put({ id, ownerId: user.id, updatedAt: now, createdAt: now, prompt, ...(lesson ? { lesson } : {}), status: "building" });
    const { tools, lessons, analytics } = servicesRef.current;

    void (async () => {
      const started = performance.now();
      analytics.count("gen_started");
      try {
        const result = await generator.generate(
          { mode: "create", prompt, ...(lesson ? { lesson } : {}), model: ai.model, effort: ai.effort, ...(ai.about ? { about: ai.about } : {}) },
          (event) => {
            const update = event.type === "status" ? { message: event.message } : event.type === "progress" ? { chars: event.chars } : null;
            if (!update) return;
            setProgress((p) => (p[id] ? { ...p, [id]: { ...p[id], ...update } } : p));
            watchers.current.get(id)?.progress?.({ ...update });
          },
          controller.signal,
        );
        analytics.count("gen_completed");
        analytics.count("gen_ms", performance.now() - started);
        if (result.usage?.cost) analytics.count("gen_cost_micro_usd", result.usage.cost * 1e6);
        // Saved exactly once, here, whichever page is open.
        const { record, version } = await tools.addVersion({ tool: result.tool, label: `Built: ${prompt}`, kind: "created", usage: result.usage });
        const link = lessonLink ? await linkToLesson(lessons, lessonLink, record.id) : { linked: false };
        entry = await put({ ...entry, status: "built", toolId: record.id, title: record.title, error: undefined });
        finish(id);
        const outcome: BuildResult = { entry, record, version, summary: result.summary || "Your tool is ready.", usage: result.usage, ...link };
        const watcher = watchers.current.get(id);
        if (watcher) watcher.built(outcome);
        else setNotices((list) => [...list, { entry }]);
      } catch (error) {
        const canceled = controller.signal.aborted;
        if (!canceled) analytics.count("gen_failed");
        entry = await put({ ...entry, status: canceled ? "canceled" : "failed", error: canceled ? "Cancelled." : (error as Error).message });
        finish(id);
        const watcher = watchers.current.get(id);
        if (watcher) watcher.failed(entry);
        else if (!canceled) setNotices((list) => [...list, { entry }]);
      }
    })();
    return { entry };
  }, [put, finish, user.id]);

  const value = useMemo<BuildsContextValue>(() => ({
    history,
    progress,
    start,
    cancel: (id) => controllers.current.get(id)?.abort(),
    watch(id, watcher) {
      watchers.current.set(id, watcher);
      return () => { if (watchers.current.get(id) === watcher) watchers.current.delete(id); };
    },
    async remove(id) {
      if (controllers.current.has(id)) return;
      await store.remove(id).catch(() => {});
      setHistory((list) => list.filter((e) => e.id !== id));
      setNotices((list) => list.filter((n) => n.entry.id !== id));
    },
  }), [history, progress, start, store]);

  const dismiss = (id: string) => setNotices((list) => list.filter((n) => n.entry.id !== id));

  return (
    <BuildsContext.Provider value={value}>
      {children}
      {notices.length > 0 && (
        <div className="build-notices" role="status" aria-live="polite">
          {notices.map(({ entry }) => (
            <div key={entry.id} className={`build-notice ${entry.status}`} data-testid="build-notice">
              {entry.status === "built" ? (
                <span>Your new tool <strong>{entry.title}</strong> is ready.</span>
              ) : (
                <span>Couldn't build "{excerpt(entry.prompt)}": {entry.error}</span>
              )}
              <div className="row">
                {entry.status === "built" ? (
                  <Link to={`/t/${entry.toolId}/edit`} className="button primary" data-testid="build-notice-open" onClick={() => dismiss(entry.id)}>Open it</Link>
                ) : (
                  <Link to="/new" className="button" onClick={() => dismiss(entry.id)}>See history</Link>
                )}
                <button type="button" onClick={() => dismiss(entry.id)}>Dismiss</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </BuildsContext.Provider>
  );
}

export const excerpt = (text: string, length = 60) => (text.length > length ? `${text.slice(0, length).trimEnd()}…` : text);

async function linkToLesson(lessons: ReturnType<typeof useServices>["lessons"], link: LessonLink, toolId: string): Promise<{ linked: boolean; linkError?: string }> {
  try {
    const lesson = await lessons.get(link.lessonId);
    if (!lesson || !lesson.plan.some((item) => item.id === link.itemId)) return { linked: false };
    await lessons.save({ ...lesson, plan: lesson.plan.map((item) => (item.id === link.itemId ? { ...item, toolId } : item)) });
    return { linked: true };
  } catch (error) {
    return { linked: false, linkError: (error as Error).message };
  }
}

export type { BuildEntry };

export function useBuilds(): BuildsContextValue {
  const builds = useContext(BuildsContext);
  if (!builds) throw new Error("useBuilds must be used inside <BuildsProvider>.");
  return builds;
}

