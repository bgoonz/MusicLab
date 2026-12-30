import { IS_NATIVE } from "../../platform";
import { micBlockedNote } from "../../services/sound/mic-access";
import { t } from "../../i18n";
import { Button } from "../../ui";
import styles from "./MicBlocked.module.css";

/** In the app's build only: opens Settings → Practice Lab (native/app-settings.ts). */
async function openSettings() {
  if (!IS_NATIVE) return;
  const { openAppSettings } = await import("../../native/app-settings");
  await openAppSettings();
}

/**
 * Shown over a tool when the microphone was refused, so the musician isn't left with a tool that
 * silently hears nothing: where the switch is, and in the app a button that opens it. The tool itself
 * also gets the same sentence as its error. It goes away once the microphone opens, or on Close.
 */
export function MicBlocked({
  onClose,
  native = IS_NATIVE,
}: {
  onClose: () => void;
  native?: boolean;
}) {
  return (
    <div className={styles.blocked} role="alert" data-testid="mic-blocked">
      <p>{micBlockedNote(native)}</p>
      <div className={styles.actions}>
        {native && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => void openSettings()}
            data-testid="mic-open-settings"
          >
            {t("Open Settings")}
          </Button>
        )}
        <Button size="sm" onClick={onClose}>
          {t("Close")}
        </Button>
      </div>
    </div>
  );
}
