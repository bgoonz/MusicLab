import { useEffect, useRef, useState, type FormEvent } from "react";
import { classes } from "../app/interaction/classes";
import { explainError } from "../app/load-state";
import { Button, Card, Field } from "../ui";
import { msg, t } from "../i18n";
import styles from "./CommunityPage.module.css";

const c = classes(styles);

export const REPORT_REASONS = [
  msg("Doesn't work or is broken"),
  msg("Harmful, offensive or inappropriate"),
  msg("Spam or misleading"),
  msg("Copies someone else's work"),
  msg("Something else"),
] as const;

/**
 * Reporting a published tool: a reason, optional details, and what happens next. The reason and
 * details are sent as one text (at most 500 characters), the shape the database already accepts.
 */
export function ReportForm({
  onSend,
  onCancel,
}: {
  onSend: (reason: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // It opens from the tool's menu, above the tool: the page goes to it, and a screen reader says it is there.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError("");
    try {
      await onSend(
        `${reason}${details.trim() ? `: ${details.trim()}` : ""}`.slice(0, 500),
      );
    } catch (e) {
      setError(
        t("Couldn't send the report: {message}", {
          message: explainError(e),
        }),
      );
      setBusy(false);
    }
  }

  return (
    <Card
      as="form"
      className={c("report-form")}
      data-testid="report-form"
      aria-labelledby="report-title"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 id="report-title" ref={heading} tabIndex={-1}>
        {t("Report this tool")}
      </h2>
      <fieldset className="choice-group">
        <legend>{t("What's wrong?")}</legend>
        {REPORT_REASONS.map((r) => (
          <label key={r} className="inline">
            <input
              type="radio"
              name="report-reason"
              value={r}
              checked={reason === r}
              onChange={() => setReason(r)}
            />{" "}
            {t(r)}
          </label>
        ))}
      </fieldset>
      <Field label={t("Details (optional)")}>
        <textarea
          rows={3}
          maxLength={400}
          value={details}
          data-testid="report-details"
          onChange={(event) => setDetails(event.target.value)}
        />
      </Field>
      <p className="muted small">
        {t(
          "Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down; the publisher isn't told who reported it.",
        )}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <Button
          type="submit"
          variant="primary"
          data-testid="report-send"
          disabled={!reason || busy}
        >
          {busy ? t("Sending…") : t("Send report")}
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          {t("Cancel")}
        </Button>
      </div>
    </Card>
  );
}
