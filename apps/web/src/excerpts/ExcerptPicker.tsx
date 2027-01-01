import { LIMITS_EXCERPT, type Excerpt } from "@practice-lab/protocol";
import { useEffect, useRef, useState, type RefObject } from "react";
import { explainError, plainMessage } from "../app/load-state";
import { sentOrQueued, stillThere } from "../services/firestore/queued-write";
import { t } from "../i18n";
import { useServices } from "../app/services";
import { classes } from "../app/interaction/classes";
import {
  barsLabel,
  newExcerptRecord,
  toExcerpt,
  type ExcerptRecord,
} from "../services/lessons/excerpts";
import { practiceExamples } from "./practice-examples";
import type { ParsedPart, ParsedScore } from "./musicxml";
import { readPastedTab, readScoreFile } from "./read-score";
import {
  fetchLibraryFile,
  groupLibrary,
  libraryLabel,
  loadLibrary,
  type LibraryEntry,
} from "./score-library";
import styles from "./ExcerptPicker.module.css";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { Button, Card, Field, TryAgain } from "../ui";

const c = classes(styles);

/** The Music menu's last choice: open the score library. */
const LIBRARY_OPTION = "__library";

type Editing =
  | {
      mode: "new";
      score: ParsedScore;
      fileName: string;
      part: number;
      from: number;
      to: number;
      title: string | null;
    }
  | {
      mode: "edit";
      record: ExcerptRecord;
      from: number;
      to: number;
      title: string;
    };

const chosenKey = (toolKey: string) => `practice-lab:excerpt-for:${toolKey}`;

function rememberedChoice(toolKey: string): string {
  try {
    return localStorage.getItem(chosenKey(toolKey)) ?? "";
  } catch {
    return "";
  }
}

/** Files the import button offers: MusicXML, Guitar Pro and text tab (read-score.ts tells them apart). */
import { FromMyFiles } from "../files/opening/pick";

const SCORE_ACCEPT = [
  ".musicxml",
  ".xml",
  ".mxl",
  "application/vnd.recordare.musicxml+xml",
  "application/vnd.recordare.musicxml",
  ".gp",
  ".gp3",
  ".gp4",
  ".gp5",
  ".gpx",
  ".gtp",
  ".txt",
  ".tab",
  "text/plain",
].join(",");

const PASTE_EXAMPLE = `e|-----0---|---------|
B|---1---1-|-3h5p3---|
G|-2-------|-------2-|
D|-2-------|---------|
A|-0-------|---------|
E|---------|---------|`;

/** Opens a score file chosen in the tool, as Import does; rejects with words for the musician. */
export type PassageFileOpener = (file: File) => Promise<void>;

/** A file with one part and no more bars than this, opened from the tool, is used whole, with no form to confirm. */
const WHOLE_FILE_BARS = 32;

/**
 * Pick the passage of real music a tool works with (tools with "excerpt": true): one of your
 * imported excerpts, or import a file (MusicXML, Guitar Pro or text tab), paste text tab or open
 * one from the score library (score-library.ts), and
 * choose a part and bars. The choice is remembered for the tool on this device.
 */
export function ExcerptPicker({
  toolKey,
  onChange,
  opener,
}: {
  toolKey: string;
  onChange: (excerpt: Excerpt | null) => void;
  /** Filled with a way to open a file from outside (the tool's own "Open a file"). */
  opener?: RefObject<PassageFileOpener | null>;
}) {
  const { confirm, dialog } = useConfirm();
  const { excerpts } = useServices();
  const [records, setRecords] = useState<ExcerptRecord[] | null>(null);
  const [selected, setSelected] = useState<string>(() =>
    rememberedChoice(toolKey),
  );
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Why your passages couldn't be read; they're only missing from the menu. */
  const [unread, setUnread] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [library, setLibrary] = useState<LibraryEntry[] | null>(null);
  const [libraryPick, setLibraryPick] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const latest = useRef(onChange);
  latest.current = onChange;

  useEffect(() => {
    let live = true;
    void excerpts.list().then(
      (list) => {
        if (!live) return;
        setRecords(list.sort((a, b) => b.updatedAt - a.updatedAt));
        setUnread(null);
      },
      (e: unknown) => {
        if (!live) return;
        // The tool starts on its own material: it waits for these.
        setRecords((list) => list ?? []);
        setUnread(explainError(e));
      },
    );
    return () => {
      live = false;
    };
  }, [excerpts, attempt]);

  // Tell the page what the tool should get whenever the choice (or the record) changes.
  const current = records?.find((r) => r.id === selected) ?? null;
  const examples = practiceExamples.get(toolKey);
  const sample =
    examples && Object.hasOwn(examples, selected)
      ? examples[selected]
      : undefined;
  const currentKey = current ? `${current.id}:${current.updatedAt}` : "";
  useEffect(() => {
    if (records === null) return;
    if (!current) {
      latest.current(sample ?? null);
      return;
    }
    try {
      latest.current(toExcerpt(current));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      latest.current(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on id and update time: records are new objects on every reload
  }, [currentKey, sample, records === null]);

  function choose(id: string) {
    setSelected(id);
    try {
      if (id) localStorage.setItem(chosenKey(toolKey), id);
      else localStorage.removeItem(chosenKey(toolKey));
    } catch {
      // Storage full or blocked: chosen for now, not remembered.
    }
  }

  function startEditing(score: ParsedScore, fileName: string) {
    setEditing(newPassage(score, fileName));
  }

  // The tool's own "Open a file": a short file with one part is used as it is (Change bars is there after);
  // otherwise the form above the tool asks for the part and bars. Errors are the tool's to show.
  useEffect(() => {
    if (!opener) return;
    opener.current = async (file) => {
      setError(null);
      setPasting(false);
      setBrowsing(false);
      setBusy(true);
      try {
        const score = await readScoreFile(file);
        const part = score.parts[0]!;
        const bars = part.measures.length;
        if (score.parts.length === 1 && !part.notes.length)
          throw new Error(
            "This file has no notes with a pitch to play (drum parts are left out).",
          );
        const passage = newPassage(score, file.name);
        if (
          score.parts.length === 1 &&
          bars <= WHOLE_FILE_BARS &&
          part.notes.length <= LIMITS_EXCERPT.notes
        )
          return await keep({ ...passage, from: 0, to: bars - 1 });
        setEditing(passage);
        requestAnimationFrame(() =>
          card.current?.scrollIntoView({ block: "nearest" }),
        );
      } finally {
        setBusy(false);
      }
    };
    return () => {
      opener.current = null;
    };
  });

  async function onFile(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      startEditing(await readScoreFile(file), file.name);
      setPasting(false);
    } catch (e) {
      setError(`Couldn't read ${file.name}: ${plainMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const editingPart: ParsedPart | null = editing
    ? editing.mode === "new"
      ? editing.score.parts[editing.part]!
      : editing.record.source
    : null;
  const defaultTitle = editing?.mode === "new" ? passageTitle(editing) : "";
  const noteCount =
    editing && editingPart
      ? editingPart.notes.filter(
          (n) => n.measure >= editing.from && n.measure <= editing.to,
        ).length
      : 0;

  function openLibrary() {
    const next = !browsing;
    setBrowsing(next);
    setPasting(false);
    setError(null);
    if (next) readLibrary();
  }

  /** The library's list. An empty one is one that couldn't be read, so it's asked for again. */
  function readLibrary() {
    if (library?.length) return;
    setLibrary(null);
    void loadLibrary().then((files) =>
      setLibrary(
        files.filter((f) =>
          ["musicxml", "guitar-pro", "text-tab"].includes(f.format),
        ),
      ),
    );
  }

  async function readLibraryFile() {
    const entry = library?.find((e) => e.id === libraryPick);
    if (!entry) return;
    setError(null);
    setBusy(true);
    try {
      const score = await readScoreFile(await fetchLibraryFile(entry));
      // The library's title: a song's file is often titled by its set ("4 Lieder, Op. 96").
      startEditing(
        { ...score, title: entry.title },
        entry.file.split("/").pop()!,
      );
      setBrowsing(false);
    } catch (e) {
      setError(`Couldn't open ${entry.title}. ${plainMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const libraryEntry = library?.find((e) => e.id === libraryPick) ?? null;

  function readPasted() {
    setError(null);
    try {
      startEditing(readPastedTab(pasted), "Pasted tab");
      setPasting(false);
      setPasted("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /** Save the passage, choose it for the tool and close the form. */
  async function keep(passage: Editing) {
    const { from, to } = passage;
    const stored =
      passage.mode === "new"
        ? null
        : await stillThere(excerpts, passage.record);
    if (passage.mode !== "new" && !stored)
      throw new Error(t("This passage was deleted, so nothing was saved."));
    const record =
      passage.mode === "new"
        ? newExcerptRecord("", {
            title: passage.title ?? passageTitle(passage),
            pieceTitle: passage.score.title,
            fileName: passage.fileName,
            part: passage.score.parts[passage.part]!,
            from,
            to,
          })
        : {
            ...(stored ?? passage.record),
            title:
              passage.title.trim().slice(0, 120) || passage.record.pieceTitle,
            from,
            to,
          };
    toExcerpt(record); // check it fits before saving
    // Offline the save waits on this device; the passage is ready to use.
    const saving = excerpts.save(record);
    const saved = (await sentOrQueued(saving)) ? await saving : record;
    setRecords((list) => [
      saved,
      ...(list ?? []).filter((r) => r.id !== saved.id),
    ]);
    choose(saved.id);
    setEditing(null);
  }

  async function save() {
    if (!editing) return;
    setError(null);
    setBusy(true);
    try {
      await keep(editing);
    } catch (e) {
      setError(plainMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(record: ExcerptRecord) {
    if (
      !(await confirm({
        title: `Delete "${record.title}"?`,
        body: <p>Tools that use it go back to their own material.</p>,
        action: "Delete passage",
      }))
    )
      return;
    setError(null);
    try {
      await sentOrQueued(excerpts.remove(record.id));
    } catch (e) {
      setError(explainError(e));
      return;
    }
    setRecords((list) => (list ?? []).filter((r) => r.id !== record.id));
    choose("");
  }

  const measureOptions = editingPart?.measures.map((m, i) => (
    <option key={i} value={i}>
      {m.number}
    </option>
  ));

  return (
    <Card
      ref={card}
      as="section"
      pad="sm"
      className={c("excerpt-picker")}
      data-testid="excerpt-picker"
      aria-label="Passage of music"
    >
      {dialog}
      <div className={c("row excerpt-row")}>
        <label className={c("excerpt-choice")}>
          <span className="field-label">Music</span>
          <select
            value={current || sample ? selected : ""}
            data-testid="excerpt-select"
            onChange={(event) => {
              // The last choice opens the score library (on phones its button is hidden to keep one row).
              if (event.target.value === LIBRARY_OPTION) {
                if (!browsing) openLibrary();
                return;
              }
              setBrowsing(false);
              setError(null);
              choose(event.target.value);
            }}
            disabled={records === null}
          >
            <option value="">
              {examples && !sample && !current ? "Examples…" : "Built-in"}
            </option>
            {examples && (
              <optgroup label="Practice examples">
                {Object.entries(examples).map(([id, example]) => (
                  <option key={id} value={id}>
                    {example.title}
                  </option>
                ))}
              </optgroup>
            )}
            {records && records.length > 0 && (
              <optgroup label="Your passages">
                {records.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.title}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={LIBRARY_OPTION}>Free scores and tabs…</option>
          </select>
        </label>
        {current && (
          <>
            <span className={c("muted small")} data-testid="excerpt-summary">
              {current.source.name} · {barsLabel(current)}
            </span>
            <Button
              size="sm"
              onClick={() =>
                setEditing({
                  mode: "edit",
                  record: current,
                  from: current.from,
                  to: current.to,
                  title: current.title,
                })
              }
            >
              Change bars
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => void remove(current)}
            >
              Delete
            </Button>
          </>
        )}
        <Button
          size="sm"
          data-testid="excerpt-import"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          title="MusicXML (.musicxml, .mxl), Guitar Pro (.gp, .gp5, .gpx…) or text tab (.txt)"
          aria-label="Import score or tab…"
        >
          <span className={c("label-long")}>Import score or tab…</span>
          <span className={c("label-short")} aria-hidden="true">
            Import…
          </span>
        </Button>
        <Button
          size="sm"
          data-testid="excerpt-paste"
          aria-expanded={pasting}
          disabled={busy}
          onClick={() => {
            setPasting(!pasting);
            setBrowsing(false);
            setError(null);
          }}
        >
          Paste tab
        </Button>
        <Button
          size="sm"
          data-testid="excerpt-library"
          aria-expanded={browsing}
          disabled={busy}
          onClick={openLibrary}
          title="Free scores and tabs that come with Practice Lab"
        >
          Library…
        </Button>
        <FromMyFiles
          accept={SCORE_ACCEPT}
          testId="excerpt-from-my-files"
          disabled={busy}
          onFile={(file) => void onFile(file)}
        />
        <input
          ref={fileInput}
          type="file"
          hidden
          accept={SCORE_ACCEPT}
          data-testid="excerpt-file"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </div>

      {browsing && (
        <div className={c("excerpt-paste")} data-testid="excerpt-library-panel">
          {library === null ? (
            <p className={c("muted small")}>Loading the library…</p>
          ) : library.length === 0 ? (
            <p className={c("muted small")}>
              The library isn't available right now. You can still import a
              file. <TryAgain size="sm" onRetry={readLibrary} />
            </p>
          ) : (
            <>
              <Field label="Free scores and tabs (public domain or Creative Commons)">
                <select
                  data-testid="excerpt-library-select"
                  value={libraryPick}
                  onChange={(event) => setLibraryPick(event.target.value)}
                >
                  <option value="">Choose a piece…</option>
                  {groupLibrary(library).map(([group, entries]) => (
                    <optgroup key={group} label={group}>
                      {entries.map((e) => (
                        <option key={e.id} value={e.id}>
                          {libraryLabel(e)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
              {libraryEntry && (
                <p
                  className={c("muted small")}
                  data-testid="excerpt-library-credit"
                >
                  {libraryEntry.composer}. {libraryEntry.credit} (
                  <a
                    href={libraryEntry.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {libraryEntry.license}
                  </a>
                  ), level: {libraryEntry.level}.
                </p>
              )}
              <div className={c("row")}>
                <Button
                  variant="primary"
                  data-testid="excerpt-library-open"
                  disabled={!libraryEntry || busy}
                  onClick={() => void readLibraryFile()}
                >
                  Open
                </Button>
                <Button onClick={() => setBrowsing(false)}>Cancel</Button>
              </div>
            </>
          )}
        </div>
      )}

      {pasting && (
        <div className={c("excerpt-paste")}>
          <Field label="Paste text tab (one line per string)">
            <textarea
              data-testid="excerpt-paste-text"
              rows={8}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              placeholder={PASTE_EXAMPLE}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
            />
          </Field>
          <div className={c("row")}>
            <Button
              variant="primary"
              data-testid="excerpt-paste-read"
              disabled={!pasted.trim()}
              onClick={readPasted}
            >
              Read tab
            </Button>
            {!pasted && (
              <Button onClick={() => setPasted(PASTE_EXAMPLE)}>
                Use example tab
              </Button>
            )}
            <Button
              onClick={() => {
                setPasting(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {editing && editingPart && (
        <div className={c("excerpt-form")} data-testid="excerpt-form">
          {editing.mode === "new" && editing.score.parts.length > 1 && (
            <Field label="Part">
              <select
                value={editing.part}
                data-testid="excerpt-part"
                onChange={(event) => {
                  const part = Number(event.target.value);
                  setEditing({
                    ...editing,
                    part,
                    ...firstBars(editing.score.parts[part]!),
                  });
                }}
              >
                {editing.score.parts.map((part, i) => (
                  <option key={part.id} value={i}>
                    {part.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="From bar">
            <select
              value={editing.from}
              data-testid="excerpt-from"
              onChange={(event) => {
                const from = Number(event.target.value);
                setEditing({
                  ...editing,
                  from,
                  to: Math.max(from, editing.to),
                });
              }}
            >
              {measureOptions}
            </select>
          </Field>
          <Field label="To bar">
            <select
              value={editing.to}
              data-testid="excerpt-to"
              onChange={(event) => {
                const to = Number(event.target.value);
                setEditing({
                  ...editing,
                  to,
                  from: Math.min(to, editing.from),
                });
              }}
            >
              {measureOptions}
            </select>
          </Field>
          <Field label="Name" className={c("excerpt-title")}>
            <input
              type="text"
              maxLength={120}
              data-testid="excerpt-title"
              value={
                editing.mode === "new"
                  ? (editing.title ?? defaultTitle)
                  : editing.title
              }
              onChange={(event) =>
                setEditing({ ...editing, title: event.target.value } as Editing)
              }
            />
          </Field>
          <span className={c("muted small")}>
            {editingPart.measures.length}{" "}
            {editingPart.measures.length === 1 ? "bar" : "bars"} in all;{" "}
            {noteCount} {noteCount === 1 ? "note" : "notes"} chosen.
          </span>
          {noteCount === 0 && (
            <p className={c("muted small")} data-testid="excerpt-empty">
              {editing.from === editing.to
                ? `Bar ${editingPart.measures[editing.from]?.number} has`
                : `Bars ${editingPart.measures[editing.from]?.number}–${editingPart.measures[editing.to]?.number} have`}{" "}
              no notes in this part: choose other bars
              {editing.mode === "new" && editing.score.parts.length > 1
                ? " or another part"
                : ""}
              .
            </p>
          )}
          {editingPart.skipped?.length ? (
            <p className={c("muted small")} data-testid="excerpt-skipped">
              Not in the passage: {editingPart.skipped.join(", ")}. The rest
              plays as written.
            </p>
          ) : null}
          <div className={c("row")}>
            <Button
              variant="primary"
              data-testid="excerpt-save"
              disabled={busy || noteCount === 0}
              onClick={() => void save()}
            >
              Use these bars
            </Button>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </div>
      )}
      {unread && (
        <p className="error" role="alert" data-testid="excerpt-unread">
          {t("Your passages didn't load.")} {unread}{" "}
          <TryAgain size="sm" onRetry={() => setAttempt((n) => n + 1)} />
        </p>
      )}
      {error && (
        <p className="error" role="alert" data-testid="excerpt-error">
          {error}
        </p>
      )}
      {!current && !editing && !pasting && (
        <p className={c("muted small")} data-testid="excerpt-hint">
          {sample ? (
            `${sample.part} · ${sample.measures.length} bar${sample.measures.length === 1 ? "" : "s"} · ${sample.tempo} BPM. Choose Built-in to go back.`
          ) : (
            <>
              {examples && "Start with the music below or choose an example. "}
              You can also import MusicXML, Guitar Pro or text tab.
            </>
          )}
        </p>
      )}
    </Card>
  );
}

type NewPassage = Extract<Editing, { mode: "new" }>;

/** A file just read, with its first part and first bars chosen. */
const newPassage = (score: ParsedScore, fileName: string): NewPassage => ({
  mode: "new",
  score,
  fileName,
  part: 0,
  ...firstBars(score.parts[0]!),
  title: null,
});

/** "Minuet, bars 1–8". */
const passageTitle = ({ score, part, from, to }: NewPassage) =>
  `${score.title}, ${barsLabel({ source: score.parts[part]!, from, to })}`;

/** Up to eight bars starting at the part's first note (a score often opens with empty bars). */
function firstBars(part: ParsedPart): { from: number; to: number } {
  const last = part.measures.length - 1;
  const first = part.notes.reduce(
    (lowest, note) => Math.min(lowest, note.measure),
    Infinity,
  );
  const from = Number.isFinite(first) ? Math.min(last, Math.max(0, first)) : 0;
  return { from, to: Math.min(last, from + 7) };
}
