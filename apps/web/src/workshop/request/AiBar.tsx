import { Notice } from "../../ui/Notice";
import { AiProgress, PickedModel } from "../../app/ai/AiProgress";
import { Thinking } from "../../app/ai/Thinking";
import type { AiProgressState } from "../../app/ai/ai-progress";
import type { GenerateUsage, ModelInfo, RunCost } from "@practice-lab/protocol";
import { describeCost, totalCost, type RunSpend } from "../build/run-cost";
import { useEffect, useState } from "react";

import { Link } from "react-router";
import {
  useAi,
  useFreeOffer,
  type KeySource,
  type ToolSource,
} from "../../app/ai/ai";
import { AiOptions } from "../../app/ai/AiOptions";
import type { LessonRecord } from "../../services/lessons/lessons";
import type { ToolRecord, ToolVersionRecord } from "../../services/tools/tools";
import { PublishPanel } from "../../community/PublishPanel";
import { AiUsage } from "../../app/ai/free-ai";
import { BuyCreditsButton } from "../../app/credits/BuyCredits";
import { useWarmAppCheck } from "../../app/account/useWarmAppCheck";
import { RequestError } from "../../app/ai/RequestError";
import { PromptPictures, type PromptImageControls } from "./PromptPictures";
import { BriefLine, WhileYouWait } from "../WhileYouWait";
import { promptWithPictures } from "./prompt-images";
import { classes } from "../../app/interaction/classes";
import { Button, Card, Dictation } from "../../ui";
import { t } from "../../i18n";
import styles from "./AiBar.module.css";

const c = classes(styles);
export type { KeySource };

export interface GenerationState extends AiProgressState {
  busy: boolean;
  /** What is being built right now (for "While you wait"). */
  building?: { mode: "create" | "refine" | "repair"; prompt?: string };
  error?: string;
  /** The Worker can stop the free run that's already going and start this one. */
  replaceable?: boolean;
  summary?: string;
  /** Nothing went wrong, but it can't go on for free (a fix the month's pool can't pay for). */
  notice?: string;
  usage?: GenerateUsage;
  /** What the finished build cost (hosted builds, from the Worker after settling). */
  cost?: RunCost;
  /** The hosted run `cost` is for. */
  costRun?: string;
  /** Its tool's picture is part of the cost and still being drawn: the line waits for the total. */
  costPending?: boolean;
  /** What the build and automatic fixes before it cost: the line adds them up. */
  earlierCosts?: RunSpend[];
  /** Stopped for credits and kept: the bar offers Add credits and Continue. */
  paused?: boolean;
  /** Built, but the save failed and the build is kept (E-2): the bar offers Save again. */
  unsaved?: boolean;
  /** For one from before this page's last request: said in the bar, so `error` is that request's own. */
  unsavedMessage?: string;
  /** What closing the page would do to the build that runs: nothing ("fine"), or end it ("loses"). */
  closing?: "fine" | "loses";
  /** Save again is running. */
  saving?: boolean;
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
  models: ModelInfo[];
  keySource: ToolSource;
  /** Build or Change pressed while nothing can run AI: ask for it (the sign-in card or Options). The prompt stays. */
  onNeedAi?: () => void;
  /** What is typed so far, so the page can give it back after signing in replaced this bar. */
  onTyped?: (prompt: string, lesson: string) => void;
  /** Pictures pasted or added for this build. */
  pictures: PromptImageControls;
  onCreate: (prompt: string, lesson: string, images: string[]) => void;
  onRefine: (prompt: string, images: string[]) => void;
  onCancel: () => void;
  /** Stop the free run that's already going and start this request. */
  onReplace?: () => void;
  /** Carry on with the build that stopped for credits. */
  onContinue?: () => void;
  /** Forget the build that stopped for credits. */
  onDiscardPaused?: () => void;
  /** Save the build whose save failed again. */
  onSaveAgain?: () => void;
  /** Throw away the build whose save failed. */
  onDiscardUnsaved?: () => void;
  /** The saved tool open in the workshop, so it can be published from this bar. */
  publish?: { record: ToolRecord; version: ToolVersionRecord } | null;
}

function price(model: ModelInfo | undefined) {
  if (!model || model.inputPrice === null || model.outputPrice === null)
    return null;
  return `$${model.inputPrice} in · $${model.outputPrice} out per M tokens`;
}

function describeUsage(usage: GenerateUsage) {
  const k = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
  const cost =
    usage.cost !== undefined
      ? ` · $${usage.cost.toFixed(usage.cost < 0.01 ? 4 : 3)}`
      : "";
  return `${usage.model} · ${k(usage.promptTokens)} in (${k(usage.cachedTokens)} cached) · ${k(usage.completionTokens)} out${cost}`;
}

/** Prompt bar for creating and changing tools with AI. */
export function AiBar(props: AiBarProps) {
  const { state, keySource } = props;
  const ai = useAi();
  // Whether thoughts may come, known before a build starts: then the room for them is there from its first moment.
  const mayThink = useFreeOffer()?.thinking === true;
  const [prompt, setPrompt] = useState(props.initialPrompt ?? "");
  const [lesson, setLesson] = useState(props.initialLesson ?? "");
  const [showLesson, setShowLesson] = useState(Boolean(props.initialLesson));
  const { onTyped } = props;
  useEffect(() => onTyped?.(prompt, lesson), [onTyped, prompt, lesson]);
  const saved = props.savedLessons ?? [];
  const selected = props.models.find((m) => m.id === props.model);
  const { pictures } = props;
  const requestText = promptWithPictures(prompt, pictures.images.length);
  // With no AI yet, Build stays pressable: it asks for AI (sign in or a key) and keeps the prompt.
  const ownKey =
    ai.payer === "key" && (keySource === "browser" || keySource === "server");
  const canGenerate =
    !state.busy &&
    !pictures.busy &&
    requestText.length > 0 &&
    (keySource !== "none" || Boolean(props.onNeedAi));
  const needAi = keySource === "none" ? props.onNeedAi : undefined;
  const create = () =>
    needAi ? needAi() : props.onCreate(requestText, lesson, pictures.images);
  const refine = () =>
    needAi ? needAi() : props.onRefine(requestText, pictures.images);

  return (
    <Card
      as="section"
      className={c("ai-bar", state.busy && !props.hasTool && "first-build")}
      aria-label="Build with AI"
      data-ai-bar
    >
      <div
        className={c("ai-input")}
        onDragOver={pictures.onDragOver}
        onDrop={pictures.onDrop}
      >
        <Dictation
          value={prompt}
          onChange={setPrompt}
          label="Speak your request"
        >
          <textarea
            data-testid="ai-prompt"
            aria-label={
              props.hasTool
                ? "Describe a change to this tool"
                : "Describe a practice tool to build"
            }
            rows={2}
            value={prompt}
            placeholder={
              props.hasTool
                ? "Describe a change, or paste a picture of what you want…"
                : "Describe a practice tool to build, or paste a picture of one…"
            }
            onChange={(event) => setPrompt(event.target.value)}
            onPaste={pictures.onPaste}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.metaKey || event.ctrlKey) &&
                canGenerate
              ) {
                if (props.hasTool) refine();
                else create();
              }
            }}
          />
        </Dictation>
        <PromptPictures
          images={pictures.images}
          error={pictures.error}
          busy={pictures.busy}
          add={pictures.add}
          remove={pictures.remove}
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
                  if (picked)
                    setLesson(
                      `Lesson: ${picked.title} (${picked.lessonDate})\n\n${picked.notes}`.slice(
                        0,
                        30_000,
                      ),
                    );
                }}
              >
                <option value="">Use notes from a saved lesson…</option>
                {saved.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} · {l.lessonDate}
                  </option>
                ))}
              </select>
            ) : null}
            <span className={c("muted small")}>
              <Link to="/lessons/new">Save a lesson</Link> to get cleaned-up
              notes and a practice plan.
            </span>
          </div>
        )}
        {showLesson && (
          <Dictation
            value={lesson}
            onChange={setLesson}
            label="Speak your lesson notes"
          >
            <textarea
              className={c("ai-lesson")}
              data-testid="ai-lesson"
              aria-label="Lesson notes or a transcript"
              rows={4}
              value={lesson}
              placeholder="Paste lesson notes or a transcript. New tools will be built around what the lesson worked on."
              onChange={(event) => setLesson(event.target.value)}
            />
          </Dictation>
        )}
      </div>

      <div className={c("ai-actions")}>
        <div className={c("row")}>
          {state.busy ? (
            <Button onClick={props.onCancel}>Cancel</Button>
          ) : // The main action fits the workspace: Build on an empty one, Change on an existing tool.
          props.hasTool ? (
            <>
              <Button
                variant="primary"
                data-testid="ai-refine"
                disabled={!canGenerate}
                onClick={refine}
              >
                Change this tool
              </Button>
              <Button
                data-testid="ai-create"
                disabled={!canGenerate}
                onClick={create}
              >
                Build a new tool instead
              </Button>
              {props.publish && (
                <PublishPanel
                  key={props.publish.version.id}
                  inline
                  record={props.publish.record}
                  version={props.publish.version}
                />
              )}
            </>
          ) : (
            <Button
              variant="primary"
              data-testid="ai-create"
              disabled={!canGenerate}
              onClick={create}
            >
              Build tool
            </Button>
          )}
          <Button variant="link" onClick={() => setShowLesson(!showLesson)}>
            {showLesson ? "Hide lesson notes" : "+ Lesson notes"}
          </Button>
        </div>

        <div className={c("row ai-settings")}>
          <AiOptions kind="build" madeWith={props.publish?.version.madeWith} />
        </div>
      </div>

      <div className={c("ai-status")} role="status" data-testid="ai-status">
        {state.busy && <AiProgress progress={state} />}
        {state.busy && (mayThink || state.thoughts) && (
          <Thinking key={state.startedAt} thoughts={state.thoughts} />
        )}
        {state.busy && state.closing && (
          <span className={c("muted usage")} data-testid="ai-closing">
            {state.closing === "fine"
              ? t(
                  "You can close this page. The build carries on, and your tool will be in Your tools the next time you open Practice Lab, on any device you're signed in on.",
                )
              : t(
                  "Keep this page open until it's done. With your own key the build runs here, so closing the page stops it.",
                )}
          </span>
        )}
        <BuildPanel state={state} hasTool={props.hasTool} />
        {state.pick && (
          <PickedModel pick={state.pick} onChoose={ai.openOptions} />
        )}
        {!state.busy &&
          state.error &&
          !state.paused &&
          (!state.unsaved || state.unsavedMessage) && (
            <Notice tone="bad">
              <RequestError
                message={state.error}
                replaceable={state.replaceable}
                onReplace={props.onReplace}
              />
            </Notice>
          )}
        {!state.busy && state.unsaved && (
          <UnsavedBuildNotice
            message={state.unsavedMessage ?? state.error}
            saving={Boolean(state.saving)}
            onSaveAgain={props.onSaveAgain}
            onDiscard={props.onDiscardUnsaved}
          />
        )}
        {!state.busy && state.paused && (
          <PausedForCredits
            message={
              state.error ??
              "There weren't enough credits left to finish this build."
            }
            onContinue={props.onContinue}
            onDiscard={props.onDiscardPaused}
          />
        )}
        {!state.busy && state.notice && (
          <Notice data-testid="ai-notice">{state.notice}</Notice>
        )}
        {!state.busy && !state.error && state.summary && (
          <Notice tone="good">{state.summary}</Notice>
        )}
        {!state.busy &&
          !state.error &&
          !state.costPending &&
          describeCost(totalCost(state)) && (
            <span className={c("muted usage")} data-testid="ai-cost">
              {describeCost(totalCost(state))}
            </span>
          )}

        {!state.busy && state.usage && ownKey && (
          <span className={c("muted usage")}>{describeUsage(state.usage)}</span>
        )}
        {selected &&
          !state.busy &&
          !state.usage &&
          ownKey &&
          price(selected) && (
            <span className={c("muted usage")}>
              {selected.name} · {price(selected)}
            </span>
          )}
      </div>
      <AiUsage kind="build" />
    </Card>
  );
}

/**
 * The request being built and its plan: open while the AI works, folded by itself once the tool is ready, and
 * opened again with a press (Bryan, 20 December 2026). A build that failed leaves it as it was.
 */
function BuildPanel({
  state,
  hasTool,
}: {
  state: GenerationState;
  hasTool: boolean;
}) {
  const { busy, building, brief, error } = state;
  // Kept after the build ends, when the state no longer has them.
  const [made, setMade] = useState<
    Pick<GenerationState, "brief"> & { prompt?: string }
  >({});
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!busy) return;
    setOpen(true);
    // An automatic fix has no request of its own: it still belongs to the one before it.
    if (building && building.mode !== "repair")
      setMade({ prompt: building.prompt });
  }, [busy, building]);
  useEffect(() => {
    if (brief) setMade((m) => ({ ...m, brief }));
  }, [brief]);
  useEffect(() => {
    if (!busy && !error) setOpen(false);
  }, [busy, error]);
  // An empty Workshop after an earlier build: that request belongs to a tool no longer here.
  if (!busy && !error && !hasTool) return null;
  if (!made.prompt && !made.brief) return null;
  return (
    <details
      className={c("build-panel")}
      data-testid="build-panel"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{t("Request and plan")}</summary>
      {made.prompt && (
        <p className={c("build-request")} data-testid="build-request">
          {made.prompt}
        </p>
      )}
      {made.brief &&
        (busy ? (
          <BriefLine brief={made.brief} />
        ) : (
          <span className="muted">
            <strong>{made.brief.title}</strong>. {made.brief.plan}
          </span>
        ))}
      {busy && building?.mode === "create" && (
        <WhileYouWait
          prompt={building.prompt ?? ""}
          {...(brief ? { brief } : {})}
        />
      )}
    </details>
  );
}

/**
 * A finished build whose save failed (E-2): kept on this device until Save again works or the musician
 * throws it away, which asks first.
 */
function UnsavedBuildNotice(props: {
  message?: string;
  saving: boolean;
  onSaveAgain?: () => void;
  onDiscard?: () => void;
}) {
  const [sure, setSure] = useState(false);
  return (
    <Notice tone="warn" data-testid="ai-unsaved">
      <p>
        {props.saving
          ? "Saving your tool…"
          : (props.message ?? "Your tool was built, but it couldn't be saved.")}
      </p>
      <p className={c("row")}>
        <Button
          size="sm"
          variant="primary"
          data-testid="ai-save-again"
          disabled={props.saving}
          onClick={props.onSaveAgain}
        >
          Save again
        </Button>{" "}
        {sure ? (
          <>
            <span className={c("muted")}>Throw this build away?</span>{" "}
            <Button
              size="sm"
              variant="link"
              data-testid="ai-unsaved-discard"
              onClick={props.onDiscard}
            >
              Yes, discard it
            </Button>{" "}
            <Button size="sm" variant="link" onClick={() => setSure(false)}>
              Keep it
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="link"
            disabled={props.saving}
            onClick={() => setSure(true)}
          >
            Discard
          </Button>
        )}
      </p>
    </Notice>
  );
}

/**
 * A build that stopped for credits: Add credits opens Stripe Checkout from here, which comes back
 * to this page; Continue carries on (from the saved draft when there is one). Kept across reloads.
 */
function PausedForCredits(props: {
  message: string;
  onContinue?: () => void;
  onDiscard?: () => void;
}) {
  const offer = useFreeOffer();
  // Checkout needs an App Check token.
  useWarmAppCheck(true);
  return (
    <Notice tone="warn" data-testid="ai-paused">
      <p>{props.message}</p>
      <p className={c("row")}>
        <BuyCreditsButton
          offer={offer}
          placement="credits_short"
          returnTo={location.pathname}
          label="Add credits"
        />{" "}
        <Button size="sm" data-testid="ai-continue" onClick={props.onContinue}>
          Continue
        </Button>{" "}
        <Button
          size="sm"
          variant="link"
          data-testid="ai-paused-discard"
          onClick={props.onDiscard}
        >
          Not now
        </Button>
      </p>
    </Notice>
  );
}
