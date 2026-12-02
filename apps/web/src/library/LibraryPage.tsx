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
import { Icon } from "../app/icons";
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
  const sourceOf = (tool: ToolRecord): ToolSource => (!tool.basedOn ? "yours" : TEMPLATE_IDS.has(tool.basedOn) ? "template" : "community");
  const shownMine = (mine ?? []).filter((tool) => matches(query, tool.title, tool.description, tool.category));
  const templatePath = (file: string) => (pageByFile(file) ? `/practice/${pageByFile(file)!.slug}` : `/templates/${file}`);
  const shownGroups = GROUPS.map((group) => ({
    ...group,
    templates: group.templates.filter((t) => matches(query, t.tool?.manifest.title ?? t.file, t.tool?.manifest.description, group.category)),
  })).filter((group) => group.templates.length > 0);

  const searchBox = (
    <div className={c("search")} role="search">
      <label htmlFor="library-search">Search your tools and templates</label>
      <svg className={c("search-icon")} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
      </svg>
      <input id="library-search" type="search" data-testid="library-search" value={query} onChange={(event) => setQuery(event.target.value)}
        placeholder="Metronome, ear training, theory…" />
    </div>
  );
  const browse = (text: string) => <a href="#templates-title" className={c("button browse")} data-testid="browse-templates">{text}</a>;

  return (
    <main className={c("page library")}>
      {(continuing || today.length > 0) && (
        <section className={c("resume")} aria-labelledby="resume-title" data-testid="resume">
          <h2 id="resume-title">Pick up where you left off</h2>
          <div className={c("resume-cards")}>
            {continuing && (
              <Link to={last.path} className={c("card resume-card")} data-testid="continue">
                <span className={c("resume-mark")} aria-hidden="true"><Icon name="play" size={16} /></span>
                <span className={c("resume-text")}>
                  <span className={c("card-category")}>Continue</span>
                  <strong>{last.title}</strong>
                  <span className={c("card-meta")}>Opened {timeAgo(last.at)}</span>
                </span>
              </Link>
            )}
            {today.map((routine) => (
              <Link key={routine.id} to={`/routines/${routine.id}/play`} className={c("card resume-card")} data-testid="today-routine">
                <span className={c("resume-mark")} aria-hidden="true"><Icon name="calendar" size={16} /></span>
                <span className={c("resume-text")}>
                  <span className={c("card-category")}>Today's routine</span>
                  <strong>{routine.title}</strong>
                  <span className={c("card-meta")}>{routine.drills.length} {routine.drills.length === 1 ? "drill" : "drills"} · {routineMinutes(routine)} min · Start</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className={c("build")} aria-label="Build a practice tool">
        {aiOff ? (
          <div className={c("hero")} data-testid="hero-no-ai">
            <div className={c("hero-intro")}>
              <p className={c("eyebrow")}>Practice tools</p>
              <h1 id="hero-title">What do you want to practice?</h1>
              <p className={c("hero-lede")}>
                Pick a ready-made tool below, open your own, or find one in the <Link to="/community">community</Link>. Had a lesson?{" "}
                <Link to="/lessons/new">Keep your notes</Link> next to your practice. New here?{" "}
                <Link to="/guides" data-testid="hero-start">See how it all fits together</Link>.
              </p>
            </div>
            {browse("Browse ready-made tools ↓")}
          </div>
        ) : (
          <div className={c("hero")}>
            <div className={c("hero-intro")}>
              <p className={c("eyebrow")}>Build a practice tool</p>
              <h1>Say what you’re working on. Get a tool built for it.</h1>
              <p className={c("hero-lede")} id="hero-help">
                Describe a drill, a timing test or an ear-training exercise, and Practice Lab builds a tool you can use right away. Had a
                lesson? <Link to="/lessons/new">Paste the transcript or your notes</Link> to get clean notes and a practice plan. New
                here? <Link to="/guides" data-testid="hero-start">See how it all fits together</Link>.
              </p>
            </div>
            <form className={c("hero-form")} onSubmit={(event) => { event.preventDefault(); build(); }}>
              <label htmlFor="hero-prompt" id="hero-title">What do you want to practice?</label>
              <textarea
                id="hero-prompt"
                data-testid="hero-prompt"
                aria-describedby="hero-help"
                rows={4}
                value={prompt}
                placeholder={`e.g. ${IDEAS[0]}`}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    build();
                  }
                }}
              />
              <div className={c("hero-actions")}>
                <Link to="/lessons/new" className={c("button")}><Icon name="lessons" size={18} /> Paste lesson notes</Link>
                <button type="submit" className={c("primary")} data-testid="hero-build" disabled={!prompt.trim()}>
                  Build tool <Icon name="arrow" size={18} />
                </button>
              </div>
            </form>
            <CommunitySuggestions request={prompt} />
            <div className={c("examples")}>
              <p className={c("examples-title")}>Try an example</p>
              <div className={c("examples-list")}>
                {IDEAS.map((idea, i) => (
                  <button key={idea} type="button" className={c("example")} onClick={() => setPrompt(idea)}>
                    <Icon name={(["metronome", "ear", "timer"] as const)[i % 3]!} size={16} />
                    {idea}
                  </button>
                ))}
              </div>
            </div>
            {mine !== null && mine.length === 0 && !continuing && browse("Or browse ready-made templates ↓")}
            {ai.keySource === "none" && <AiUsage kind="build" compact />}
          </div>
        )}

        <aside className={c("shelf-card")} aria-labelledby="mine-title">
          <div className={c("shelf-card-head")}>
            <div>
              <h2 id="mine-title">Your tools</h2>
              {mine !== null && <span className={c("count")}>{mine.length} {mine.length === 1 ? "tool" : "tools"}</span>}
            </div>
            <button type="button" className={c("import")} onClick={() => fileInput.current?.click()}>
              <Icon name="download" size={16} /> Import tool file
            </button>
            <input ref={fileInput} type="file" accept=".html,text/html" hidden data-testid="import-file" onChange={(event) => void onImport(event.target.files?.[0])} />
          </div>
          {searchBox}
          {importError && <p className={c("error")} role="alert">{importError}</p>}
          {mine === null ? <p className={c("muted")} role="status">Loading your tools…</p> : mine.length === 0 ? (
            <p className={c("empty")}>Tools you build, customize or import are saved here, with every version.</p>
          ) : shownMine.length === 0 ? (
            <p className={c("empty")}>None of your tools match “{query}”.</p>
          ) : (
            <div className={c("tool-list")} data-testid="my-tools">
              {shownMine.map((tool) => (
                <ToolCard key={tool.id} tool={tool} source={sourceOf(tool)} lastPracticed={opened.get(`/t/${tool.id}`)} />
              ))}
            </div>
          )}
          <div className={c("device-note")}>
            <Icon name="device" size={18} />
            <p>
              {user.isGuest
                ? <>Tools and their versions are saved on this device.{auth.canSignIn && " Sign in to keep them in your account."}</>
                : "Tools and their versions are kept in your account."}
            </p>
          </div>
        </aside>
      </section>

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

      <section className={c("templates")} aria-labelledby="templates-title">
        <div className={c("templates-head")}>
          <div>
            <h2 id="templates-title">Start from a template</h2>
            <p>Ready-made tools. Use one as it is, or customize it for what you’re working on.</p>
          </div>
          <a href="#all-templates" className={c("all-link")}>Browse all templates <Icon name="arrow" size={16} /></a>
        </div>

        {!query && <FeaturedTemplates path={templatePath} aiOff={aiOff} />}

        <div className={c("all-templates")} id="all-templates">
          {shownGroups.length === 0 && <p className={c("empty")}>No templates match “{query}”.</p>}
          {shownGroups.map((group) => (
            <div key={group.category} className={c("template-group")}>
              <h4>{group.category}</h4>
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
        </div>
      </section>
    </main>
  );
}

const FEATURED_BARS = [1, 2, 3, 4, 5, 6, 7, 8];
const titleOf = (file: string) => TEMPLATES.find((t) => t.file === file)?.tool?.manifest;

/** Three ready-made tools up front: the gap-click metronome, an ear trainer, and lesson notes. */
function FeaturedTemplates({ path, aiOff }: { path: (file: string) => string; aiOff: boolean }) {
  const gap = titleOf("gap-click-ramp");
  const ear = titleOf("chord-quality-ear");
  const timer = titleOf("practice-timer");
  const customize = aiOff ? "Edit a copy" : "Customize";
  return (
    <div className={c("featured-row")}>
      <article className={c("featured")} aria-labelledby="featured-title">
        <div className={c("featured-intro")}>
          <div className={c("pills")}>
            <span className={c("pill lime")}>Featured</span>
            <span className={c("pill")}>Timing</span>
          </div>
          <h3 id="featured-title">{gap?.title ?? "Gap Click Ramp"}</h3>
          <p>A metronome that drops out for a few bars, so you can check whether you’re keeping time on your own.</p>
        </div>
        <div className={c("bars")} role="img" aria-label="Eight bars: clicks for bars 1 to 4, silent for bars 5 and 6, clicks again for bars 7 and 8">
          {FEATURED_BARS.map((n) => (
            <div key={n} className={c(`bar${n === 5 || n === 6 ? " off" : ""}`)}>
              <span className={c("beats")}><i /><i /><i /><i /></span>
              {n}
            </div>
          ))}
        </div>
        <div className={c("legend")} aria-hidden="true">
          <span><i />Click</span>
          <span><i className={c("off")} />Silent: keep counting</span>
        </div>
        <div className={c("featured-actions")}>
          <Link to={path("gap-click-ramp")} className={c("button primary")}><Icon name="play" size={16} /> Use template</Link>
          <Link to="/templates/gap-click-ramp/edit" className={c("button")}>{customize}</Link>
        </div>
      </article>
      <div className={c("side-cards")}>
        <article className={c("side-card")}>
          <div className={c("side-art")} aria-hidden="true"><span className={c("chip-dark")}>maj7</span><span className={c("chip-line")}>dom7</span></div>
          <div className={c("side-body")}>
            <span className={c("card-category")}>Ear training</span>
            <h3>{ear?.title ?? "Chord Quality Ear Trainer"}</h3>
            <p>Hear a chord, then name its quality.</p>
            <div className={c("side-actions")}>
              <Link to={path("chord-quality-ear")} className={c("button primary")} aria-label={`Use ${ear?.title ?? "the ear trainer"}`}>Use</Link>
              <Link to="/templates/chord-quality-ear/edit" className={c("button")} aria-label={`${customize}: ${ear?.title ?? "the ear trainer"}`}>{customize}</Link>
            </div>
          </div>
        </article>
        <article className={c("side-card")}>
          <div className={c("side-art")} aria-hidden="true"><span className={c("timer-art")}>0:30</span></div>
          <div className={c("side-body")}>
            <span className={c("card-category")}>Technique</span>
            <h3>{timer?.title ?? "Focused Practice Timer"}</h3>
            <p>Timed practice blocks with a goal and a rep counter.</p>
            <div className={c("side-actions")}>
              <Link to={path("practice-timer")} className={c("button primary")} aria-label={`Use ${timer?.title ?? "the timer"}`}>Use</Link>
              <Link to="/templates/practice-timer/edit" className={c("button")} aria-label={`${customize}: ${timer?.title ?? "the timer"}`}>{customize}</Link>
            </div>
          </div>
        </article>
        <article className={c("side-card")}>
          <div className={c("side-art lines-art")} aria-hidden="true"><i /><i /><i /></div>
          <div className={c("side-body")}>
            <span className={c("card-category")}>Lessons</span>
            <h3>Lesson notes to practice plan</h3>
            <p>{aiOff ? "Keep a lesson’s notes and plan next to your practice." : "Paste a transcript or notes; get them organized with a plan to follow."}</p>
            <div className={c("side-actions")}>
              <Link to="/lessons/new" className={c("button primary")}>New lesson</Link>
              <Link to="/lessons" className={c("button")}>Your lessons</Link>
            </div>
          </div>
        </article>
      </div>
    </div>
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
