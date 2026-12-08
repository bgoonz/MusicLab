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
      <span>{message}</span>
      {replaceable && onReplace && (
        <button
          type="button"
          className="small-button"
          data-testid="abort-and-start"
          onClick={onReplace}
        >
          Abort and start
        </button>
      )}
    </span>
  );
}
