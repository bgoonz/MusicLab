import { friendlyError } from "../../services/ai/builds/run-recovery";
import { t } from "../../i18n";

/** Shown with a free-AI error. `replaceable` means a request is already running and this one can take its place. */
export function RequestError({
  message,
  replaceable,
  onReplace,
}: {
  message: string;
  replaceable?: boolean;
  onReplace?: () => void;
}) {
  return (
    <span className="error request-error">
      {/* Never a browser's raw "Load failed" / "Failed to fetch". */}
      <span>{friendlyError(message)}</span>
      {replaceable && onReplace && (
        <button
          type="button"
          className="small-button"
          data-testid="abort-and-start"
          onClick={onReplace}
        >
          {t("Abort and start")}
        </button>
      )}
    </span>
  );
}
