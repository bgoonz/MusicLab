import { classes } from "../../app/interaction/classes";
import { t } from "../../i18n";
import { Button, Notice } from "../../ui";
import styles from "../Live.module.css";

const c = classes(styles);

/** Told to the person whose speakers leak (useEchoWatch.ts): what the other person hears, and what helps. */
export function EchoNotice({
  other,
  onMusicOff,
  onDismiss,
}: {
  other: string | null;
  onMusicOff: () => void;
  onDismiss: () => void;
}) {
  return (
    <Notice
      className={c("echo-notice")}
      role="status"
      data-testid="live-echo"
      action={
        <span className={c("row")}>
          <Button size="sm" onClick={onMusicOff}>
            {t("Turn music mode off")}
          </Button>
          <Button size="sm" onClick={onDismiss}>
            {t("Dismiss")}
          </Button>
        </span>
      }
    >
      <strong data-help-private>
        {other
          ? t("{name} hears an echo of themselves.", { name: other })
          : t("The other person hears an echo of themselves.")}
      </strong>{" "}
      {t(
        "Your microphone is picking up your speakers. Headphones fix it. Turning music mode off helps most with talking, but can cut off long notes.",
      )}
    </Notice>
  );
}
