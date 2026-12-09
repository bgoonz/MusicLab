import type { Tool } from "@practice-lab/protocol";
import { useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { loadTemplate } from "../library/templates";
import {
  dismiss,
  isDismissed,
  updateOffer,
  updateToLatest,
} from "../library/template-update";
import type { ToolRecord } from "../services/tools";
import { Button, Notice } from "../ui";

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

  if (kept)
    return (
      <Notice tone="good" role="status" data-testid="template-updated">
        Updated to the latest {kept.title}. Your copy as it was is kept as{" "}
        <Link to={`/t/${kept.copy.id}`}>{kept.copy.title}</Link>.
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
      });
      // The copy is now on this version: nothing more to offer.
      dismiss(record.id, offer.latest);
      if (result.oldCopy) setKept({ title: offer.title, copy: result.oldCopy });
      else setHidden(true);
      onUpdated(result.record, result.tool);
    } catch {
      setStep("failed");
    }
  }

  function notNow() {
    if (offer) dismiss(record.id, offer.latest);
    setHidden(true);
  }

  if (step === "confirm" || step === "busy")
    return (
      <Notice data-testid="template-update-bar" role="status">
        <p>
          <strong>Your copy may have your own changes.</strong> Updating swaps
          them for the latest {offer.title}. Your settings and saved progress
          stay.
        </p>
        <div className="row">
          <Button
            variant="primary"
            size="sm"
            data-testid="template-update-keep-both"
            disabled={step === "busy"}
            onClick={() => void update(true)}
          >
            Update and keep my old copy
          </Button>
          <Button
            size="sm"
            data-testid="template-update-replace"
            disabled={step === "busy"}
            onClick={() => void update(false)}
          >
            Update without keeping it
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={step === "busy"}
            onClick={() => setStep("offer")}
          >
            Cancel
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
            onClick={() => setStep("confirm")}
          >
            Update to the latest version
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-testid="template-update-dismiss"
            onClick={notNow}
          >
            Not now
          </Button>
        </div>
      }
    >
      {step === "failed"
        ? "The update didn't work. Check your connection and try again."
        : `${offer.title} has improved since you saved this copy.`}
    </Notice>
  );
}
