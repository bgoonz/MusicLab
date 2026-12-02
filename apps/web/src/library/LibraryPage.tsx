import { ToolFileError } from "@practice-lab/protocol";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAi } from "../app/ai";
import { AiUsage } from "../app/free-ai";
import { useServices } from "../app/services";
import { useAiOff, useUserSettings } from "../app/settings";
import { moveDeviceLessons, moveDeviceTools } from "../services/move";
import { moveRecords } from "../services/records";
import type { DrillSource, RoutineRecord } from "../services/routines";
import { routineMinutes, toDateKey, weekId, weekdayOf } from "../services/calendar";
import { lastOpened, recentTools, type RecentTool } from "../services/recent";
import type { ToolRecord } from "../services/tools";
import { suggestPublished, type PublishedTool } from "../services/community";
import { importToolFile, timeAgo } from "./files";
import { pageByFile } from "./seo";
import { TEMPLATES, groupByCategory } from "./templates";
import { ToolCard, type ToolSource } from "./ToolCard";
import { classes } from "../app/classes";
import styles from "./LibraryPage.module.css";

const c = classes(styles);

const GROUPS = groupByCategory(TEMPLATES);
const TEMPLATE_IDS = new Set(TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])));
const IDEAS = [
  "A metronome that drops out every four bars so I can check my timing",
  "Ear training for hearing the difference between major 7 and dominant 7 chords",
  "Practice switching between G, C and D chords with a countdown",
];

const matches = (query: string, ...texts: (string | undefined)[]) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = texts.join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
};

/** Home: pick up where you left off, start a new tool, open one of yours, or start from a template. */
export function LibraryPage() {
  const aiOff = useAiOff();
  const services = useServices();
  const { tools, user, auth, device } = services;
  const [deviceCount, setDeviceCount] = useState(0);
  const [moving, setMoving] = useState<string | null>(null);
  const ai = useAi();
  const { settings } = useUserSettings();
  const cardsClass = settings.compactLibrary ? "cards compact" : "cards";
  const navigate = useNavigate();
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [prompt, setPrompt] = useState("");
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [today, setToday] = useState<RoutineRecord[]>([]);
  const [recent] = useState(() => recentTools(user.id));
  const opened = useMemo(() => lastOpened(user.id), [user.id]);

  // Today's planned routines from the calendar.
  useEffect(() => {
    let live = true;
    const date = toDateKey(new Date());
    void Promise.all([services.calendar.get(weekId(date)), services.routines.list()]).then(([week, routines]) => {
      if (!live) return;
      const ids = week?.days[weekdayOf(date)]?.slots.map((slot) => slot.routineId) ?? [];
      setToday(ids.flatMap((id) => routines.filter((r) => r.id === id)));
    }).catch(() => {});
    return () => { live = false; };
  }, [services.calendar, services.routines]);

  useEffect(() => {
    setMine(null);
    void tools.list().then(setMine);
    // Signed in: tools still on this device from guest use can be moved into the account.
    if (!user.isGuest) {
      void Promise.all([device.tools.list(), device.lessons.list(), device.routines.list()]).then(([t, l, r]) => setDeviceCount(t.length + l.length + r.length));
    }
    else setDeviceCount(0);
  }, [tools, user.isGuest, device]);

  async function moveToAccount() {
    setMoving("Moving…");
    try {
      // Remember renamed tools across attempts, so a retry after a failure still links lessons and
      // routines to the right copies.
      const key = `practice-lab:move-renames:${user.id}`;
      const renamed = new Map<string, string>(Object.entries(JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, string>));
      const remember = () => localStorage.setItem(key, JSON.stringify(Object.fromEntries(renamed)));
      await moveDeviceTools(device, { tools, progress: services.progress }, (done, total) => { remember(); setMoving(`Moving tool ${done} of ${total}…`); }, renamed);
      remember();
      await moveDeviceLessons(device.lessons, services.lessons, renamed);
      const follow = (source: DrillSource): DrillSource => (source.kind === "tool" && renamed.has(source.id) ? { kind: "tool", id: renamed.get(source.id)! } : source);
      await moveRecords(device.routines, services.routines, (r) => ({ ...r, drills: r.drills.map((d) => ({ ...d, source: follow(d.source) })) }));
      await moveRecords(device.sessions, services.sessions, (s) => ({ ...s, drills: s.drills.map((d) => ({ ...d, source: follow(d.source) })) }));
      await moveRecords(device.calendar, services.calendar);
      await moveRecords(device.excerpts, services.excerpts);
      await moveRecords(device.pieces, services.pieces, (p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, drill: s.drill ? follow(s.drill) : null })) }));
      localStorage.removeItem(key);
      setDeviceCount(0);
      setMine(await tools.list());
      setMoving(null);
    } catch (error) {
      setMoving(`Couldn't move everything: ${(error as Error).message}`);
    }
  }

  function build(text = prompt) {
    if (!text.trim()) return;
    navigate("/new", { state: { prompt: text.trim() } });
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    setImportError("");
    try {
      const record = await importToolFile(file, tools, TEMPLATE_IDS);
      navigate(`/t/${record.id}`);
    } catch (error) {
      setImportError(error instanceof ToolFileError ? `That isn't a valid tool file. ${error.message}` : (error as Error).message);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  // Continue: the last tool opened, if it still exists.
  const last: RecentTool | undefined = recent.find((r) => !r.path.startsWith("/t/") || mine?.some((t) => `/t/${t.id}` === r.path));
  const continuing = mine !== null && last;
  const titleCounts = new Map<string, number>();
  for (const tool of mine ?? []) titleCounts.set(tool.title.toLowerCase(), (titleCounts.get(tool.title.toLowerCase()) ?? 0) + 1);
  const sourceOf = (tool: ToolRecord): ToolSource => (!tool.basedOn ? "yours" : TEMPLATE_IDS.has(tool.basedOn) ? "template" : "community");
  const shownMine = (mine ?? []).filter((tool) => matches(query, tool.title, tool.description, tool.category));
  const templatePath = (file: string) => (pageByFile(file) ? `/practice/${pageByFile(file)!.slug}` : `/templates/${file}`);
  const shownGroups = GROUPS.map((group) => ({
    ...group,
    templates: group.templates.filter((t) => matches(query, t.tool?.manifest.title ?? t.file, t.tool?.manifest.description, group.category)),
  })).filter((group) => group.templates.length > 0);

  return (
    <main className={c("page library")}>
      {(continuing || today.length > 0) && (
        <section className={c("resume")} aria-labelledby="resume-title" data-testid="resume">
          <h2 id="resume-title">Pick up where you left off</h2>
          <div className={c("resume-cards")}>
            {continuing && (
              <Link to={last.path} className={c("card resume-card")} data-testid="continue">
                <span className={c("card-category")}>Continue</span>
                <strong>{last.title}</strong>
                <span className={c("card-meta")}>Opened {timeAgo(last.at)}</span>
              </Link>
            )}
            {today.map((routine) => (
              <Link key={routine.id} to={`/routines/${routine.id}/play`} className={c("card resume-card")} data-testid="today-routine">
                <span className={c("card-category")}>Today's routine</span>
                <strong>{routine.title}</strong>
                <span className={c("card-meta")}>{routine.drills.length} {routine.drills.length === 1 ? "drill" : "drills"} · {routineMinutes(routine)} min · Start</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {aiOff ? (
        <section className={c("hero")} aria-labelledby="hero-title" data-testid="hero-no-ai">
          <h1 id="hero-title">What do you want to practice?</h1>
          <p className={c("muted")}>
            Pick a ready-made tool below, open your own, or find one in the <Link to="/community">community</Link>. Had a lesson?{" "}
            <Link to="/lessons/new">Keep your notes</Link> next to your practice. New here?{" "}
            <Link to="/guides" data-testid="hero-start">See how it all fits together</Link>.
          </p>
          <a href="#templates-title" className={c("button browse")} data-testid="browse-templates">Browse ready-made tools ↓</a>
        </section>
      ) : (
        <section className={c("hero")} aria-labelledby="hero-title">
          <h1 id="hero-title">What do you want to practice?</h1>
          <p className={c("muted")} id="hero-help">
            Describe it and Practice Lab builds a tool for it. Had a lesson? <Link to="/lessons/new">Paste the transcript or your notes</Link> to
            get clean notes and a practice plan. New here? <Link to="/guides" data-testid="hero-start">See how it all fits together</Link>.
          </p>
          <form className={c("hero-form")} onSubmit={(event) => { event.preventDefault(); build(); }}>
            <textarea
              data-testid="hero-prompt"
              aria-labelledby="hero-title"
              aria-describedby="hero-help"
              rows={2}
              value={prompt}
              placeholder={`For example: ${IDEAS[0]}`}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  build();
                }
              }}
            />
            <button type="submit" className={c("primary")} data-testid="hero-build" disabled={!prompt.trim()}>Build it</button>
          </form>
          <CommunitySuggestions request={prompt} />
          <div className={c("ideas")}>
            {IDEAS.slice(1).map((idea) => (
              <button key={idea} type="button" className={c("chip")} onClick={() => setPrompt(idea)}>{idea}</button>
            ))}
          </div>
          {mine !== null && mine.length === 0 && !continuing && (
            <a href="#templates-title" className={c("button browse")} data-testid="browse-templates">Or browse ready-made templates ↓</a>
          )}
          {ai.keySource === "none" && <AiUsage kind="build" compact />}
        </section>
      )}

      {deviceCount > 0 && (
        <div className={c("banner row")} data-testid="move-banner">
          <span>
            {deviceCount === 1 ? "1 item is" : `${deviceCount} tools, lessons and routines are`} saved only on this device from before you signed in.
          </span>
          <button type="button" className={c("primary")} disabled={moving !== null && !moving.startsWith("Couldn't")} onClick={() => void moveToAccount()}>
            Move to my account
          </button>
          {moving && <span className={c("muted small")}>{moving}</span>}
        </div>
      )}

      <div className={c("search")} role="search">
        <label htmlFor="library-search">Search tools and templates</label>
        <input id="library-search" type="search" data-testid="library-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, skill or category" />
      </div>

      <section className={c("shelf")} aria-labelledby="mine-title">
        <div className={c("shelf-head")}>
          <h2 id="mine-title">Your tools</h2>
          {auth.canSignIn && user.isGuest && <span className={c("muted small")}>Saved on this device. Sign in to keep them in your account.</span>}
          <div className={c("row")}>
            <button type="button" onClick={() => fileInput.current?.click()}>Import tool file</button>
            <input ref={fileInput} type="file" accept=".html,text/html" hidden data-testid="import-file" onChange={(event) => void onImport(event.target.files?.[0])} />
          </div>
        </div>
        {importError && <p className={c("error")} role="alert">{importError}</p>}
        {mine === null ? null : mine.length === 0 ? (
          <p className={c("empty-shelf muted")}>Tools you build, customize or import are saved here, with every version.</p>
        ) : shownMine.length === 0 ? (
          <p className={c("empty-shelf muted")}>None of your tools match “{query}”.</p>
        ) : (
          <div className={c(cardsClass)} data-testid="my-tools">
            {shownMine.map((tool) => (
              <ToolCard key={tool.id} tool={tool} source={sourceOf(tool)} lastPracticed={opened.get(`/t/${tool.id}`)} sameTitle={(titleCounts.get(tool.title.toLowerCase()) ?? 0) > 1} />
            ))}
          </div>
        )}
      </section>

      <section className={c("shelf")} aria-labelledby="templates-title">
        <div className={c("shelf-head")}>
          <h2 id="templates-title">Templates</h2>
          <span className={c("muted small")}>Ready to use, or customize them into your own</span>
        </div>
        {shownGroups.length === 0 && <p className={c("empty-shelf muted")}>No templates match “{query}”.</p>}
        {shownGroups.map((group) => (
          <div key={group.category} className={c("template-group")}>
            <h3>{group.category}</h3>
            <div className={c(cardsClass)}>
              {group.templates.map((template) => (
                <Link key={template.file} to={templatePath(template.file)} className={c("card template")}>
                  <strong>{template.tool?.manifest.title ?? template.file}</strong>
                  <span className={c("card-description")}>{template.tool?.manifest.description}</span>
                  {(() => {
                    const at = Math.max(opened.get(templatePath(template.file)) ?? 0, opened.get(`/templates/${template.file}`) ?? 0);
                    return at ? <span className={c("card-meta")}>Practiced {timeAgo(at)}</span> : null;
                  })()}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </main>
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
    void community.list().then(setPublished).catch(() => setPublished([]));
  }, [community, debounced, published]);
  const found = published ? suggestPublished(published, debounced) : [];
  if (!found.length) return null;
  return (
    <p className={c("small")} data-testid="community-suggestions">
      Already in the community:{" "}
      {found.map((tool, i) => (
        <span key={tool.id}>{i > 0 && ", "}<Link to={`/community/${tool.id}`}>{tool.title}</Link></span>
      ))}
      . Try one, or build your own.
    </p>
  );
}
