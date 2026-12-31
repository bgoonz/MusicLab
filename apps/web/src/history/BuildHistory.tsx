import { Sentence } from "../app/text/RichText";
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { onBackgroundFinish, type BuildEntry } from "../services/ai/builds/build-history";
import { classes } from "../app/interaction/classes";
import { IconButton } from "../ui";
import styles from "./BuildHistory.module.css";

const c = classes(styles);

/** A notice on any page when a build finishes while the Workshop isn't open. */
export function BuildNotice() {
  const [entry, setEntry] = useState<BuildEntry | null>(null);
  useEffect(() => onBackgroundFinish(setEntry), []);
  useEffect(() => {
    if (!entry) return;
    const timer = setTimeout(() => setEntry(null), 15_000);
    return () => clearTimeout(timer);
  }, [entry]);
  if (!entry || entry.status === "cancelled") return null;
  return (
    <div
      className={c("toast pop-surface")}
      role="status"
      data-testid="build-notice"
    >
      {entry.status === "done" ? (
        <>
          <span>
            {entry.title ? (
              <Sentence
                text={t("Your tool {title} is ready.")}
                title={<strong>{entry.title}</strong>}
              />
            ) : (
              t("Your tool is ready.")
            )}
          </span>
          {entry.toolId && (
            <Link to={`/t/${entry.toolId}`} onClick={() => setEntry(null)}>
              {t("Open")}
            </Link>
          )}
        </>
      ) : (
        <>
          <span>
            {entry.error
              ? t("A build failed: {error}", { error: entry.error })
              : t("A build failed.")}
          </span>
          <Link to={entry.page ?? "/"} onClick={() => setEntry(null)}>
            {entry.page ? t("Open") : t("Try again")}
          </Link>
        </>
      )}
      <IconButton
        label={t("Dismiss")}
        size="sm"
        ghost
        onClick={() => setEntry(null)}
      >
        ✕
      </IconButton>
    </div>
  );
}
