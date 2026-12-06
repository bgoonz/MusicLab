import { ToolFileError } from "@practice-lab/protocol";
import { IS_NATIVE } from "../platform";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAi } from "../app/ai";
import { AiUsage } from "../app/free-ai";
import { shareImage, usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { useAiOff, useBetaShown } from "../app/settings";
import { moveDeviceLessons, moveDeviceTools } from "../services/move";
import { moveRecords } from "../services/records";
import type { DrillSource } from "../services/routines";
import { lastOpened, openCounts } from "../services/recent";
import type { ToolRecord } from "../services/tools";
import { suggestPublished, type PublishedTool } from "../services/community";
import { importToolFile } from "./files";
import { APP_HOME_DESCRIPTION, APP_HOME_TITLE, HOME_DESCRIPTION, HOME_TITLE, PAGE_ART } from "./site-meta";
import { TEMPLATES } from "./templates";
import { matchesQuery as matches, searchTemplates, templatePath } from "./TemplatesPage";
import { matchTemplate } from "./template-match";
import { shelfPreview, toolSource } from "./shelf";
import { ToolCard, tagFor, type ToolSource } from "./ToolCard";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import { PromptPictures, usePromptImages } from "../workshop/PromptPictures";
import { promptWithPictures } from "../workshop/prompt-images";
import styles from "./LibraryPage.module.css";

const c = classes(styles);

const TEMPLATE_IDS = new Set(TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])));
// Examples no template already covers (a request a template covers gets offered the template instead).
const IDEAS = [
  "Practice switching between G, C and D chords with a countdown",
  "A random ii–V–I in a new key every minute, with the chord tones shown on a piano",
  "Strumming patterns that get busier each round, with a four-beat count-in",
];

/** How many matching templates a search shows beside your tools; the Templates page has the rest. */
const TEMPLATE_MATCHES = 5;

/** Home: start a new tool, open one of yours, or start from a featured template. */
export function LibraryPage() {
  usePageMeta(IS_NATIVE ? APP_HOME_TITLE : HOME_TITLE, IS_NATIVE ? APP_HOME_DESCRIPTION : HOME_DESCRIPTION, { image: shareImage(PAGE_ART.home) });
  const aiOff = useAiOff();
  const lessons = useBetaShown("lessons");
  const services = useServices();
  const { tools, user, device } = services;
  const [deviceCount, setDeviceCount] = useState(0);
  const [moving, setMoving] = useState<string | null>(null);
  const ai = useAi();
  const navigate = useNavigate();
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [prompt, setPrompt] = useState("");
  const pictures = usePromptImages();
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const opened = useMemo(() => lastOpened(user.id), [user.id]);
  const opens = useMemo(() => openCounts(user.id), [user.id]);

  useEffect(() => {
    setMine(null);
    void tools.list().then(setMine);
    // Signed in: tools still on this device from guest use can be moved into the account.
    if (!user.isGuest) {
      let active = true;
      void Promise.all([device.tools.list(), device.lessons.list(), device.routines.list(), device.videos.list(), device.playlists.list()])
        .then((lists) => { if (active) setDeviceCount(lists.reduce((count, list) => count + list.length, 0)); });
      return () => { active = false; };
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
      for (const playlist of await device.playlists.list()) {
        if (!(await services.playlists.get(playlist.id))) await services.playlists.save(playlist);
        await device.playlists.remove(playlist.id);
      }
      await moveDeviceLessons(device.lessons, services.lessons, renamed);
      const follow = (source: DrillSource): DrillSource => (source.kind === "tool" && renamed.has(source.id) ? { kind: "tool", id: renamed.get(source.id)! } : source);
      await moveRecords(device.routines, services.routines, (r) => ({ ...r, drills: r.drills.map((d) => ({ ...d, source: follow(d.source) })) }));
      await moveRecords(device.sessions, services.sessions, (s) => ({ ...s, drills: s.drills.map((d) => ({ ...d, source: follow(d.source) })) }));
      await moveRecords(device.calendar, services.calendar);
      await moveRecords(device.excerpts, services.excerpts);
      for (const video of await device.videos.list()) {
        if (!(await services.videos.get(video.id))) await services.videos.save(video);
        await device.videos.remove(video.id);
      }
      localStorage.removeItem(key);
      setDeviceCount(0);
      setMine(await tools.list());
      setMoving(null);
    } catch (error) {
      setMoving(`Couldn't move everything: ${(error as Error).message}`);
    }
  }

  function build(text = prompt) {
    const request = promptWithPictures(text, pictures.images.length);
    if (!request || pictures.busy) return;
    navigate("/new", { state: { prompt: request, ...(pictures.images.length ? { images: pictures.images } : {}) } });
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

  const sourceOf = (tool: ToolRecord): ToolSource => toolSource(tool.basedOn, TEMPLATE_IDS);
  const shownMine = (mine ?? []).filter((tool) => matches(query, tool.title, tool.description, tool.category));
  const useOf = (tool: ToolRecord) => ({ opens: opens.get(`/t/${tool.id}`) ?? 0, lastAt: opened.get(`/t/${tool.id}`) ?? 0 });
  // The preview is the five you use most, then the five newest. A search shows every match.
  const preview = shelfPreview(shownMine, useOf);
  const listedMine = query ? shownMine : preview;
  const hiddenCount = shownMine.length - preview.length;
  const templateMatches = query ? searchTemplates(query) : [];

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
  const browse = (text: string) => <Link to="/templates" className={c("button browse")} data-testid="browse-templates">{text}</Link>;
  const firstDrill = user.isGuest && (
    <Link to={templatePath("gap-click-ramp")} className={c("button primary browse")}>
      <Icon name="play" size={16} /> Try a two-minute timing drill
    </Link>
  );

  return (
    <main className={c("page library")}>
      <section className={c("build")} aria-label={aiOff ? "Practice tools" : "Build a practice tool"}>
        {aiOff ? (
          <div className={c("hero")} data-testid="hero-no-ai">
            <div className={c("hero-intro")}>
              <p className={c("eyebrow")}>Practice tools</p>
              <h1 id="hero-title">What do you want to practice?</h1>
              <p className={c("hero-lede")}>
                Pick a ready-made tool below, open your own, or find one in the <Link to="/community">community</Link>.{" "}
                {lessons && <>Had a lesson? <Link to="/lessons/new">Keep your notes</Link> next to your practice.{" "}</>}New here?{" "}
                <Link to="/guides" data-testid="hero-start">See how it all fits together</Link>.
              </p>
            </div>
            {firstDrill}
            {browse("Browse ready-made tools")}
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
            {firstDrill}
            <form className={c("hero-form")} onSubmit={(event) => { event.preventDefault(); build(); }} onDragOver={pictures.onDragOver} onDrop={pictures.onDrop}>
              <label htmlFor="hero-prompt" id="hero-title">What do you want to practice?</label>
              <textarea
                id="hero-prompt"
                data-testid="hero-prompt"
                aria-describedby="hero-help"
                rows={4}
                value={prompt}
                placeholder={`e.g. ${IDEAS[0]} Or paste a picture of a tool.`}
                onChange={(event) => setPrompt(event.target.value)}
                onPaste={pictures.onPaste}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    build();
                  }
                }}
              />
              <PromptPictures images={pictures.images} error={pictures.error} busy={pictures.busy} add={pictures.add} remove={pictures.remove} />
              <div className={c("hero-actions")}>
                <Link to="/lessons/new" className={c("button")}><Icon name="lessons" size={18} /> Paste lesson notes</Link>
                <button type="submit" className={c("primary")} data-testid="hero-build" disabled={pictures.busy || !promptWithPictures(prompt, pictures.images.length)}>
                  Build tool <Icon name="arrow" size={18} />
                </button>
              </div>
            </form>
            <TemplateSuggestion request={prompt} onBuildAnyway={() => build()} />
            <CommunitySuggestions request={prompt} />
            <div className={c("examples")}>
              <p className={c("examples-title")}>Try an example</p>
              <div className={c("examples-list")}>
                {IDEAS.map((idea, i) => (
                  <button key={idea} type="button" className={c("example")} onClick={() => setPrompt(idea)}>
                    <Icon name={(["timer", "ear", "metronome"] as const)[i % 3]!} size={16} />
                    {idea}
                  </button>
                ))}
              </div>
            </div>
            {mine !== null && mine.length === 0 && browse("Or browse ready-made templates")}
            {ai.keySource === "none" && <AiUsage kind="build" compact />}
          </div>
        )}

        <aside className={c("shelf-card")} aria-labelledby="mine-title">
          <div className={c("shelf-card-head")}>
            <div>
              <h2 id="mine-title">Your tools</h2>
              {mine !== null && <span className={c("count")}>{mine.length} {mine.length === 1 ? "tool" : "tools"}</span>}
            </div>
            {/* The app runs only tools that come through the account, never an HTML file picked on the phone. */}
            {!IS_NATIVE && <>
            <button type="button" className={c("import")} onClick={() => fileInput.current?.click()}>
              <Icon name="download" size={16} /> Import tool file
            </button>
            <input ref={fileInput} type="file" accept=".html,text/html" hidden data-testid="import-file" onChange={(event) => void onImport(event.target.files?.[0])} />
            </>}
          </div>
          {searchBox}
          {importError && <p className={c("error")} role="alert">{importError}</p>}
          {mine === null ? <p className={c("muted")} role="status">Loading your tools…</p> : mine.length === 0 ? (
            <p className={c("empty")}>{IS_NATIVE ? "Tools you save are kept here, with every version." : "Tools you build, customize or import are saved here, with every version."}</p>
          ) : shownMine.length === 0 ? (
            <p className={c("empty")}>None of your tools match “{query}”.</p>
          ) : (
            <div className={c("tool-list")} data-testid="my-tools" id="my-tools">
              {listedMine.map((tool) => (
                <ToolCard key={tool.id} tool={tool} source={sourceOf(tool)} lastPracticed={opened.get(`/t/${tool.id}`)} />
              ))}
            </div>
          )}
          {!query && hiddenCount > 0 && (
            <Link to="/tools" className={c("show-more", "button")} data-testid="show-more-tools">
              Show {hiddenCount} more <Icon name="arrow" size={16} />
            </Link>
          )}
          {query && (
            <div className={c("template-matches")} data-testid="template-matches">
              <h3>Templates</h3>
              {templateMatches.length === 0 ? <p className={c("empty")}>No templates match “{query}”.</p> : (
                <ul>
                  {templateMatches.slice(0, TEMPLATE_MATCHES).map(({ template, category }) => (
                    <li key={template.file}>
                      <Link to={templatePath(template.file)} className={c("template-row")}>
                        <span className={c("row-tag")} aria-hidden="true">{tagFor(category)}</span>
                        <span className={c("row-text")}>
                          <strong>{template.tool?.manifest.title ?? template.file}</strong>
                          <span>{category}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {templateMatches.length > TEMPLATE_MATCHES && (
                <Link to={`/templates?q=${encodeURIComponent(query)}`} className={c("all-link")}>
                  See all {templateMatches.length} matching templates <Icon name="arrow" size={16} />
                </Link>
              )}
            </div>
          )}
          {!user.isGuest && (
            <div className={c("device-note")}>
              <Icon name="device" size={18} />
              <p>Tools and their versions are kept in your account.</p>
            </div>
          )}
        </aside>
      </section>

      {deviceCount > 0 && (
        <div className={c("banner row")} data-testid="move-banner">
          <span>
            {deviceCount === 1 ? "1 item is" : `${deviceCount} items are`} saved only on this device from before you signed in.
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
            <p>{IS_NATIVE ? "Ready-made tools for what you’re working on." : "Ready-made tools. Use one as it is, or customize it for what you’re working on."}</p>
          </div>
          <Link to="/templates" className={c("all-link")} data-testid="all-templates-link">Browse all {TEMPLATES.length} templates <Icon name="arrow" size={16} /></Link>
        </div>

        <FeaturedTemplates path={templatePath} aiOff={aiOff} lessons={lessons} />
      </section>
    </main>
  );
}

const FEATURED_BARS = [1, 2, 3, 4, 5, 6, 7, 8];
const SILENT_BARS = new Set([3, 4, 7, 8]);
const titleOf = (file: string) => TEMPLATES.find((t) => t.file === file)?.tool?.manifest;

/** Three ready-made tools up front: the gap-click metronome, an ear trainer, and lesson notes. */
function FeaturedTemplates({ path, aiOff, lessons }: { path: (file: string) => string; aiOff: boolean; lessons: boolean }) {
  const gap = titleOf("gap-click-ramp");
  const ear = titleOf("chord-quality-ear");
  const timer = titleOf("practice-timer");
  const customize = aiOff ? "Edit a copy" : "Customize";
  return (
    <div className={c("featured-row")}>
      <article className={c("featured")} aria-labelledby="featured-title">
        <div className={c("featured-intro")}>
          <div className={c("pills")}>
            <span className={c("pill highlight")}>Featured</span>
            <span className={c("pill")}>Timing</span>
          </div>
          <h3 id="featured-title">{gap?.title ?? "Gap Click Ramp"}</h3>
          <p>A metronome that drops out for a few bars, so you can check whether you’re keeping time on your own.</p>
        </div>
        <div className={c("bars")} role="img" aria-label="Two bars of clicks followed by two silent bars, repeated twice">
          {FEATURED_BARS.map((n) => (
            <div key={n} className={c(`bar${SILENT_BARS.has(n) ? " off" : ""}`)}>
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
          {!IS_NATIVE && <Link to="/templates/gap-click-ramp/edit" className={c("button")}>{customize}</Link>}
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
              {!IS_NATIVE && <Link to="/templates/chord-quality-ear/edit" className={c("button")} aria-label={`${customize}: ${ear?.title ?? "the ear trainer"}`}>{customize}</Link>}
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
              {!IS_NATIVE && <Link to="/templates/practice-timer/edit" className={c("button")} aria-label={`${customize}: ${timer?.title ?? "the timer"}`}>{customize}</Link>}
            </div>
          </div>
        </article>
        {lessons && <article className={c("side-card")}>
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
        </article>}
      </div>
    </div>
  );
}

/**
 * Before building: a template that already does what's being typed. Opening it is free and needs no
 * sign-in; building anyway stays one click away. A plain keyword match, no AI.
 */
function TemplateSuggestion({ request, onBuildAnyway }: { request: string; onBuildAnyway: () => void }) {
  const [debounced, setDebounced] = useState(request);
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(request), 300);
    return () => clearTimeout(timer);
  }, [request]);
  const found = useMemo(() => matchTemplate(TEMPLATES, debounced), [debounced]);
  if (!found?.tool || dismissed === found.file || !request.trim()) return null;
  return (
    <div className={c("template-suggestion")} role="status" data-testid="template-suggestion">
      <p><strong>{found.tool.manifest.title}</strong> already does this. {found.tool.manifest.description}</p>
      <div className={c("row")}>
        <Link to={templatePath(found.file)} className={c("button primary")} data-testid="template-suggestion-open">
          Open it <span className={c("suggestion-note")}>free, no sign-in</span>
        </Link>
        <button type="button" data-testid="template-suggestion-build" onClick={() => { setDismissed(found.file); onBuildAnyway(); }}>Build my own anyway</button>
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
