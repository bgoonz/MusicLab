import { INTERRUPTED_NOTE } from "../../../services/sound/phone-sound";
import { t } from "../../../i18n";
import { Button } from "../../../ui";
import styles from "../../sound-check/MicBlocked.module.css";

/**
 * Shown when the phone took the sound (a call, Siri or an alarm; the iPhone app, phone app plan M7) and
 * the tool was stopped: why, so the silence isn't a mystery. Where MicBlocked sits, clear of the tool's
 * own Start, which is ready to press. It goes on Close, or once the tool plays again. Also shown, with its
 * own note, when a tool that listens while it plays was stopped because the app left the screen (M12).
 */
export function Interrupted({
  onClose,
  note = INTERRUPTED_NOTE,
}: {
  onClose: () => void;
  /** Why the tool stopped, when it wasn't the phone taking the sound (LEFT_SCREEN_NOTE). */
  note?: string;
}) {
  return (
    <div
      className={`${styles.blocked} ${styles.calm}`}
      role="status"
      data-testid="tool-interrupted"
    >
      <p>{t(note)}</p>
      <div className={styles.actions}>
        <Button size="sm" onClick={onClose}>
          {t("Close")}
        </Button>
      </div>
    </div>
  );
}
