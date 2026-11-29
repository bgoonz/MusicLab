import { ToolFileError } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAi } from "../app/ai";
import { useServices } from "../app/services";
import type { ToolRecord } from "../services/tools";
import { importToolFile, timeAgo } from "./files";
import { TEMPLATES, groupByCategory } from "./templates";

const GROUPS = groupByCategory(TEMPLATES);
const TEMPLATE_IDS = new Set(TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])));
const IDEAS = [
  "A metronome that drops out every four bars so I can check my timing",
  "Ear training for hearing the difference between major 7 and dominant 7 chords",
  "Practice switching between G, C and D chords with a countdown",
];

/** Home: start a new tool, open one of yours, or start from a template. */
export function LibraryPage() {
  const { tools } = useServices();
  const ai = useAi();
  const navigate = useNavigate();
  const [mine, setMine] = useState<ToolRecord[] | null>(null);
  const [prompt, setPrompt] = useState("");
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void tools.list().then(setMine);
  }, [tools]);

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
        <p className="muted">Describe it, or paste notes from a lesson on the next screen. Practice Lab builds a tool for it.</p>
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
        {ai.ready && ai.keySource === "none" && (
          <p className="muted small">
            You'll need an OpenRouter API key to build tools. <button type="button" className="link" onClick={ai.openKeySettings}>Add a key</button>
          </p>
        )}
      </section>

      <section className="shelf" aria-labelledby="mine-title">
        <div className="shelf-head">
          <h2 id="mine-title">Your tools</h2>
          <div className="row">
            <button type="button" onClick={() => fileInput.current?.click()}>Import tool file</button>
            <input ref={fileInput} type="file" accept=".html,text/html" hidden data-testid="import-file" onChange={(event) => void onImport(event.target.files?.[0])} />
          </div>
        </div>
        {importError && <p className="error" role="alert">{importError}</p>}
        {mine === null ? null : mine.length === 0 ? (
          <p className="empty-shelf muted">Tools you build, customize or import are saved here, with every version.</p>
        ) : (
          <div className="cards" data-testid="my-tools">
            {mine.map((tool) => (
              <Link key={tool.id} to={`/t/${tool.id}`} className="card">
                <span className="card-category">{tool.category}</span>
                <strong>{tool.title}</strong>
                <span className="card-description">{tool.description}</span>
                <span className="card-meta">v{tool.versionCount} · {timeAgo(tool.updatedAt)}</span>
              </Link>
            ))}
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
            <div className="cards">
              {group.templates.map((template) => (
                <Link key={template.file} to={`/templates/${template.file}`} className="card template">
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
