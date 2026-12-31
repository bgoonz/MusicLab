import type { ModelPick } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import {
  describeProgress,
  pickLine,
  type AiProgressState,
} from "./ai-progress";
import { modelName } from "./free-ai";
import { Button } from "../../ui";
import { t } from "../../i18n";

/**
 * The "still working" line for an AI request: what it's doing, the characters written (or that it's
 * thinking), the time so far, and a calm notice when nothing has arrived for a while. The text
 * changes every second, so it shows progress even where animation is off (reduced motion).
 */
export function AiProgress({
  progress,
  testId = "ai-progress",
  announce = false,
}: {
  progress: AiProgressState;
  testId?: string;
  /** Be a live region itself (when not already inside one). */
  announce?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const { detail, quiet } = describeProgress(
    progress,
    Math.max(now, progress.lastEventAt ?? 0),
  );
  return (
    <span
      className="busy ai-progress"
      role={announce ? "status" : undefined}
      data-testid={testId}
    >
      <span className="spinner" aria-hidden="true" />
      <span className="ai-progress-text">
        <span>{progress.message ? t(progress.message) : t("Working…")}</span>
        {/* Changes every second: kept out of screen readers' announcements. */}
        <span
          className="ai-progress-detail"
          aria-hidden="true"
          data-testid={`${testId}-detail`}
        >
          {detail}
        </span>
        {quiet && (
          <span className="ai-progress-quiet" data-testid={`${testId}-quiet`}>
            {quiet}
          </span>
        )}
      </span>
    </span>
  );
}

/** Which model Auto chose and why, with a way to choose one yourself. */
export function PickedModel({
  pick,
  onChoose,
}: {
  pick: ModelPick;
  onChoose?: () => void;
}) {
  return (
    <span className="ai-picked muted" data-testid="ai-picked">
      {pickLine(pick, modelName)}{" "}
      {onChoose && (
        <Button
          variant="link"
          data-testid="ai-picked-choose"
          onClick={onChoose}
        >
          {t("Choose a model")}
        </Button>
      )}
    </span>
  );
}
