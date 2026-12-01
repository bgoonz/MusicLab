import { useState } from "react";
import { classes } from "../app/classes";
import styles from "./CommunityPage.module.css";

const c = classes(styles);

export const REPORT_REASONS = [
  "Doesn't work or is broken",
  "Harmful, offensive or inappropriate",
  "Spam or misleading",
  "Copies someone else's work",
  "Something else",
] as const;

/**
 * Reporting a published tool: a reason, optional details, and what happens next. The reason and
 * details are sent as one text (at most 500 characters), the shape the database already accepts.
 */
export function ReportForm({ onSend, onCancel }: { onSend: (reason: string) => Promise<void>; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError("");
    try {
      await onSend(`${reason}${details.trim() ? `: ${details.trim()}` : ""}`.slice(0, 500));
    } catch (e) {
      setError(`Couldn't send the report: ${(e as Error).message}`);
      setBusy(false);
    }
  }

  return (
    <form className={c("report-form")} data-testid="report-form" aria-labelledby="report-title" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <h2 id="report-title">Report this tool</h2>
      <fieldset className="choice-group">
        <legend>What's wrong?</legend>
        {REPORT_REASONS.map((r) => (
          <label key={r} className="inline">
            <input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => setReason(r)} /> {r}
          </label>
        ))}
      </fieldset>
      <label className={c("report-details")}>
        Details (optional)
        <textarea rows={3} maxLength={400} value={details} data-testid="report-details" onChange={(event) => setDetails(event.target.value)} />
      </label>
      <p className="muted small">
        Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down;
        the publisher isn't told who reported it.
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="primary" data-testid="report-send" disabled={!reason || busy}>{busy ? "Sending…" : "Send report"}</button>
        <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}
