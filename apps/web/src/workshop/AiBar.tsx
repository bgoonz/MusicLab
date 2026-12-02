import { EFFORTS, type Effort, type GenerateUsage, type ModelInfo } from "@practice-lab/protocol";
import { useState } from "react";

import { Link } from "react-router";
import type { KeySource, ToolSource } from "../app/ai";
import type { LessonRecord } from "../services/lessons";
import { AiUsage, modelName } from "../app/free-ai";
import { ModelGuide, modelOptions } from "./ModelGuide";
import { classes } from "../app/classes";
import styles from "./AiBar.module.css";

const c = classes(styles);
export type { KeySource };

export interface GenerationState {
  busy: boolean;
  message?: string;
  chars?: number;
  error?: string;
  summary?: string;
  usage?: GenerateUsage;
}

interface AiBarProps {
  /** Text to start the prompt box with (e.g. from the library). */
  initialPrompt?: string;
  /** Lesson notes to start with (e.g. building for a lesson's plan item). */
  initialLesson?: string;
  /** Saved lessons whose notes can be used. */
  savedLessons?: LessonRecord[];
  hasTool: boolean;
  state: GenerationState;
  model: string;
  effort: Effort;
  models: ModelInfo[];
  keySource: ToolSource;
  onModelChange: (model: string) => void;
  onEffortChange: (effort: Effort) => void;
  onOpenKey: () => void;
  onCreate: (prompt: string, lesson: string) => void;
  onRefine: (prompt: string) => void;
  onCancel: () => void;
}

const KEY_LABEL: Record<ToolSource, string> = { browser: "Your key", server: "Server key", free: "Free builds", none: "Add API key" };

function price(model: ModelInfo | undefined) {
  if (!model || model.inputPrice === null || model.outputPrice === null) return null;
  return `$${model.inputPrice} in · $${model.outputPrice} out per M tokens`;
}

function describeUsage(usage: GenerateUsage) {
  const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
  const cost = usage.cost !== undefined ? ` · $${usage.cost.toFixed(usage.cost < 0.01 ? 4 : 3)}` : "";
  return `${usage.model} · ${k(usage.promptTokens)} in (${k(usage.cachedTokens)} cached) · ${k(usage.completionTokens)} out${cost}`;
}

/** Prompt bar for creating and changing tools with AI. */
export function AiBar(props: AiBarProps) {
  const { state, keySource } = props;
  const [prompt, setPrompt] = useState(props.initialPrompt ?? "");
  const [lesson, setLesson] = useState(props.initialLesson ?? "");
  const [showLesson, setShowLesson] = useState(Boolean(props.initialLesson));
  const saved = props.savedLessons ?? [];
  const selected = props.models.find((m) => m.id === props.model);
  const canGenerate = keySource !== "none" && !state.busy && prompt.trim().length > 0;

  return (
    <section className={c("ai-bar")} aria-label="Build with AI" data-ai-bar>
      <div className={c("ai-input")}>
        <textarea
          data-testid="ai-prompt"
          rows={2}
          value={prompt}
          placeholder={props.hasTool ? "Describe a new tool, or how to change this one…" : "Describe a practice tool to build…"}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && canGenerate) {
              if (props.hasTool) props.onRefine(prompt.trim());
              else props.onCreate(prompt.trim(), lesson);
            }
          }}
        />
        {showLesson && (
          <div className={c("row ai-lesson-pick")}>
            {saved.length > 0 ? (
              <select
                aria-label="Use notes from a saved lesson"
                data-testid="ai-lesson-pick"
                value=""
                onChange={(event) => {
                  const picked = saved.find((l) => l.id === event.target.value);
                  if (picked) setLesson(`Lesson: ${picked.title} (${picked.lessonDate})\n\n${picked.notes}`.slice(0, 30_000));
                }}
              >
                <option value="">Use notes from a saved lesson…</option>
                {saved.map((l) => <option key={l.id} value={l.id}>{l.title} · {l.lessonDate}</option>)}
              </select>
            ) : null}
            <span className={c("muted small")}><Link to="/lessons/new">Save a lesson</Link> to get cleaned-up notes and a practice plan.</span>
          </div>
        )}
        {showLesson && (
          <textarea
            className={c("ai-lesson")}
            data-testid="ai-lesson"
            rows={4}
            value={lesson}
            placeholder="Paste lesson notes or a transcript. New tools will be built around what the lesson worked on."
            onChange={(event) => setLesson(event.target.value)}
          />
        )}
      </div>

      <div className={c("ai-actions")}>
        <div className={c("row")}>
          {state.busy ? (
            <button type="button" onClick={props.onCancel}>Cancel</button>
          ) : (
            // The main action fits the workspace: Build on an empty one, Change on an existing tool.
            props.hasTool ? (
              <>
                <button type="button" className={c("primary")} data-testid="ai-refine" disabled={!canGenerate} onClick={() => props.onRefine(prompt.trim())}>
                  Change this tool
                </button>
                <button type="button" data-testid="ai-create" disabled={!canGenerate} onClick={() => props.onCreate(prompt.trim(), lesson)}>
                  Build a new tool instead
                </button>
              </>
            ) : (
              <button type="button" className={c("primary")} data-testid="ai-create" disabled={!canGenerate} onClick={() => props.onCreate(prompt.trim(), lesson)}>
                Build tool
              </button>
            )
          )}
          <button type="button" className={c("link")} onClick={() => setShowLesson(!showLesson)}>
            {showLesson ? "Hide lesson notes" : "+ Lesson notes"}
          </button>
        </div>

        <div className={c("row ai-settings")}>
          <button type="button" className={c(`key-button ${keySource}`)} data-testid="ai-key" onClick={props.onOpenKey}>
            {KEY_LABEL[keySource]}
          </button>
          <details className={c("ai-advanced")} data-testid="ai-advanced">
            <summary>
              Advanced{keySource === "free" ? "" : `: ${modelName(props.model)}, ${props.effort} effort`}
            </summary>
            <div className={c("row ai-advanced-body")}>
          <label className={c("ai-model")}>
            <span className={c("sr-only")}>Model</span>
            <input
              list="ai-models"
              data-testid="ai-model"
              value={props.model}
              spellCheck={false}
              onChange={(event) => props.onModelChange(event.target.value.trim())}
              title={price(selected) ?? "Any OpenRouter model id"}
            />
            <datalist id="ai-models">
              {modelOptions(props.models).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </datalist>
          </label>
          <ModelGuide models={props.models} current={props.model} onPick={props.onModelChange} />
          <select aria-label="Effort" data-testid="ai-effort" value={props.effort} onChange={(event) => props.onEffortChange(event.target.value as Effort)}>
            {EFFORTS.map((effort) => <option key={effort} value={effort}>{effort[0]!.toUpperCase() + effort.slice(1)} effort</option>)}
          </select>
          {keySource === "free" && <p className={c("muted small")}>Free builds always use their own model; these apply when you use your own key.</p>}
            </div>
          </details>
        </div>
      </div>

      <div className={c("ai-status")} role="status" data-testid="ai-status">
        {state.busy && (
          <span className={c("busy")}>
            <span className={c("spinner")} aria-hidden="true" />
            {state.message ?? "Working…"}
            {state.chars ? ` · ${(state.chars / 1000).toFixed(1)}k characters written` : ""}
          </span>
        )}
        {!state.busy && state.error && <span className={c("error")}>{state.error}</span>}
        {!state.busy && !state.error && state.summary && <span>{state.summary}</span>}

        {!state.busy && state.usage && <span className={c("muted usage")}>{describeUsage(state.usage)}</span>}
        {selected && !state.busy && !state.usage && keySource !== "free" && price(selected) && <span className={c("muted usage")}>{selected.name} · {price(selected)}</span>}
      </div>
      <AiUsage kind="build" />
    </section>
  );
}
