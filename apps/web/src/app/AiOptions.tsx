import {
  DEFAULT_PLANNER_EFFORT,
  EFFORTS,
  type Effort,
} from "@practice-lab/protocol";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AUTO_LABEL, ModelGuide, ModelSelect } from "../workshop/ModelGuide";
import { AUTO_MODEL, effortChoice, isAuto, modelAtEffort } from "./ai-progress";
import { MODEL_GUIDE } from "../workshop/model-guide";
import { useUserSettings } from "./settings";
import { useAi, useModels, type AiPayer } from "./ai";
import { modelName } from "./free-ai";
import { Popover } from "./Popover";
import { classes } from "./classes";
import styles from "./AiOptions.module.css";
import { msg, t } from "../i18n";

const c = classes(styles);

const PAID_MODELS = new Set(MODEL_GUIDE.map((entry) => entry.id));

const PAYER_LABEL: Record<AiPayer, string> = {
  key: msg("Your key"),
  free: msg("Free"),
  credits: msg("Credits"),
};

/**
 * A small Options button beside an AI action. The panel chooses who pays (your OpenRouter key,
 * the one-time free allowance, or paid credits) and, for a key or credits, the model and effort.
 */
export function AiOptions({
  kind,
  model = "tool",
}: {
  kind: "build" | "assist";
  model?: "tool" | "planner";
}) {
  const ai = useAi();
  const models = useModels();
  const { settings, update } = useUserSettings();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const can = ai.canPay[kind];
  const choosing = ai.payer === "key" || ai.payer === "credits";
  const shown =
    ai.payer === "credits"
      ? models.filter((item) => PAID_MODELS.has(item.id))
      : models;
  // No saved model is Auto, for the planner as for tools.
  const currentModel =
    model === "planner" ? (settings.plannerModel ?? AUTO_MODEL) : ai.model;
  // With no saved choice the planner runs at its own lower effort, so show that one.
  const currentEffort =
    model === "planner"
      ? (settings.effort ?? DEFAULT_PLANNER_EFFORT)
      : ai.effort;
  const setCurrentModel = (id: string) => {
    if (ai.payer === "credits" && !isAuto(id) && !PAID_MODELS.has(id)) return;
    if (model === "planner")
      update({ plannerModel: isAuto(id) ? null : id || null });
    else ai.setModel(id);
  };

  useEffect(() => {
    if (ai.optionsOpen) setOpen(true);
  }, [ai.optionsOpen]);

  // Keep the card on screen. It opens under the button and scrolls when the window is short.
  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const anchor = root.current;
    if (!panel || !anchor) return;
    const place = () => {
      const margin = 12;
      const button = anchor.getBoundingClientRect();
      const below = window.innerHeight - button.bottom - margin - 6;
      const above = button.top - margin - 6;
      // Stay under the button so it does not cover Change or Build. Flip up only when the
      // space below is too short to use, and there is more room above.
      const up = below < 160 && above > below;
      panel.style.top = up ? "auto" : "";
      panel.style.bottom = up ? "calc(100% + 6px)" : "";
      const room = Math.max(80, up ? above : below);
      panel.style.maxHeight = `${Math.min(room, window.innerHeight - margin * 2)}px`;
      panel.style.width = "";
      const placed = panel.getBoundingClientRect();
      if (placed.right > window.innerWidth - margin) {
        panel.style.width = `${Math.max(200, Math.floor(window.innerWidth - placed.left - margin))}px`;
      }
    };
    place();
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
      panel.style.top = "";
      panel.style.bottom = "";
      panel.style.maxHeight = "";
      panel.style.width = "";
    };
  }, [open, ai.payer]);

  function close() {
    setOpen(false);
    ai.closeOptions();
  }

  function choose(next: AiPayer) {
    ai.setPayer(next);
    if (next === "credits") {
      const toolModel = settings.preferredModel;
      if (toolModel && !PAID_MODELS.has(toolModel))
        ai.setModel("anthropic/claude-opus-5.5");
      if (settings.plannerModel && !PAID_MODELS.has(settings.plannerModel))
        update({ plannerModel: "anthropic/claude-haiku-5.5" });
    }
  }

  const freeLeft =
    kind === "build"
      ? ai.free
        ? t("{count} builds left, once. It does not reset.", {
            count: ai.free.remaining,
          })
        : t("Once per account. It does not reset.")
      : ai.free
        ? t("{count} requests left, once. It does not reset.", {
            count: ai.free.assists.remaining,
          })
        : t("Once per account. It does not reset.");
  const assigned = ai.free
    ? kind === "build"
      ? modelAtEffort(modelName(ai.free.model), ai.free.effort)
      : modelAtEffort(modelName(ai.free.assists.model), ai.free.assists.effort)
    : t("Practice Lab's model");

  return (
    <Popover
      className={c("options")}
      ref={root}
      data-ai-options
      open={open}
      onDismiss={close}
    >
      <button
        type="button"
        className={c("options-button")}
        data-testid="ai-options"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => (open ? close() : setOpen(true))}
      >
        {t("Options")}
        {/* Only once the account is loaded: before then the default isn't known yet. */}
        {ai.ready && (
          <span className={c("options-current")}>
            {t(PAYER_LABEL[ai.payer])}
          </span>
        )}
      </button>
      {open && (
        <div
          className={c("panel pop-surface")}
          ref={panelRef}
          role="dialog"
          aria-labelledby={titleId}
          data-testid="ai-options-panel"
          data-ai-options-panel
        >
          <p id={titleId} className={c("panel-title")}>
            {t("How this request runs")}
          </p>
          <div
            className={c("choices")}
            role="radiogroup"
            aria-label={t("Who pays")}
          >
            <label className={c("choice")}>
              <input
                type="radio"
                name="ai-payer"
                data-testid="ai-payer-key"
                checked={ai.payer === "key"}
                onChange={() => choose("key")}
              />
              <span>
                <strong>{t("Your OpenRouter key")}</strong>
                <span className={c("hint")}>
                  {ai.keySource === "browser"
                    ? t("Saved on this device.")
                    : ai.keySource === "server"
                      ? t("This computer's key.")
                      : t("Not added yet.")}
                </span>
              </span>
            </label>
            <label
              className={c(
                `choice ${can.free || ai.payer === "free" ? "" : "disabled"}`,
              )}
            >
              <input
                type="radio"
                name="ai-payer"
                data-testid="ai-payer-free"
                checked={ai.payer === "free"}
                disabled={!can.free && ai.payer !== "free"}
                onChange={() => choose("free")}
              />
              <span>
                <strong>{t("Free allowance")}</strong>
                <span className={c("hint")}>{freeLeft}</span>
              </span>
            </label>
            <label
              className={c(
                `choice ${can.credits || ai.payer === "credits" ? "" : "disabled"}`,
              )}
            >
              <input
                type="radio"
                name="ai-payer"
                data-testid="ai-payer-credits"
                checked={ai.payer === "credits"}
                disabled={!can.credits && ai.payer !== "credits"}
                onChange={() => choose("credits")}
              />
              <span>
                <strong>{t("Paid credits")}</strong>
                <span className={c("hint")}>
                  {can.credits
                    ? t("Enough for a request.")
                    : t("Not enough for a request.")}{" "}
                  <Link to="/settings#billing">{t("Plan & billing")}</Link>
                </span>
              </span>
            </label>
          </div>
          {ai.payer === "key" && (
            <button
              type="button"
              className={c("key-link button-sm")}
              data-testid="ai-key"
              onClick={ai.openKeySettings}
            >
              {ai.keySource === "browser"
                ? t("Your key")
                : ai.keySource === "server"
                  ? t("Server key")
                  : t("Add API key")}
            </button>
          )}
          {ai.payer === "free" &&
            (kind === "build" ? (
              <p className={c("hint")}>
                {t(
                  "Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits.",
                  { model: assigned },
                )}
              </p>
            ) : (
              <p className={c("hint")}>
                {t(
                  "Free AI uses Auto: it picks the model for each request, or uses {model} if it can't. The allowance is once per account. Model and effort apply when you use your key or credits.",
                  { model: assigned },
                )}
              </p>
            ))}
          {choosing && (
            <div className={c("fields")}>
              <div className={c("model-row")}>
                <ModelSelect
                  models={shown}
                  value={currentModel}
                  onChange={setCurrentModel}
                  label={model === "planner" ? t("Planner model") : t("Model")}
                  testId="ai-model"
                  autoLabel={t(AUTO_LABEL)}
                />
                <ModelGuide
                  models={shown}
                  current={currentModel}
                  onPick={setCurrentModel}
                />
              </div>
              <label className={c("effort")}>
                <span>{t("Effort")}</span>
                <select
                  aria-label={t("Effort")}
                  data-testid="ai-effort"
                  value={currentEffort}
                  onChange={(event) =>
                    ai.setEffort(event.target.value as Effort)
                  }
                >
                  {EFFORTS.map((effort) => (
                    <option key={effort} value={effort}>
                      {effortChoice(effort)}
                    </option>
                  ))}
                </select>
              </label>
              {isAuto(currentModel) && (
                <p className={c("hint")} data-testid="ai-auto-hint">
                  {t(
                    "Auto asks Claude Opus 5.5 (low effort) which model suits each request, weighing quality, speed and cost. That short check is paid like the request.",
                  )}
                </p>
              )}
              {ai.payer === "credits" && (
                <p className={c("hint")}>
                  {t("Credits can use the recommended models.")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Popover>
  );
}
