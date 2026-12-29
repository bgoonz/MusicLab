import { useEffect, useRef, type ComponentProps } from "react";
import { t } from "../i18n";
import { Button } from "./Button";

/** Calls `retry` when the device's connection comes back, while `waiting` (something failed). */
export function useWhenBackOnline(waiting: boolean, retry: () => void) {
  const latest = useRef(retry);
  latest.current = retry;
  useEffect(() => {
    if (!waiting) return;
    const again = () => latest.current();
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [waiting]);
}

/**
 * The one way to say "Try again" (docs/retries.md): for a read that failed after its own quick tries, or
 * that is taking long. One press does it. It also reads again by itself when the connection comes back;
 * `reads={false}` leaves that out where a press does more than read (it plays a sound, it uses something up).
 */
export function TryAgain({
  onRetry,
  reads = true,
  ...look
}: Omit<ComponentProps<typeof Button>, "children" | "onClick" | "type"> & {
  onRetry: () => void;
  reads?: boolean;
}) {
  useWhenBackOnline(reads, onRetry);
  return (
    <Button {...look} type="button" onClick={onRetry}>
      {t("Try again")}
    </Button>
  );
}
