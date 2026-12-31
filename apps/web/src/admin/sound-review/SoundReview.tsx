import { isEnter } from "@practice-lab/protocol";
import type { Firestore } from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { Badge, Button, Card, Segmented } from "../../ui";
import {
  currentRating,
  flagsFor,
  GROUPS,
  groupLoudness,
  LOUDNESS_LU,
  matchesFilter,
  nextUnrated,
  NOTE_MAX,
  ratingsText,
  tally,
  VERDICTS,
  verdictOf,
  type Clip,
  type Filter,
  type Flag,
  type FlagKind,
  type Rating,
  type Ratings,
  type Verdict,
} from "./sound-review";
import { clipUrl, MANIFEST } from "./sound-review-clips";
import { loadRatings, saveRating } from "./sound-review-store";
import admin from "../AdminPage.module.css";
import styles from "./SoundReview.module.css";

const c = classes(styles, admin);

const AUTO_NEXT_KEY = "practice-lab:sound-review-auto-next";

const FLAG_TONE: Record<FlagKind, "bad" | "warn"> = {
  silent: "bad",
  gap: "bad",
  clips: "bad",
  hot: "warn",
  loud: "warn",
  quiet: "warn",
  thin: "warn",
};

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unrated", label: "Not rated" },
  { value: "changed", label: "Changed since rated" },
  { value: "flagged", label: "Flagged" },
  { value: "fix", label: "Fix" },
  { value: "cut", label: "Cut" },
];

/** A note field, looked up when a verdict wants a note. */
type NoteRef = () => HTMLInputElement | null | undefined;

const minutes = Math.ceil(
  MANIFEST.clips.reduce((sum, clip) => sum + clip.measures.seconds, 0) / 60,
);

/**
 * Sound review (professional tool plan, tasks 0.5 and 1.2): every band style, instrument, drone
 * sound and click as the app renders it, with the machine's flags, to rate keep, fix or cut. Ratings
 * are saved to the admin account and change nothing in the pickers: acting on them is a later task.
 */
export function SoundReview({ db }: { db: Firestore | null }) {
  const { clips } = MANIFEST;
  const flags = useMemo(() => flagsFor(clips), [clips]);
  const [ratings, setRatings] = useState<Ratings>({});
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [autoNext, setAutoNext] = useState(() => {
    try {
      return localStorage.getItem(AUTO_NEXT_KEY) !== "off";
    } catch {
      return true;
    }
  });
  const [current, setCurrent] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const nowNote = useRef<HTMLInputElement>(null);
  const rowNotes = useRef(new Map<string, HTMLInputElement>());
  // The ratings as of this moment, for saves made before React has re-rendered.
  const latest = useRef<Ratings>(ratings);

  function update(next: Ratings) {
    latest.current = next;
    setRatings(next);
  }

  useEffect(() => {
    if (!db) return;
    let live = true;
    loadRatings(db)
      .then((found) => {
        if (!live) return;
        update(found);
        setLoaded(true);
      })
      .catch((e: unknown) => {
        if (live) setMessage(`Couldn't load ratings: ${(e as Error).message}`);
      });
    return () => {
      live = false;
    };
  }, [db]);

  const counts = tally(clips, ratings);
  const clip = clips.find((x) => x.id === current);
  const canRate = Boolean(db) && loaded;

  function play(target: Clip) {
    const player = audio.current;
    if (!player) return;
    if (target.id !== current || !player.src) player.src = clipUrl(target.file);
    player.currentTime = 0;
    setCurrent(target.id);
    player.play().catch((e: unknown) => {
      // A newer play or pause interrupts the last one: that isn't a failure.
      if ((e as Error).name !== "AbortError")
        setMessage(`Couldn't play ${target.name}: press play again.`);
    });
  }

  function toggle(target: Clip) {
    if (target.id === current && playing) audio.current?.pause();
    else play(target);
  }

  function next(after: string | null) {
    const pool =
      filter === "flagged" || filter === "changed"
        ? clips.filter(
            (x) =>
              x.id === after || matchesFilter(x, filter, latest.current, flags),
          )
        : clips;
    const found = nextUnrated(pool, latest.current, after ?? undefined);
    if (!found) {
      audio.current?.pause();
      setMessage("Nothing left to rate here.");
      return;
    }
    play(found);
    setTimeout(
      () =>
        document
          .getElementById(`sound-${found.id}`)
          ?.scrollIntoView({ block: "center" }),
      0,
    );
  }

  function save(
    target: Clip,
    change: { verdict?: Verdict | ""; note?: string },
  ) {
    if (!db || !canRate) return;
    const before = latest.current[target.id];
    const now = currentRating(target, latest.current);
    const verdict = change.verdict ?? now?.verdict;
    const note = (change.note ?? now?.note ?? "").trim().slice(0, NOTE_MAX);
    const rating: Rating = {
      hash: target.hash,
      at: Date.now(),
      ...(verdict ? { verdict } : {}),
      ...(note ? { note } : {}),
    };
    update({ ...latest.current, [target.id]: rating });
    saveRating(db, target.id, rating).then(
      () => setMessage(""),
      (e: unknown) => {
        // Put it back, unless it has been changed again since.
        if (latest.current[target.id] === rating) {
          const reverted = { ...latest.current };
          if (before) reverted[target.id] = before;
          else delete reverted[target.id];
          update(reverted);
        }
        setMessage(`Couldn't save ${target.name}: ${(e as Error).message}`);
      },
    );
  }

  /** Keep moves on to the next one; Fix and Cut wait for a note (Enter moves on). */
  function rate(target: Clip, verdict: Verdict, noteField: NoteRef) {
    if (!canRate) return;
    const clearing = verdictOf(target, latest.current) === verdict;
    save(target, { verdict: clearing ? "" : verdict });
    if (clearing) return;
    if (verdict !== "keep") {
      // After the click has finished, so the button doesn't take the focus back.
      setTimeout(() => noteField()?.focus(), 0);
    } else if (autoNext && target.id === current) next(target.id);
  }

  /** Enter in a note field: it has been saved; move on if this is the clip being rated. */
  function entered(target: Clip) {
    if (autoNext && target.id === current && verdictOf(target, latest.current))
      next(target.id);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat)
        return;
      const target = event.target as HTMLElement;
      // Only from this section, or with nothing focused; never while typing.
      if (target !== document.body && !body.current?.contains(target)) return;
      if (target.matches('input:not([type="checkbox"]), textarea, select'))
        return;
      if (!clip) return;
      const key = event.key.toLowerCase();
      const verdict = VERDICTS.find((v) => v.key === key);
      if (verdict) rate(clip, verdict.id, () => nowNote.current);
      else if (key === "r") play(clip);
      else if (key === "n") next(clip.id);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const [copied, setCopied] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(ratingsText(MANIFEST, ratings));
      setCopied("Copied. Paste it into the chat.");
    } catch {
      setCopied("Couldn't copy here.");
    }
  }

  const controls = (target: Clip, noteField: NoteRef) => (
    <Segmented<Verdict | "">
      label={`Rate ${target.name}`}
      className={c("sound-verdicts", !canRate && "sound-off")}
      options={VERDICTS.map((v) => ({ value: v.id, label: v.label }))}
      value={verdictOf(target, ratings) ?? ""}
      onChange={(verdict) => verdict && rate(target, verdict, noteField)}
    />
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="sounds"
      className={c("admin-card")}
      aria-labelledby="sounds-title"
    >
      <div ref={body} className={c("sound-review")}>
        <h2 id="sounds-title">Sound review</h2>
        <p className={c("muted small")}>
          Every band style, instrument, drone sound and click as the app renders
          it: about {minutes} minutes of audio. Put on headphones, then say
          Keep, Fix or Cut for each. Nothing changes in the pickers yet. The
          flags are what a machine measured, as hints. Keys once one has played:
          K keep, F fix, C cut, R replay, N next. Clips rendered{" "}
          {new Date(MANIFEST.renderedAt).toLocaleDateString()} at{" "}
          <code>{MANIFEST.commit}</code>.
        </p>
        {!db && (
          <p className={c("muted small")}>
            Firebase isn&apos;t configured here, so you can listen but ratings
            aren&apos;t saved.
          </p>
        )}
        <audio
          ref={audio}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          data-testid="sound-player"
        />

        <div className={c("sound-now")} data-testid="sound-now">
          <p className={c("sound-progress")} data-testid="sound-progress">
            <strong>
              {counts.rated} of {counts.total} rated
            </strong>{" "}
            <span className={c("muted small")}>
              {counts.keep} keep · {counts.fix} fix · {counts.cut} cut
            </span>
          </p>
          <progress
            max={counts.total}
            value={counts.rated}
            aria-label="Rated so far"
          />
          {clip ? (
            <>
              <p className={c("sound-name")}>
                <strong data-testid="sound-now-name">{clip.name}</strong>
                <Flags flags={flags.get(clip.id)!} />
              </p>
              <div className={c("row sound-actions")}>
                <Button size="sm" onClick={() => toggle(clip)}>
                  {playing ? "Pause" : "Play"}
                </Button>
                {controls(clip, () => nowNote.current)}
                <Button size="sm" onClick={() => next(clip.id)}>
                  Next
                </Button>
              </div>
              <NoteField
                key={clip.id}
                label={`Note on ${clip.name}, playing now`}
                note={currentRating(clip, ratings)?.note ?? ""}
                disabled={!canRate}
                inputRef={(el) => {
                  nowNote.current = el;
                }}
                onSave={(note) => save(clip, { note })}
                onEnter={() => entered(clip)}
              />
            </>
          ) : (
            <p className={c("row")}>
              <Button variant="primary" onClick={() => next(null)}>
                {counts.rated ? "Carry on" : "Start listening"}
              </Button>
            </p>
          )}
          <label className={c("row small sound-auto")}>
            <input
              type="checkbox"
              checked={autoNext}
              onChange={(event) => {
                setAutoNext(event.target.checked);
                try {
                  localStorage.setItem(
                    AUTO_NEXT_KEY,
                    event.target.checked ? "on" : "off",
                  );
                } catch {
                  // private window: the choice lasts until reload
                }
              }}
            />
            Play the next one by itself (after Keep, or Enter in a note)
          </label>
        </div>

        <div className={c("row sound-tools")}>
          <Segmented
            label="Show"
            options={FILTERS}
            value={filter}
            onChange={setFilter}
          />
          <Button size="sm" onClick={() => void copy()}>
            Copy ratings
          </Button>
          {copied && <span className={c("muted small")}>{copied}</span>}
        </div>
        {message && (
          <p className={c("small")} role="status">
            {message}
          </p>
        )}

        {GROUPS.map((group) => {
          const shown = clips.filter(
            (x) =>
              x.group === group.id &&
              // The one playing stays, so rating it doesn't take it off the list mid-note.
              (x.id === current || matchesFilter(x, filter, ratings, flags)),
          );
          const loudness = groupLoudness(clips, group.id);
          if (!shown.length) return null;
          return (
            <div key={group.id} className={c("sound-group")}>
              <h3>{group.label}</h3>
              {loudness && (
                <p className={c("muted small")}>
                  Middle loudness {loudness.median.toFixed(1)} LUFS; quietest to
                  loudest {loudness.spread.toFixed(1)} LU
                  {group.id === "style" &&
                    ` (the plan asks for ${LOUDNESS_LU} at most)`}
                  .
                </p>
              )}
              <ul>
                {shown.map((x) => {
                  const rating = currentRating(x, ratings);
                  return (
                    <li
                      key={x.id}
                      id={`sound-${x.id}`}
                      className={c(
                        "sound-row",
                        x.id === current && "sound-current",
                      )}
                      data-testid={`sound-${x.id}`}
                    >
                      <Button
                        size="sm"
                        aria-label={`${x.id === current && playing ? "Pause" : "Play"} ${x.name}`}
                        onClick={() => toggle(x)}
                      >
                        {x.id === current && playing ? "❚❚" : "▶"}
                      </Button>
                      <div className={c("sound-what")}>
                        <p className={c("sound-name")}>
                          <strong>{x.name}</strong>
                          <Flags flags={flags.get(x.id)!} />
                          {ratings[x.id] && !rating && (
                            <Badge tone="accent">
                              Sound changed since you rated it
                            </Badge>
                          )}
                        </p>
                        <p className={c("muted small")}>{x.detail}</p>
                        <p className={c("muted small")}>
                          {numbers(x, loudness?.median)}
                        </p>
                        {flags.get(x.id)!.map((f) => (
                          <p key={f.kind} className={c("small sound-why")}>
                            {f.why}
                          </p>
                        ))}
                      </div>
                      <div className={c("sound-rate")}>
                        {controls(x, () => rowNotes.current.get(x.id))}
                        <NoteField
                          label={`Note on ${x.name}`}
                          note={rating?.note ?? ""}
                          disabled={!canRate}
                          inputRef={(el) => {
                            if (el) rowNotes.current.set(x.id, el);
                            else rowNotes.current.delete(x.id);
                          }}
                          onSave={(note) => save(x, { note })}
                          onEnter={() => entered(x)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function numbers(clip: Clip, middle: number | undefined) {
  const { lufs, peak } = clip.measures;
  const parts = [`${clip.measures.seconds.toFixed(1)} s`];
  if (lufs !== null) {
    const off = middle === undefined ? 0 : lufs - middle;
    parts.push(
      `${lufs.toFixed(1)} LUFS (${off >= 0 ? "+" : "−"}${Math.abs(off).toFixed(1)})`,
    );
  }
  parts.push(`peak ${peak.toFixed(2)}`);
  if (clip.tone)
    parts.push(
      `fundamental ${Math.round(clip.tone.share * 100)}%, moves ${clip.tone.movement.toFixed(1)} dB`,
    );
  return parts.join(" · ");
}

function Flags({ flags }: { flags: Flag[] }) {
  return flags.map((f) => (
    <Badge key={f.kind} tone={FLAG_TONE[f.kind]} title={f.why}>
      {f.label}
    </Badge>
  ));
}

/** A note, saved when the field is left or on Enter. */
function NoteField({
  label,
  note,
  disabled,
  inputRef,
  onSave,
  onEnter,
}: {
  label: string;
  note: string;
  disabled: boolean;
  inputRef: (el: HTMLInputElement | null) => void;
  onSave: (note: string) => void;
  onEnter: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  function commit() {
    if (draft !== null && draft.trim() !== note) onSave(draft);
    setDraft(null);
  }
  return (
    <input
      ref={inputRef}
      type="text"
      className={c("sound-note")}
      aria-label={label}
      placeholder="Note (optional)"
      maxLength={NOTE_MAX}
      disabled={disabled}
      value={draft ?? note}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (!isEnter(event)) return;
        // Leaving the field saves it.
        event.currentTarget.blur();
        onEnter();
      }}
    />
  );
}
