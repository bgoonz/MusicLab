import { intlLocale, localize, t } from "../i18n";
import { useEffect, useState } from "react";
import {
  OUTPUT_KIND_PHRASES,
  forgetOutputOffset,
  listOutputOffsets,
  onOutputChange,
} from "../services/output-device";
import { Button } from "../ui";
import { classes } from "./classes";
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
 * The timing measured for each output on this device (services/output-device.ts), each with Forget.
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
    </>
  );
}
