import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { TEMPLATES } from "../library/templates";
import { toDateKey } from "../services/calendar";
import { describeEstimate, estimateTarget, logTempo, newPiece, newSection, REPERTOIRE_LIMITS, type PieceRecord, type PieceSection } from "../services/repertoire";
import type { ToolRecord } from "../services/tools";
import { classes } from "../app/classes";

const c = classes();

/** /repertoire: the pieces you're learning. */
export function RepertoirePage() {
  usePageMeta("Repertoire | Practice Lab", "Pieces you're learning, their sections and target tempos.", { index: false });
  const { pieces, user } = useServices();
  const navigate = useNavigate();
  const [list, setList] = useState<PieceRecord[] | null>(null);
  const [title, setTitle] = useState("");
  const [composer, setComposer] = useState("");

  useEffect(() => {
    let live = true;
    void pieces.list().then((all) => live && setList(all.sort((a, b) => b.updatedAt - a.updatedAt)));
    return () => { live = false; };
  }, [pieces]);

  async function add() {
    if (!title.trim()) return;
    const saved = await pieces.save(newPiece(user.id, title, composer));
    navigate(`/repertoire/${saved.id}`);
  }

  return (
    <main className={c("page narrow")}>
      <h1>Repertoire</h1>
      <p className={c("muted")}>
        The pieces you're learning, split into sections with target tempos. Log the tempo you can play each section cleanly, and
        see how long it'll take to reach the target at your recent pace.
      </p>
      <form className={c("row")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
        <input type="text" className={c("grow")} maxLength={REPERTOIRE_LIMITS.title} value={title} placeholder="Piece, e.g. Donna Lee" aria-label="Piece title" data-testid="piece-title" onChange={(event) => setTitle(event.target.value)} />
        <input type="text" maxLength={REPERTOIRE_LIMITS.composer} value={composer} placeholder="Composer (optional)" aria-label="Composer" onChange={(event) => setComposer(event.target.value)} />
        <button type="submit" className={c("primary")} disabled={!title.trim()} data-testid="add-piece">Add piece</button>
      </form>
      {list === null ? null : list.length === 0 ? <p className={c("muted")}>No pieces yet.</p> : (
        <ul data-testid="piece-list">
          {list.map((piece) => {
            const today = toDateKey(new Date());
            const open = piece.sections.filter((s) => estimateTarget(s, today).kind !== "reached" && s.targetBpm !== null).length;
            return (
              <li key={piece.id}>
                <Link to={`/repertoire/${piece.id}`}>{piece.title}</Link>
                <span className={c("muted small")}>{piece.composer ? ` · ${piece.composer}` : ""} · {piece.sections.length} sections{open ? ` · ${open} below target` : ""}</span>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

/** /repertoire/:pieceId: sections, target tempos, drills and the benchmark log. */
export function PiecePage() {
  const { pieceId = "" } = useParams();
  const { pieces, tools } = useServices();
  const navigate = useNavigate();
  const [piece, setPiece] = useState<PieceRecord | null | undefined>(undefined);
  const [myTools, setMyTools] = useState<ToolRecord[]>([]);
  const saveTimer = useRef<number | undefined>(undefined);
  usePageMeta(piece ? `${piece.title} | Repertoire | Practice Lab` : "Repertoire | Practice Lab", "", { index: false });

  useEffect(() => {
    let live = true;
    void pieces.get(pieceId).then((found) => live && setPiece(found));
    void tools.list().then((all) => live && setMyTools(all));
    return () => { live = false; };
  }, [pieces, tools, pieceId]);

  // Save shortly after each change.
  function change(update: (p: PieceRecord) => PieceRecord) {
    setPiece((current) => {
      if (!current) return current;
      const next = update(current);
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => void pieces.save(next), 500);
      return next;
    });
  }
  const changeSection = (id: string, update: (s: PieceSection) => PieceSection) => change((p) => ({ ...p, sections: p.sections.map((s) => (s.id === id ? update(s) : s)) }));

  if (piece === undefined) return <main className={c("page")} />;
  if (!piece) return <main className={c("page narrow")}><h1>Piece not found</h1><p><Link to="/repertoire">Repertoire</Link></p></main>;

  const today = toDateKey(new Date());

  return (
    <main className={c("page narrow")} data-testid="piece">
      <p className={c("crumbs")}><Link to="/repertoire">Repertoire</Link></p>
      <input className={c("title-input")} aria-label="Piece title" maxLength={REPERTOIRE_LIMITS.title} value={piece.title} onChange={(event) => change((p) => ({ ...p, title: event.target.value }))} />
      <input type="text" aria-label="Composer" placeholder="Composer" maxLength={REPERTOIRE_LIMITS.composer} value={piece.composer} onChange={(event) => change((p) => ({ ...p, composer: event.target.value }))} />
      <textarea rows={3} aria-label="Notes on the piece" placeholder="Notes: fingerings, recordings to listen to, what your teacher said…" maxLength={REPERTOIRE_LIMITS.notes} value={piece.notes} onChange={(event) => change((p) => ({ ...p, notes: event.target.value }))} />

      {piece.sections.map((section) => (
        <SectionCard key={section.id} section={section} today={today} myTools={myTools}
          onChange={(update) => changeSection(section.id, update)}
          onRemove={() => change((p) => ({ ...p, sections: p.sections.filter((s) => s.id !== section.id) }))} />
      ))}
      <div className={c("row")}>
        <button type="button" disabled={piece.sections.length >= REPERTOIRE_LIMITS.sections} data-testid="add-section"
          onClick={() => change((p) => ({ ...p, sections: [...p.sections, newSection(`Section ${p.sections.length + 1}`)] }))}>Add a section</button>
        <span className={c("grow")} />
        <button type="button" className={c("danger")} onClick={() => { if (window.confirm(`Delete "${piece.title}" and its tempo log?`)) void pieces.remove(piece.id).then(() => navigate("/repertoire")); }}>Delete piece</button>
      </div>
    </main>
  );
}

function SectionCard({ section, today, myTools, onChange, onRemove }: {
  section: PieceSection;
  today: string;
  myTools: ToolRecord[];
  onChange: (update: (s: PieceSection) => PieceSection) => void;
  onRemove: () => void;
}) {
  const [bpm, setBpm] = useState("");
  const [note, setNote] = useState("");
  const estimate = estimateTarget(section, today);
  const drillLink = section.drill ? (section.drill.kind === "template" ? `/templates/${section.drill.file}` : `/t/${section.drill.id}`) : null;
  const drillValue = section.drill ? `${section.drill.kind}:${section.drill.kind === "template" ? section.drill.file : section.drill.id}` : "";

  return (
    <section className={c("banner")} style={{ display: "grid", gap: 8 }} data-testid="piece-section">
      <div className={c("row")}>
        <input type="text" className={c("grow")} aria-label="Section name" value={section.name} maxLength={80} onChange={(event) => onChange((s) => ({ ...s, name: event.target.value }))} />
        <label className={c("row small")}>
          Target
          <input type="number" min={20} max={400} style={{ width: 72 }} value={section.targetBpm ?? ""} aria-label={`Target tempo for ${section.name}`}
            onChange={(event) => onChange((s) => ({ ...s, targetBpm: event.target.value ? Math.max(20, Math.min(400, Number(event.target.value))) : null }))} /> BPM
        </label>
        <button type="button" className={c("link small")} onClick={onRemove}>Remove</button>
      </div>
      <input type="text" aria-label={`Note for ${section.name}`} placeholder="Note (bars, what to watch)" maxLength={REPERTOIRE_LIMITS.note} value={section.note} onChange={(event) => onChange((s) => ({ ...s, note: event.target.value }))} />
      <div className={c("row small")}>
        <label className={c("row")}>
          Drill
          <select value={drillValue} aria-label={`Drill for ${section.name}`} onChange={(event) => {
            const [kind, id] = event.target.value.split(":") as ["template" | "tool" | "", string];
            onChange((s) => ({ ...s, drill: !kind ? null : kind === "template" ? { kind, file: id } : { kind, id } }));
          }}>
            <option value="">None</option>
            <optgroup label="Templates">{TEMPLATES.filter((t) => t.tool).map((t) => <option key={t.file} value={`template:${t.file}`}>{t.tool!.manifest.title}</option>)}</optgroup>
            {myTools.length > 0 && <optgroup label="Your tools">{myTools.map((t) => <option key={t.id} value={`tool:${t.id}`}>{t.title}</option>)}</optgroup>}
          </select>
        </label>
        {drillLink && <Link to={drillLink}>Practice it</Link>}
      </div>
      <p className={c("small")} data-testid="section-estimate">{describeEstimate(estimate, section.targetBpm)}</p>
      <form className={c("row small")} onSubmit={(event) => {
        event.preventDefault();
        if (!bpm) return;
        onChange((s) => logTempo(s, { date: today, bpm: Number(bpm), note }));
        setBpm("");
        setNote("");
      }}>
        <span>Played it cleanly at</span>
        <input type="number" min={20} max={400} style={{ width: 72 }} value={bpm} aria-label={`Clean tempo for ${section.name}`} data-testid="log-bpm" onChange={(event) => setBpm(event.target.value)} />
        <span>BPM today</span>
        <input type="text" placeholder="Note (optional)" value={note} maxLength={REPERTOIRE_LIMITS.note} aria-label="Note for this take" onChange={(event) => setNote(event.target.value)} />
        <button type="submit" disabled={!bpm} data-testid="log-tempo">Log</button>
      </form>
      {section.log.length > 0 && (
        <details>
          <summary className={c("small")}>Log ({section.log.length})</summary>
          <ul className={c("small")}>
            {[...section.log].reverse().slice(0, 30).map((entry, i) => <li key={i}>{entry.date}: {entry.bpm} BPM{entry.note ? ` · ${entry.note}` : ""}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
