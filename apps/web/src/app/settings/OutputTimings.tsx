import { intlLocale, localize, t } from "../../i18n";
import { useEffect, useState } from "react";
import {
  OUTPUT_KIND_PHRASES,
  forgetOutputOffset,
  listOutputOffsets,
  onOutputChange,
} from "../../services/sound/output-device";
import {
  hasLooperReport,
  looperReportText,
} from "../../services/recordings/looper-report";
import { Button } from "../../ui";
import { feedbackAppLine } from "../banners/app-versions";
import { useAppVersion } from "../banners/use-app-version";
import { classes } from "../interaction/classes";
import styles from "./SettingsPage.module.css";
import { SETTINGS } from "./SettingsPage.messages";

const c = classes(styles);

const dateOf = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) || date.getTime() === 0
    ? ""
    : date.toLocaleDateString(intlLocale(), {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

/**
 * The timing measured for each output on this device (services/sound/output-device.ts), each with Forget.
 * Only the app shows a device's name; tools never get it.
 */
export function OutputTimings() {
  const T = localize(SETTINGS);
  const [list, setList] = useState(listOutputOffsets);
  useEffect(
    () =>
      onOutputChange((change) => {
        if (change === "offset") setList(listOutputOffsets());
      }),
    [],
  );
  return (
    <>
      <p className={c("muted small")}>{T.timing.intro}</p>
      {list.length === 0 ? (
        <p className={c("muted small")} data-testid="output-offsets-empty">
          {T.timing.empty}
        </p>
      ) : (
        <ul className={c("blocked-list")} data-testid="output-offsets">
          {list.map((entry) => {
            const phrase = t(OUTPUT_KIND_PHRASES[entry.kind]);
            const name =
              entry.label ?? phrase.charAt(0).toUpperCase() + phrase.slice(1);
            const date = dateOf(entry.at);
            return (
              <li key={entry.key}>
                <span>
                  {name}: {entry.offsetMs} ms
                  {date && <span className={c("muted small")}> · {date}</span>}
                </span>
                <Button
                  variant="link"
                  aria-label={T.timing.forgetLabel(name)}
                  data-testid="output-offset-forget"
                  onClick={() => forgetOutputOffset(entry.key)}
                >
                  {T.timing.forget}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <LooperReport />
    </>
  );
}

/** The Looper sound report (services/recordings/looper-report.ts), once there has been a recording to report on. */
function LooperReport() {
  const T = localize(SETTINGS);
  const app = useAppVersion();
  const [said, setSaid] = useState("");
  const [has] = useState(hasLooperReport);
  if (!has) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        looperReportText(app ? feedbackAppLine(app) : ""),
      );
      setSaid(T.timing.reportCopied);
    } catch {
      setSaid(T.timing.reportFailed);
    }
  };
  return (
    <div data-testid="looper-report">
      <p className={c("muted small")}>{T.timing.reportIntro}</p>
      <Button size="sm" onClick={() => void copy()}>
        {T.timing.reportCopy}
      </Button>
      <p className={c("muted small")} role="status">
        {said}
      </p>
    </div>
  );
}
