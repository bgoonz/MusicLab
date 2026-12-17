import type { ModelInfo } from "@practice-lab/protocol";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { EFFORT_GUIDE, MODEL_GUIDE } from "./model-guide";
import { AUTO_MODEL, isAuto } from "../app/ai-progress";
import { Popover } from "../app/Popover";
import { classes } from "../app/classes";
import { Badge, Button } from "../ui";
import styles from "./ModelGuide.module.css";

const c = classes(styles);

function livePrice(models: ModelInfo[], id: string) {
  const m = models.find((x) => x.id === id);
  return m && m.inputPrice !== null && m.outputPrice !== null
    ? `$${m.inputPrice} in · $${m.outputPrice} out per M tokens`
    : null;
}

const money = (n: number) => (n < 0.02 ? "about 1¢" : `$${n.toFixed(2)}`);

/**
 * A "?" next to a model box. Hovering it (or focusing or clicking it) opens a panel that
 * explains the models and effort levels; choosing one from the panel fills the box.
 */
export function ModelGuide({
  models,
  current,
  onPick,
}: {
  models: ModelInfo[];
  current: string;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // Clicking pins the panel open, so it stays while the pointer wanders off.
  const [pinned, setPinned] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  const panelId = useId();

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    if (pinned) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 250);
  };
  const close = () => {
    setOpen(false);
    setPinned(false);
  };

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Fixed to the viewport, next to the "?", kept on screen whichever side of the page it's on.
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (!r) return;
      const margin = 12;
      const width = Math.min(560, window.innerWidth - margin * 2);
      const left = Math.max(
        margin,
        Math.min(r.right - width, window.innerWidth - width - margin),
      );
      const below = window.innerHeight - r.bottom - margin - 8;
      const above = r.top - margin - 8;
      const down = below >= 320 || below >= above;
      setPlace(
        down
          ? { left, width, top: r.bottom + 8, maxHeight: Math.min(640, below) }
          : {
              left,
              width,
              bottom: window.innerHeight - r.top + 8,
              maxHeight: Math.min(640, above),
            },
      );
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  return (
    <Popover
      className={c("model-guide")}
      open={open}
      onDismiss={close}
      onMouseEnter={show}
      onMouseLeave={hideSoon}
    >
      <button
        type="button"
        ref={trigger}
        className={c("icon-button icon-sm model-guide-trigger")}
        aria-label="Which model should I use?"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="model-guide-open"
        onFocus={show}
        onClick={() => {
          if (open && pinned) close();
          else {
            setOpen(true);
            setPinned(true);
          }
        }}
      >
        ?
      </button>
      {open && (
        <div
          id={panelId}
          className={c("pop-surface model-guide-panel")}
          style={place}
          role="dialog"
          aria-label="Choosing a model"
          data-testid="model-guide"
        >
          <div className={c("model-guide-head")}>
            <h3>Choosing a model</h3>
            <Button variant="link" onClick={close}>
              Close
            </Button>
          </div>
          <p className={c("muted small")}>
            The first four were tested by building the same 4 practice tools
            with each. Times and costs are per tool at medium effort. Prices are
            OpenRouter's current ones.
          </p>
          <ul className={c("model-guide-list")}>
            {MODEL_GUIDE.map((m) => {
              const price = livePrice(models, m.id);
              const chosen = m.id === current;
              return (
                <li
                  key={m.id}
                  className={c(chosen ? "chosen" : undefined)}
                  data-testid="model-guide-item"
                >
                  <div className={c("model-guide-title")}>
                    <strong>{m.name}</strong>
                    <Badge tone="accent">{m.tag}</Badge>
                    <Button
                      size="sm"
                      variant={chosen ? "secondary" : "primary"}
                      disabled={chosen}
                      onClick={() => {
                        onPick(m.id);
                        close();
                      }}
                      data-testid="model-guide-use"
                    >
                      {chosen ? "In use" : "Use"}
                    </Button>
                  </div>
                  <p>{m.bestFor}</p>
                  {m.watchOut && <p className={c("muted")}>{m.watchOut}</p>}
                  <p className={c("model-guide-stats")}>
                    {m.tested ? (
                      <span>
                        Tested: {m.tested.seconds} s ·{" "}
                        {money(m.tested.costPerTool)} per tool ·{" "}
                        {m.tested.clean} ran without errors
                      </span>
                    ) : (
                      <span>Not tested yet</span>
                    )}
                    {price && <span>{price}</span>}
                  </p>
                </li>
              );
            })}
          </ul>
          <h4>Effort</h4>
          <dl className={c("model-guide-effort")}>
            {EFFORT_GUIDE.map((e) => (
              <div key={e.effort}>
                <dt>{e.effort[0]!.toUpperCase() + e.effort.slice(1)}</dt>
                <dd>{e.text}</dd>
              </div>
            ))}
          </dl>
          <p className={c("muted small")}>
            You can also type any model ID from openrouter.ai/models.
          </p>
        </div>
      )}
    </Popover>
  );
}

/** " · $in/$out" per million tokens; nothing when a price is missing or negative (OpenRouter's router models report -1). */
export const priceLabel = (m: ModelInfo | undefined) =>
  m &&
  m.inputPrice !== null &&
  m.outputPrice !== null &&
  m.inputPrice >= 0 &&
  m.outputPrice >= 0
    ? ` · $${m.inputPrice}/$${m.outputPrice}`
    : "";
/** "Anthropic: Claude Opus 5.5" → "Claude Opus 5.5" (the group already says who makes it). */
const shortName = (m: ModelInfo) => m.name.replace(/^[^:]+:\s*/, "");
/** OpenRouter's maker name ("Anthropic" from "Anthropic: …"), else the id's prefix. */
const maker = (m: ModelInfo) =>
  m.name.includes(":")
    ? m.name.split(":")[0]!.trim()
    : m.id.split("/")[0]!.replace(/^~/, "");

/**
 * What a model picker lists: the guide's recommended models first, then every other model OpenRouter
 * offers, grouped by maker. Batch variants are left out (they answer hours later, so they're no use
 * for building a tool).
 */
export function modelChoices(models: ModelInfo[]) {
  const byId = new Map(models.map((m) => [m.id, m]));
  const recommended = MODEL_GUIDE.map((g) => ({
    id: g.id,
    label: `${g.name} — ${g.tag}${priceLabel(byId.get(g.id))}`,
  }));
  const guided = new Set(MODEL_GUIDE.map((g) => g.id));
  const groups = new Map<string, { id: string; label: string }[]>();
  for (const m of models) {
    if (guided.has(m.id) || m.id.endsWith(":batch")) continue;
    const group = maker(m);
    groups.set(group, [
      ...(groups.get(group) ?? []),
      { id: m.id, label: `${shortName(m)}${priceLabel(m)}` },
    ]);
  }
  const others = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, options]) => ({
      group,
      options: options.sort((a, b) => a.label.localeCompare(b.label)),
    }));
  return {
    recommended,
    others,
    total:
      recommended.length + others.reduce((sum, g) => sum + g.options.length, 0),
  };
}

const CUSTOM = "__custom";

/** The Auto choice's label in model pickers. */
export const AUTO_LABEL = "Auto: picks a model for each request";

/**
 * A model picker: a real dropdown with every model (recommended ones first), and "Another model…"
 * for typing any OpenRouter id. `defaultLabel` adds an empty first choice that means "the default".
 */
export function ModelSelect({
  models,
  value,
  onChange,
  label,
  testId,
  defaultLabel,
  autoLabel,
}: {
  models: ModelInfo[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  testId?: string;
  defaultLabel?: string;
  /** Adds "Auto" first (value AUTO_MODEL): a short call picks the model for each request. */
  autoLabel?: string;
}) {
  const choices = modelChoices(models);
  const known = (id: string) =>
    choices.recommended.some((o) => o.id === id) ||
    choices.others.some((g) => g.options.some((o) => o.id === id));
  const [typing, setTyping] = useState(false);
  // Typing an id, or a saved id that isn't in the list (a model OpenRouter dropped, or the list didn't load).
  const custom =
    typing || (value !== "" && !(autoLabel && isAuto(value)) && !known(value));
  return (
    <div className={c("model-select")}>
      <select
        aria-label={label}
        data-testid={testId}
        value={custom ? CUSTOM : value}
        onChange={(event) => {
          if (event.target.value === CUSTOM) {
            setTyping(true);
            return;
          }
          setTyping(false);
          onChange(event.target.value);
        }}
      >
        {autoLabel !== undefined && (
          <option value={AUTO_MODEL}>{autoLabel}</option>
        )}
        {defaultLabel !== undefined && <option value="">{defaultLabel}</option>}
        <optgroup label="Recommended for building tools">
          {choices.recommended.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </optgroup>
        {choices.others.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={CUSTOM}>Another model (type its id)…</option>
      </select>
      {custom && (
        <input
          type="text"
          spellCheck={false}
          aria-label={`${label} id`}
          placeholder="e.g. anthropic/claude-opus-5.5"
          data-testid={testId ? `${testId}-custom` : undefined}
          defaultValue={value}
          autoFocus={typing}
          onBlur={(event) => {
            const id = event.target.value.trim();
            if (id) onChange(id);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              const id = event.currentTarget.value.trim();
              if (id) onChange(id);
            }
          }}
        />
      )}
    </div>
  );
}
