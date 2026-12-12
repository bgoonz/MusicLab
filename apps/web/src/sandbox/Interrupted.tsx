import { INTERRUPTED_NOTE } from "../services/phone-sound";
import { Button } from "../ui";
import styles from "./MicBlocked.module.css";

/**
 * Shown when the phone took the sound (a call, Siri or an alarm; the iPhone app, phone app plan M7) and
 * the tool was stopped: why, so the silence isn't a mystery. Where MicBlocked sits, clear of the tool's
 * own Start, which is ready to press. It goes on Close, or once the tool plays again.
 */
export function Interrupted({ onClose }: { onClose: () => void }) {
  return (
    <div
      className={`${styles.blocked} ${styles.calm}`}
      role="status"
      data-testid="tool-interrupted"
    >
      <p>{INTERRUPTED_NOTE}</p>
      <div className={styles.actions}>
        <Button size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
