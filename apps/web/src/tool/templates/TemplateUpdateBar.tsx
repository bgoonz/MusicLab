import { Sentence } from "../../app/text/RichText";
import { t } from "../../i18n";
import type { Tool } from "@practice-lab/protocol";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { pageItself } from "../../app/interaction/keep-place";
import { focusIfLost } from "../../app/interaction/motion";
import { useServices } from "../../app/services";
import { loadTemplate } from "../../library/templates/templates";
import {
  dismiss,
  isDismissed,
  updateOffer,
  updateToLatest,
} from "../../library/templates/template-update";
import type { ToolRecord } from "../../services/tools/tools";
import { Button, Notice } from "../../ui";

/** The button pressed has gone: the bar's first one now, or the page once the bar has gone too. */
const keepPlace = () =>
  focusIfLost(
    () =>
      document.querySelector<HTMLElement>(
        '[data-testid="template-update-bar"] button, [data-testid="template-updated"] a',
      ) ?? pageItself(),
    { preventScroll: true },
  );

/**
 * On a saved copy of a template that has improved since: "Update to the latest version". Updating
 * asks first, and by default keeps the copy as it is as a separate tool; settings and saved
 * progress stay with the updated tool either way. "Not now" hides it for this copy until the
 * template's next version.
 */
export function TemplateUpdateBar({
  record,
  tool,
  onUpdated,
}: {
  record: ToolRecord;
  tool: Tool;
  onUpdated: (record: ToolRecord, tool: Tool) => void;
}) {
  const { tools, progress } = useServices();
  const offer = updateOffer(record);
  const [hidden, setHidden] = useState(
    () => !offer || isDismissed(record.id, offer.latest),
  );
  const [step, setStep] = useState<"offer" | "confirm" | "busy" | "failed">(
    "offer",
  );
  // After "keep my old copy": where it went (the record reloads, so the offer is gone by then).
  const [kept, setKept] = useState<{ title: string; copy: ToolRecord } | null>(
    null,
  );

  /** The old copy a failed update had already made: pressing again uses it. */
  const made = useRef<{ oldCopy?: ToolRecord }>({});

  if (kept)
    return (
      <Notice tone="good" role="status" data-testid="template-updated">
        <Sentence
          text={t(
            "Updated to the latest {title}. Your copy as it was is kept as {copy}.",
          )}
          title={kept.title}
          copy={<Link to={`/t/${kept.copy.id}`}>{kept.copy.title}</Link>}
        />
      </Notice>
    );
  if (!offer || hidden) return null;

  async function update(keepOld: boolean) {
    if (!offer) return;
    setStep("busy");
    try {
      const template = await loadTemplate(offer.file);
      if (!template) throw new Error("Template not found");
      const result = await updateToLatest(record, tool, template, {
        tools,
        progress,
        keepOld,
        made: made.current,
      });
      // The copy is now on this version: nothing more to offer.
      dismiss(record.id, offer.latest);
      if (result.oldCopy) setKept({ title: offer.title, copy: result.oldCopy });
      else setHidden(true);
      onUpdated(result.record, result.tool);
    } catch {
      setStep("failed");
    }
    keepPlace();
  }

  function notNow() {
    if (offer) dismiss(record.id, offer.latest);
    setHidden(true);
    keepPlace();
  }

  if (step === "confirm" || step === "busy")
    return (
      <Notice data-testid="template-update-bar" role="status">
        <p>
          <Sentence
            text={t(
              "**Your copy may have your own changes.** Updating swaps them for the latest {title}. Your settings and saved progress stay.",
            )}
            title={offer.title}
          />
        </p>
        <div className="row">
          <Button
            variant="primary"
            size="sm"
            data-testid="template-update-keep-both"
            disabled={step === "busy"}
            onClick={() => void update(true)}
          >
            {t("Update and keep my old copy")}
          </Button>
          <Button
            size="sm"
            data-testid="template-update-replace"
            disabled={step === "busy"}
            onClick={() => void update(false)}
          >
            {t("Update without keeping it")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={step === "busy"}
            onClick={() => {
              setStep("offer");
              keepPlace();
            }}
          >
            {t("Cancel")}
          </Button>
        </div>
      </Notice>
    );

  return (
    <Notice
      data-testid="template-update-bar"
      role="status"
      action={
        <div className="row">
          <Button
            variant="primary"
            size="sm"
            data-testid="template-update"
            onClick={() => {
              setStep("confirm");
              keepPlace();
            }}
          >
            {t("Update to the latest version")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-testid="template-update-dismiss"
            onClick={notNow}
          >
            {t("Not now")}
          </Button>
        </div>
      }
    >
      {step === "failed"
        ? t("The update didn't work. Check your connection and try again.")
        : t("{title} has improved since you saved this copy.", {
            title: offer.title,
          })}
    </Notice>
  );
}
