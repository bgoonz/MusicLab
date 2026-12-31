import { useEffect, useRef } from "react";
import type { Analytics } from "../../services/analytics/analytics";

/** Count one "tool opened" when a page shows a tool to practice with (not Workshop test runs). */
export function useCountOpened(shown: boolean, analytics: Analytics) {
  const counted = useRef(false);
  useEffect(() => {
    if (shown && !counted.current) {
      counted.current = true;
      analytics.count("tool_opened");
    }
  }, [shown, analytics]);
}
