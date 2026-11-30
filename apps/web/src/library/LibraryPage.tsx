import { ToolFileError } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAi } from "../app/ai";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings";
import { moveDeviceLessons, moveDeviceTools } from "../services/move";
import { moveRecords } from "../services/records";
import type { DrillSource } from "../services/routines";
import type { ToolRecord } from "../services/tools";
import { importToolFile, timeAgo } from "./files";
import { pageByFile } from "./seo";
import { TEMPLATES, groupByCategory } from "./templates";
import { ToolCard } from "./ToolCard";

const GROUPS = groupByCategory(TEMPLATES);
const TEMPLATE_IDS = new Set(TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])));
const IDEAS = [
  "A metronome that drops out every four bars so I can check my timing",
  "Ear training for hearing the difference between major 7 and dominant 7 chords",
  "Practice switching between G, C and D chords with a countdown",
];

/** Home: start a new tool, open one of yours, or start from a template. */
export function LibraryPage() {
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

  return (
    <main className="page library">
      <section className="hero" aria-labelledby="hero-title">
        <h1 id="hero-title">What do you want to practice?</h1>
        <p className="muted">
          Describe it and Practice Lab builds a tool for it. Had a lesson? <Link to="/lessons/new">Paste the transcript or your notes</Link> to
          get clean notes and a practice plan.
        </p>
        <form className="hero-form" onSubmit={(event) => { event.preventDefault(); build(); }}>
          <textarea
            data-testid="hero-prompt"
            rows={2}
            value={prompt}
            placeholder={IDEAS[0]}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                build();
              }
            }}
          />
          <button type="submit" className="primary" data-testid="hero-build" disabled={!prompt.trim()}>Build it</button>
        </form>
        <div className="ideas">
          {IDEAS.slice(1).map((idea) => (
            <button key={idea} type="button" className="chip" onClick={() => setPrompt(idea)}>{idea}</button>
          ))}
        </div>
        {ai.ready && ai.toolSource === "none" && (
          <p className="muted small" data-testid="build-needs">
            {ai.freeMessage ?? "You'll need an OpenRouter API key to build tools."}{" "}
            {user.isGuest && auth.canSignIn && ai.freeMessage && <><button type="button" className="link" onClick={() => void auth.signIn()}>Sign in</button>{" · "}</>}
            <button type="button" className="link" onClick={ai.openKeySettings}>Add a key</button>
          </p>
        )}
        {ai.ready && ai.toolSource === "free" && ai.free && (
          <p className="muted small" data-testid="free-left">
            You have {ai.free.remaining} free AI tool {ai.free.remaining === 1 ? "build" : "builds"} left.
          </p>
        )}
      </section>

      {deviceCount > 0 && (
        <div className="banner row" data-testid="move-banner">
          <span>
            {deviceCount === 1 ? "1 item is" : `${deviceCount} tools, lessons and routines are`} saved only on this device from before you signed in.
          </span>
          <button type="button" className="primary" disabled={moving !== null && !moving.startsWith("Couldn't")} onClick={() => void moveToAccount()}>
            Move to my account
          </button>
          {moving && <span className="muted small">{moving}</span>}
        </div>
      )}

      <section className="shelf" aria-labelledby="mine-title">
        <div className="shelf-head">
          <h2 id="mine-title">Your tools</h2>
          {auth.canSignIn && user.isGuest && <span className="muted small">Saved on this device. Sign in to keep them in your account.</span>}
          <div className="row">
            <button type="button" onClick={() => fileInput.current?.click()}>Import tool file</button>
            <input ref={fileInput} type="file" accept=".html,text/html" hidden data-testid="import-file" onChange={(event) => void onImport(event.target.files?.[0])} />
          </div>
        </div>
        {importError && <p className="error" role="alert">{importError}</p>}
        {mine === null ? null : mine.length === 0 ? (
          <p className="empty-shelf muted">Tools you build, customize or import are saved here, with every version.</p>
        ) : (
          <div className={cardsClass} data-testid="my-tools">
            {mine.map((tool) => <ToolCard key={tool.id} tool={tool} />)}
          </div>
        )}
      </section>

      <section className="shelf" aria-labelledby="templates-title">
        <div className="shelf-head">
          <h2 id="templates-title">Templates</h2>
          <span className="muted small">Ready to use, or customize them into your own</span>
        </div>
        {GROUPS.map((group) => (
          <div key={group.category} className="template-group">
            <h3>{group.category}</h3>
            <div className={cardsClass}>
              {group.templates.map((template) => (
                <Link key={template.file} to={pageByFile(template.file) ? `/practice/${pageByFile(template.file)!.slug}` : `/templates/${template.file}`} className="card template">
                  <strong>{template.tool?.manifest.title ?? template.file}</strong>
                  <span className="card-description">{template.tool?.manifest.description}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
