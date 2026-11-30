import type { ModelInfo } from "@practice-lab/protocol";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { EFFORT_GUIDE, MODEL_GUIDE } from "./model-guide";
import { classes } from "../app/classes";
import styles from "./ModelGuide.module.css";

const c = classes(styles);

function livePrice(models: ModelInfo[], id: string) {
  const m = models.find((x) => x.id === id);
  return m && m.inputPrice !== null && m.outputPrice !== null ? `$${m.inputPrice} in · $${m.outputPrice} out per M tokens` : null;
}

const money = (n: number) => (n < 0.02 ? "about 1¢" : `$${n.toFixed(2)}`);

/**
 * A "?" next to a model box. Hovering it (or focusing or clicking it) opens a panel that
 * explains the models and effort levels; choosing one from the panel fills the box.
 */
export function ModelGuide({ models, current, onPick }: {
  models: ModelInfo[];
  current: string;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // Clicking pins the panel open, so it stays while the pointer wanders off.
  const [pinned, setPinned] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  const panelId = useId();

  const show = () => { window.clearTimeout(closeTimer.current); setOpen(true); };
  const hideSoon = () => {
    if (pinned) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 250);
  };
  const close = () => { setOpen(false); setPinned(false); };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    const onDown = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Fixed to the viewport, next to the "?", kept on screen whichever side of the page it's on.
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (!r) return;
      const margin = 12;
      const width = Math.min(560, window.innerWidth - margin * 2);
      const left = Math.max(margin, Math.min(r.right - width, window.innerWidth - width - margin));
      const below = window.innerHeight - r.bottom - margin - 8;
      const above = r.top - margin - 8;
      const down = below >= 320 || below >= above;
      setPlace(down
        ? { left, width, top: r.bottom + 8, maxHeight: Math.min(640, below) }
        : { left, width, bottom: window.innerHeight - r.top + 8, maxHeight: Math.min(640, above) });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => { window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [open]);

  return (
    <div className={c("model-guide")} ref={root} onMouseEnter={show} onMouseLeave={hideSoon}>
      <button
        type="button"
        ref={trigger}
        className={c("model-guide-trigger")}
        aria-label="Which model should I use?"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="model-guide-open"
        onFocus={show}
        onClick={() => { if (open && pinned) close(); else { setOpen(true); setPinned(true); } }}
      >
        ?
      </button>
      {open && (
        <div id={panelId} className={c("model-guide-panel")} style={place} role="dialog" aria-label="Choosing a model" data-testid="model-guide">
          <div className={c("model-guide-head")}>
            <h3>Choosing a model</h3>
            <button type="button" className={c("link")} onClick={close}>Close</button>
          </div>
          <p className={c("muted small")}>
            The first four were tested by building the same 4 practice tools with each. Times and costs are per tool at medium effort. Prices are OpenRouter's current ones.
          </p>
          <ul className={c("model-guide-list")}>
            {MODEL_GUIDE.map((m) => {
              const price = livePrice(models, m.id);
              const chosen = m.id === current;
              return (
                <li key={m.id} className={c(chosen ? "chosen" : undefined)} data-testid="model-guide-item">
                  <div className={c("model-guide-title")}>
                    <strong>{m.name}</strong>
                    <span className={c("model-guide-tag")}>{m.tag}</span>
                    <button type="button" className={c(chosen ? "" : "primary")} disabled={chosen} onClick={() => { onPick(m.id); close(); }} data-testid="model-guide-use">
                      {chosen ? "In use" : "Use"}
                    </button>
                  </div>
                  <p>{m.bestFor}</p>
                  {m.watchOut && <p className={c("muted")}>{m.watchOut}</p>}
                  <p className={c("model-guide-stats")}>
                    {m.tested ? <span>Tested: {m.tested.seconds} s · {money(m.tested.costPerTool)} per tool · {m.tested.clean} ran without errors</span> : <span>Not tested yet</span>}
                    {price && <span>{price}</span>}
                  </p>
                </li>
              );
            })}
          </ul>
          <h4>Effort</h4>
          <dl className={c("model-guide-effort")}>
            {EFFORT_GUIDE.map((e) => (
              <div key={e.effort}><dt>{e.effort[0]!.toUpperCase() + e.effort.slice(1)}</dt><dd>{e.text}</dd></div>
            ))}
          </dl>
          <p className={c("muted small")}>You can also type any model ID from openrouter.ai/models.</p>
        </div>
      )}
    </div>
  );
}

/** Options for a model box's datalist: OpenRouter's list, plus guide models it's missing (e.g. when the list didn't load). */
export function modelOptions(models: ModelInfo[]) {
  const listed = new Set(models.map((m) => m.id));
  const extra = MODEL_GUIDE.filter((m) => !listed.has(m.id)).map((m) => ({ id: m.id, label: `★ ${m.name}` }));
  return [
    ...models.map((m) => ({ id: m.id, label: `${m.recommended ? "★ " : ""}${m.name}${m.inputPrice !== null ? ` · $${m.inputPrice}/$${m.outputPrice}` : ""}` })),
    ...extra,
  ];
}
