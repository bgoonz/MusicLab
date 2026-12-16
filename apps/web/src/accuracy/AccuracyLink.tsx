import { t } from "../i18n";
import { Link } from "react-router";
import { ACCURACY_PATH, hasAccuracyNote } from "./accuracy-tools";

/** A small "How accurate is this?" link for a tool's page; nothing for a tool the accuracy page doesn't cover. */
export function AccuracyLink({ file }: { file: string | null | undefined }) {
  if (!hasAccuracyNote(file)) return null;
  return (
    <p className="muted small" data-testid="accuracy-link">
      <Link to={ACCURACY_PATH}>{t("How accurate is this?")}</Link>
    </p>
  );
}
