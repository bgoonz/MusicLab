import { useSyncExternalStore } from "react";
import {
  dismissStorageNotice,
  storageNotice,
  subscribeStorageNotice,
} from "../../../services/account/keep-data";
import { msg, t } from "../../../i18n";
import { Button } from "../../../ui";
import micStyles from "../../sound-check/MicBlocked.module.css";
import styles from "./ToolTrouble.module.css";

/** The tool threw while starting (E-11 of professionalization pass 3). */
export const START_ERROR_TITLE = msg("This tool hit a problem while starting");
export const START_ERROR_TEXT = msg(
  "Part of it may be missing or not work. Press Restart tool to start it again.",
);
/** Some instrument samples couldn't be fetched, so a synth plays in their place (E-12). */
export const SAMPLES_FAILED_TEXT = msg(
  "Some instrument sounds didn't load, so a simpler sound is playing instead. Check your internet connection, then press Restart tool.",
);

/**
 * Over the top of a tool that threw while it was starting, so a half-drawn tool isn't a mystery: what
 * happened and Restart tool, as a hung tool gets. The tool stays usable underneath (it may only have
 * lost a part), so Close lets the musician carry on.
 */
export function StartError({
  onRestart,
  onClose,
}: {
  onRestart: () => void;
  onClose: () => void;
}) {
  return (
    <div className={styles.start} role="alert" data-testid="tool-start-error">
      <p>
        <strong>{t(START_ERROR_TITLE)}</strong> {t(START_ERROR_TEXT)}
      </p>
      <div className={styles.actions}>
        <Button variant="primary" size="sm" onClick={onRestart}>
          {t("Restart tool")}
        </Button>
        <Button size="sm" onClick={onClose}>
          {t("Close")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Said once when instrument sounds couldn't be fetched, so a synth stand-in isn't taken for the real
 * sound. Where MicBlocked sits, clear of the tool's own buttons.
 */
export function SamplesFailed({
  onRestart,
  onClose,
}: {
  onRestart: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className={micStyles.blocked}
      role="status"
      data-testid="tool-samples-failed"
    >
      <p>{t(SAMPLES_FAILED_TEXT)}</p>
      <div className={micStyles.actions}>
        <Button variant="primary" size="sm" onClick={onRestart}>
          {t("Restart tool")}
        </Button>
        <Button size="sm" onClick={onClose}>
          {t("Close")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Said once when this device may not keep what the musician saves (D-5), or a save didn't fit (D-6).
 * Where MicBlocked sits, clear of the tool's own buttons.
 */
export function StorageNotice() {
  const notice = useSyncExternalStore(
    subscribeStorageNotice,
    storageNotice,
    () => null,
  );
  if (!notice) return null;
  return (
    // In the page below the tool, never over it: it comes right after a take or a save, when the
    // musician's next press is the tool's own Play (the Looper in Safari, 16 Dec golden path).
    <div
      className={`${micStyles.blocked} ${micStyles.calm} ${micStyles.inline}`}
      role="status"
      data-testid={`tool-storage-${notice.kind}`}
    >
      <p>{t(notice.text)}</p>
      <div className={micStyles.actions}>
        <Button size="sm" onClick={dismissStorageNotice}>
          {t("Close")}
        </Button>
      </div>
    </div>
  );
}
